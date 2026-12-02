import AiImageUsage from "../models/aiImageUsage.model.js";
import AiGlobalUsage from "../models/aiGlobalUsage.model.js";
import {
    getAiImageConfig,
    getNextUtcResetIso,
    getUtcUsageDateKey,
    isValidUtcDateKey,
} from "../config/aiImageConfig.js";

/** Idempotently initializes daily usage documents and clears expired in-flight locks. */
export const ensureDailyUsageDocs = async ({
    shopId,
    ownerId,
    usageDate,
    now = new Date(),
    config = getAiImageConfig(),
}) => {
    try {
        await AiGlobalUsage.updateOne(
            { usageDate },
            {
                $setOnInsert: {
                    usageDate,
                    generatedImageCount: 0,
                    successfulGenerations: 0,
                    failedGenerations: 0,
                    reservedCount: 0,
                    requestCount: 0,
                },
            },
            { upsert: true }
        );
    } catch (err) {
        if (err?.code !== 11000) throw err;
    }

    try {
        await AiImageUsage.updateOne(
            { shopId, usageDate },
            {
                $setOnInsert: {
                    shopId,
                    ownerId,
                    usageDate,
                    generatedImageCount: 0,
                    successfulGenerations: 0,
                    failedGenerations: 0,
                    reservedCount: 0,
                    requestCount: 0,
                },
            },
            { upsert: true }
        );
    } catch (err) {
        if (err?.code !== 11000) throw err;
    }

    const staleBefore = new Date(now.getTime() - config.staleReservationMs);
    await Promise.all([
        AiGlobalUsage.updateOne(
            {
                usageDate,
                reservedCount: { $gt: 0 },
                reservedUpdatedAt: { $lt: staleBefore },
            },
            { $set: { reservedCount: 0, reservedUpdatedAt: null } }
        ),
        AiImageUsage.updateOne(
            {
                shopId,
                usageDate,
                reservedCount: { $gt: 0 },
                reservedUpdatedAt: { $lt: staleBefore },
            },
            { $set: { reservedCount: 0, reservedUpdatedAt: null } }
        ),
    ]);
};

/** Shapes shop + shared daily quota status without creating empty usage records on reads. */
export const getShopDailyUsageStatus = async ({
    shopId,
    ownerId,
    now = new Date(),
    config = getAiImageConfig(),
}) => {
    const usageDate = getUtcUsageDateKey(now);
    const resetsAtUtc = getNextUtcResetIso(now);

    const [shopDoc, globalDoc] = await Promise.all([
        AiImageUsage.findOne({ shopId, usageDate }).lean(),
        AiGlobalUsage.findOne({ usageDate }).lean(),
    ]);

    const staleCutoffMs = now.getTime() - config.staleReservationMs;

    const shopActiveReserved =
        shopDoc?.reservedUpdatedAt &&
        new Date(shopDoc.reservedUpdatedAt).getTime() >= staleCutoffMs
            ? Number(shopDoc.reservedCount || 0)
            : 0;
    const shopUsed = Number(shopDoc?.generatedImageCount || 0);
    const shopRemaining = Math.max(
        0,
        config.shopDailyLimit - shopUsed - shopActiveReserved
    );

    const globalActiveReserved =
        globalDoc?.reservedUpdatedAt &&
        new Date(globalDoc.reservedUpdatedAt).getTime() >= staleCutoffMs
            ? Number(globalDoc.reservedCount || 0)
            : 0;
    const globalUsed = Number(globalDoc?.generatedImageCount || 0);
    const globalUsableRemaining = Math.max(
        0,
        config.globalUsableCap - globalUsed - globalActiveReserved
    );
    const globalNearLimit = globalUsableRemaining <= 0;

    return {
        shopId: String(shopId),
        ownerId: String(ownerId || shopDoc?.ownerId || ""),
        usageDate,
        resetsAtUtc,
        shopUsed,
        shopReserved: shopActiveReserved,
        shopLimit: config.shopDailyLimit,
        shopRemaining,
        shopSuccessfulGenerations: Number(shopDoc?.successfulGenerations || 0),
        shopFailedGenerations: Number(shopDoc?.failedGenerations || 0),
        globalRemaining: globalUsableRemaining,
        globalNearLimit,
        maxVariationsPerRequest: config.maxVariationsPerRequest,
        model: config.primaryModel,
        fluxSteps: config.fluxSteps,
    };
};

/**
 * Atomically reserves quota slots across both global Cloudflare allowance and the shop's daily limit.
 * Prevents multi-tab/refresh/logout bypasses while ensuring failed calls can later release unused slots.
 */
export const reserveImageQuota = async ({
    shopId,
    ownerId,
    requestedCount,
    now = new Date(),
    config = getAiImageConfig(),
}) => {
    const usageDate = getUtcUsageDateKey(now);
    const resetsAtUtc = getNextUtcResetIso(now);

    await ensureDailyUsageDocs({ shopId, ownerId, usageDate, now, config });

    const [shopDoc, globalDoc] = await Promise.all([
        AiImageUsage.findOne({ shopId, usageDate }).lean(),
        AiGlobalUsage.findOne({ usageDate }).lean(),
    ]);

    const shopEffectiveUsed =
        Number(shopDoc?.generatedImageCount || 0) +
        Number(shopDoc?.reservedCount || 0);
    const shopRemaining = Math.max(0, config.shopDailyLimit - shopEffectiveUsed);

    if (shopRemaining <= 0) {
        return {
            ok: false,
            reason: "SHOP_LIMIT_REACHED",
            status: 429,
            usageDate,
            resetsAtUtc,
            message: `Your shop has reached today's daily limit of ${config.shopDailyLimit} AI packaging images. Quota resets at 00:00 UTC.`,
        };
    }

    const globalEffectiveUsed =
        Number(globalDoc?.generatedImageCount || 0) +
        Number(globalDoc?.reservedCount || 0);
    const globalUsableRemaining = Math.max(
        0,
        config.globalUsableCap - globalEffectiveUsed
    );

    if (globalUsableRemaining <= 0) {
        return {
            ok: false,
            reason: "GLOBAL_ALLOWANCE_EXHAUSTED",
            status: 503,
            usageDate,
            resetsAtUtc,
            message:
                "Shared daily AI image generation capacity is nearly exhausted for today. Please try again after the 00:00 UTC reset or upload a product image directly.",
        };
    }

    let slots = Math.min(requestedCount, shopRemaining, globalUsableRemaining);

    let reservedGlobal = await AiGlobalUsage.findOneAndUpdate(
        {
            usageDate,
            $expr: {
                $lte: [
                    { $add: ["$generatedImageCount", "$reservedCount", slots] },
                    config.globalUsableCap,
                ],
            },
        },
        {
            $inc: { reservedCount: slots },
            $set: { reservedUpdatedAt: now },
        },
        { returnDocument: "after" }
    );

    // Retry once if another shop took some slots simultaneously while capacity remains
    if (!reservedGlobal) {
        const latestGlobal = await AiGlobalUsage.findOne({ usageDate }).lean();
        const latestRemaining = Math.max(
            0,
            config.globalUsableCap -
                (Number(latestGlobal?.generatedImageCount || 0) +
                    Number(latestGlobal?.reservedCount || 0))
        );
        if (latestRemaining <= 0) {
            return {
                ok: false,
                reason: "GLOBAL_ALLOWANCE_EXHAUSTED",
                status: 503,
                usageDate,
                resetsAtUtc,
                message:
                    "Shared daily AI image generation capacity is nearly exhausted for today. Please try again after the 00:00 UTC reset or upload a product image directly.",
            };
        }
        slots = Math.min(slots, latestRemaining);
        reservedGlobal = await AiGlobalUsage.findOneAndUpdate(
            {
                usageDate,
                $expr: {
                    $lte: [
                        { $add: ["$generatedImageCount", "$reservedCount", slots] },
                        config.globalUsableCap,
                    ],
                },
            },
            {
                $inc: { reservedCount: slots },
                $set: { reservedUpdatedAt: now },
            },
            { returnDocument: "after" }
        );
        if (!reservedGlobal) {
            return {
                ok: false,
                reason: "GLOBAL_ALLOWANCE_EXHAUSTED",
                status: 503,
                usageDate,
                resetsAtUtc,
                message:
                    "Shared daily AI image generation capacity is nearly exhausted for today. Please try again after the 00:00 UTC reset or upload a product image directly.",
            };
        }
    }

    const reservedShop = await AiImageUsage.findOneAndUpdate(
        {
            shopId,
            usageDate,
            $expr: {
                $lte: [
                    { $add: ["$generatedImageCount", "$reservedCount", slots] },
                    config.shopDailyLimit,
                ],
            },
        },
        {
            $inc: { reservedCount: slots },
            $set: { reservedUpdatedAt: now, ownerId },
        },
        { returnDocument: "after" }
    );

    if (!reservedShop) {
        // Release global reservation immediately when shop cap check loses a race
        await AiGlobalUsage.updateOne(
            { usageDate },
            { $inc: { reservedCount: -slots } }
        );
        return {
            ok: false,
            reason: "SHOP_LIMIT_REACHED",
            status: 429,
            usageDate,
            resetsAtUtc,
            message: `Your shop has reached today's daily limit of ${config.shopDailyLimit} AI packaging images. Quota resets at 00:00 UTC.`,
        };
    }

    return {
        ok: true,
        usageDate,
        resetsAtUtc,
        slots,
    };
};

/**
 * Settles a previously reserved quota batch.
 * Only succeededCount consumes daily quota; failedCount releases quota cleanly while recording failures.
 */
export const settleImageQuota = async ({
    shopId,
    usageDate,
    reservedSlots,
    succeededCount,
    failedCount,
    lastErrorMessage = null,
    upstreamQuotaHit = false,
}) => {
    const safeSucceeded = Math.max(0, Number(succeededCount || 0));
    const safeFailed = Math.max(0, Number(failedCount || 0));
    const safeReserved = Math.max(0, Number(reservedSlots || 0));
    const now = new Date();

    const shopInc = {
        reservedCount: -safeReserved,
        generatedImageCount: safeSucceeded,
        successfulGenerations: safeSucceeded,
        failedGenerations: safeFailed,
        requestCount: 1,
    };
    const globalInc = { ...shopInc };

    const shopSet = {};
    const globalSet = {};
    if (safeSucceeded > 0) {
        shopSet.lastGeneratedAt = now;
        globalSet.lastGeneratedAt = now;
    }
    if (safeFailed > 0 && lastErrorMessage) {
        shopSet.lastErrorMessage = String(lastErrorMessage).slice(0, 240);
    }
    if (upstreamQuotaHit) {
        globalSet.lastUpstreamQuotaHitAt = now;
    }

    const shopUpdate = { $inc: shopInc };
    if (Object.keys(shopSet).length > 0) shopUpdate.$set = shopSet;

    const globalUpdate = { $inc: globalInc };
    if (Object.keys(globalSet).length > 0) globalUpdate.$set = globalSet;

    await Promise.all([
        AiImageUsage.updateOne({ shopId, usageDate }, shopUpdate),
        AiGlobalUsage.updateOne({ usageDate }, globalUpdate),
    ]);
};

/** Returns aggregated global + per-shop daily usage overview for administrators. */
export const getAdminUsageOverview = async ({
    dateParam,
    now = new Date(),
    config = getAiImageConfig(),
} = {}) => {
    const usageDate = isValidUtcDateKey(dateParam)
        ? dateParam.trim()
        : getUtcUsageDateKey(now);
    const resetsAtUtc = getNextUtcResetIso(now);

    const [globalDoc, shopDocs] = await Promise.all([
        AiGlobalUsage.findOne({ usageDate }).lean(),
        AiImageUsage.find({
            usageDate,
            $or: [
                { generatedImageCount: { $gt: 0 } },
                { failedGenerations: { $gt: 0 } },
                { requestCount: { $gt: 0 } },
                { reservedCount: { $gt: 0 } },
            ],
        })
            .populate("shopId", "shopName phone address")
            .populate("ownerId", "name email phone")
            .sort({ generatedImageCount: -1, failedGenerations: -1, updatedAt: -1 })
            .lean(),
    ]);

    const staleCutoffMs = now.getTime() - config.staleReservationMs;

    const shopSumGenerated = shopDocs.reduce(
        (sum, doc) => sum + Number(doc.generatedImageCount || 0),
        0
    );
    const shopSumSuccessful = shopDocs.reduce(
        (sum, doc) => sum + Number(doc.successfulGenerations || 0),
        0
    );
    const shopSumFailed = shopDocs.reduce(
        (sum, doc) => sum + Number(doc.failedGenerations || 0),
        0
    );

    const totalImagesGeneratedToday = Math.max(
        Number(globalDoc?.generatedImageCount || 0),
        shopSumGenerated
    );
    const totalSuccessfulGenerations = Math.max(
        Number(globalDoc?.successfulGenerations || 0),
        shopSumSuccessful
    );
    const totalFailedGenerations = Math.max(
        Number(globalDoc?.failedGenerations || 0),
        shopSumFailed
    );
    const inFlightGenerations =
        globalDoc?.reservedUpdatedAt &&
        new Date(globalDoc.reservedUpdatedAt).getTime() >= staleCutoffMs
            ? Number(globalDoc.reservedCount || 0)
            : 0;

    const remainingEstimatedDailyCapacity = Math.max(
        0,
        config.globalUsableCap - totalImagesGeneratedToday - inFlightGenerations
    );
    const remainingRawAllowance = Math.max(
        0,
        config.globalDailyAllowance - totalImagesGeneratedToday - inFlightGenerations
    );
    const estimatedNeuronsUsed =
        totalImagesGeneratedToday * config.estimatedNeuronsPerImage;
    const estimatedNeuronsRemaining = Math.max(
        0,
        config.cloudflareDailyNeuronBudget - estimatedNeuronsUsed
    );

    const capacityUsedPercent = Math.min(
        100,
        Number(
            (
                ((totalImagesGeneratedToday + inFlightGenerations) /
                    Math.max(1, config.globalUsableCap)) *
                100
            ).toFixed(1)
        )
    );

    const shops = shopDocs.map((doc) => {
        const shopActiveReserved =
            doc.reservedUpdatedAt &&
            new Date(doc.reservedUpdatedAt).getTime() >= staleCutoffMs
                ? Number(doc.reservedCount || 0)
                : 0;
        const generatedImageCount = Number(doc.generatedImageCount || 0);
        const remainingQuota = Math.max(
            0,
            config.shopDailyLimit - generatedImageCount - shopActiveReserved
        );

        return {
            id: String(doc._id),
            shopId: String(doc.shopId?._id || doc.shopId),
            shopName: doc.shopId?.shopName || "Unnamed Shop",
            shopPhone: doc.shopId?.phone || "",
            ownerId: String(doc.ownerId?._id || doc.ownerId),
            ownerName: doc.ownerId?.name || "Store Owner",
            ownerEmail: doc.ownerId?.email || "",
            usageDate: doc.usageDate,
            generatedImageCount,
            successfulGenerations: Number(doc.successfulGenerations || 0),
            failedGenerations: Number(doc.failedGenerations || 0),
            reservedCount: shopActiveReserved,
            requestCount: Number(doc.requestCount || 0),
            dailyLimit: config.shopDailyLimit,
            remainingQuota,
            lastGeneratedAt: doc.lastGeneratedAt || null,
            lastErrorMessage: doc.lastErrorMessage || null,
        };
    });

    return {
        usageDate,
        resetsAtUtc,
        config: {
            model: config.primaryModel,
            fluxSteps: config.fluxSteps,
            shopDailyLimit: config.shopDailyLimit,
            globalDailyAllowance: config.globalDailyAllowance,
            globalReserveBuffer: config.globalReserveBuffer,
            globalUsableCap: config.globalUsableCap,
            estimatedNeuronsPerImage: config.estimatedNeuronsPerImage,
            cloudflareDailyNeuronBudget: config.cloudflareDailyNeuronBudget,
        },
        summary: {
            totalImagesGeneratedToday,
            totalSuccessfulGenerations,
            totalFailedGenerations,
            totalActiveShopsUsingAi: shops.length,
            inFlightGenerations,
            remainingEstimatedDailyCapacity,
            remainingRawAllowance,
            estimatedNeuronsUsed,
            estimatedNeuronsRemaining,
            isNearExhaustion: remainingEstimatedDailyCapacity <= 0,
            capacityUsedPercent,
            lastUpstreamQuotaHitAt: globalDoc?.lastUpstreamQuotaHitAt || null,
        },
        shops,
    };
};
