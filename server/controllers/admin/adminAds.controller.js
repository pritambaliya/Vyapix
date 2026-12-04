import mongoose from "mongoose";
import validator from "validator";
import Advertisement, { AD_TYPES } from "../../models/admin/advertisement.model.js";
import AdDailyStat from "../../models/admin/adDailyStat.model.js";
import Shop from "../../models/shop.model.js";
import cloudinary from "../../config/clodanary.js";
import uploadToCloudinary from "../../utils/uploadToCloudinary.js";
import { logAdminAction } from "../../services/admin/adminAudit.service.js";
import {
    normalizePlacementsInput,
    parseBooleanInput,
    parseExpiryDate,
    parseStartDate,
    sanitizePlainText,
    validateHttpUrl,
} from "../../validation/admin/adminValidation.js";

const escapeRegex = (str = "") => String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const computeEffectiveStatus = (ad, now = new Date()) => {
    if (!ad.isActive) return "disabled";
    const start = new Date(ad.startDate);
    const expiry = new Date(ad.expiryDate);
    if (start > now) return "scheduled";
    if (expiry < now) return "expired";
    return "active";
};

const enrichAdvertisement = (ad, now = new Date()) => {
    const impressions = Number(ad.impressionsCount || 0);
    const clicks = Number(ad.clicksCount || 0);
    const ctr = impressions > 0 ? Number(((clicks / impressions) * 100).toFixed(2)) : 0;
    return {
        ...ad,
        adType: ad.adType === "fullscreen" ? "fullscreen" : "banner",
        description: ad.description || "",
        ctaText: ad.ctaText || "Learn More",
        closeDelaySeconds: Math.min(30, Math.max(0, Number(ad.closeDelaySeconds ?? 5))),
        fullscreenCooldownMinutes: Math.min(1440, Math.max(1, Number(ad.fullscreenCooldownMinutes ?? 60))),
        impressionsCount: impressions,
        clicksCount: clicks,
        ctr,
        effectiveStatus: computeEffectiveStatus(ad, now),
    };
};

const validateAdvertisementInput = ({ body, isCreate = false, hasFile = false, existingAd = null }) => {
    const errors = {};
    const title = sanitizePlainText(body?.title ?? existingAd?.title ?? "", 160);
    const description = sanitizePlainText(body?.description ?? existingAd?.description ?? "", 400);
    const ctaText = sanitizePlainText(body?.ctaText ?? existingAd?.ctaText ?? "Learn More", 40) || "Learn More";
    const rawAdType = body?.adType !== undefined
        ? String(body.adType).trim()
        : (existingAd?.adType || "banner");
    const adType = AD_TYPES.includes(rawAdType) ? rawAdType : "banner";

    const advertiserName = sanitizePlainText(body?.advertiserName ?? existingAd?.advertiserName ?? "", 120);
    const advertiserEmail = typeof body?.advertiserEmail === "string"
        ? body.advertiserEmail.trim().toLowerCase()
        : (existingAd?.advertiserEmail ?? "");
    const advertiserPhone = sanitizePlainText(body?.advertiserPhone ?? existingAd?.advertiserPhone ?? "", 30);
    const redirectUrl = validateHttpUrl(body?.redirectUrl ?? existingAd?.redirectUrl ?? "");

    const rawPlacements = body?.placements !== undefined ? body.placements : existingAd?.placements;
    let placements = normalizePlacementsInput(rawPlacements);
    if (adType === "fullscreen") {
        placements = ["fullscreen_interstitial"];
    } else {
        placements = placements.filter((p) => p !== "fullscreen_interstitial");
    }

    const startDate = body?.startDate !== undefined
        ? parseStartDate(body.startDate)
        : (existingAd?.startDate ? new Date(existingAd.startDate) : null);
    const expiryDate = body?.expiryDate !== undefined
        ? parseExpiryDate(body.expiryDate)
        : (existingAd?.expiryDate ? new Date(existingAd.expiryDate) : null);

    const isActive = body?.isActive !== undefined
        ? parseBooleanInput(body.isActive, existingAd?.isActive ?? true)
        : (existingAd?.isActive ?? true);

    const allowDismiss = body?.allowDismiss !== undefined
        ? parseBooleanInput(body.allowDismiss, existingAd?.allowDismiss ?? true)
        : (existingAd?.allowDismiss ?? true);

    const rawDelay = body?.closeDelaySeconds !== undefined
        ? Number(body.closeDelaySeconds)
        : Number(existingAd?.closeDelaySeconds ?? 5);
    if (!Number.isFinite(rawDelay) || rawDelay < 0 || rawDelay > 30) {
        errors.closeDelaySeconds = "Close button delay must be between 0 and 30 seconds";
    }
    const closeDelaySeconds = Number.isFinite(rawDelay) ? Math.min(30, Math.max(0, Math.round(rawDelay))) : 5;

    const rawCooldown = body?.fullscreenCooldownMinutes !== undefined
        ? Number(body.fullscreenCooldownMinutes)
        : Number(existingAd?.fullscreenCooldownMinutes ?? 60);
    if (!Number.isFinite(rawCooldown) || rawCooldown < 1 || rawCooldown > 1440) {
        errors.fullscreenCooldownMinutes = "Full-screen frequency cooldown must be between 1 and 1440 minutes";
    }
    const fullscreenCooldownMinutes = Number.isFinite(rawCooldown)
        ? Math.min(1440, Math.max(1, Math.round(rawCooldown)))
        : 60;

    const rawMode = body?.shopTargetingMode !== undefined
        ? String(body.shopTargetingMode).trim()
        : (existingAd?.shopTargetingMode || "all");
    const shopTargetingMode = ["all", "selected"].includes(rawMode) ? rawMode : "all";

    let targetShopIds = existingAd?.targetShopIds ? existingAd.targetShopIds.map((id) => String(id)) : [];
    if (body?.targetShopIds !== undefined) {
        let parsedIds = body.targetShopIds;
        if (typeof parsedIds === "string") {
            try {
                const jsonVal = JSON.parse(parsedIds);
                parsedIds = Array.isArray(jsonVal) ? jsonVal : parsedIds.split(",");
            } catch {
                parsedIds = parsedIds.split(",");
            }
        }
        targetShopIds = Array.isArray(parsedIds)
            ? Array.from(
                  new Set(
                      parsedIds
                          .map((id) => String(id || "").trim())
                          .filter((id) => mongoose.Types.ObjectId.isValid(id))
                  )
              )
            : [];
    }

    if (shopTargetingMode === "selected" && targetShopIds.length === 0) {
        errors.targetShopIds = "Select at least one target shop or switch targeting to All Eligible Shops";
    }

    if (!title) errors.title = "Advertisement title is required";
    if (!advertiserName) errors.advertiserName = "Advertiser name is required";
    if (advertiserEmail && !validator.isEmail(advertiserEmail)) {
        errors.advertiserEmail = "Please provide a valid advertiser email";
    }
    if (!redirectUrl) {
        errors.redirectUrl = "A valid http:// or https:// redirect URL is required";
    }
    if (placements.length === 0) {
        errors.placements = "Select at least one valid placement";
    }
    if (!startDate) errors.startDate = "Valid start date is required";
    if (!expiryDate) errors.expiryDate = "Valid expiry date is required";
    if (startDate && expiryDate && expiryDate <= startDate) {
        errors.expiryDate = "Expiry date must be after the start date";
    }
    if (isCreate && !hasFile) {
        errors.banner = "Advertisement banner image is required";
    }

    return {
        errors,
        payload: {
            title,
            description,
            ctaText,
            adType,
            advertiserName,
            advertiserEmail,
            advertiserPhone,
            redirectUrl,
            placements,
            startDate,
            expiryDate,
            isActive,
            allowDismiss,
            closeDelaySeconds,
            fullscreenCooldownMinutes,
            shopTargetingMode,
            targetShopIds: shopTargetingMode === "selected" ? targetShopIds : [],
        },
    };
};

export const listAdvertisements = async (req, res) => {
    try {
        const {
            page = 1,
            limit = 10,
            search = "",
            status = "all",
            placement = "",
            adType = "",
            advertiser = "",
            sortBy = "createdAt",
            sortOrder = "desc",
        } = req.query;

        const safePage = Math.max(1, Number(page) || 1);
        const safeLimit = Math.min(100, Math.max(1, Number(limit) || 10));
        const skip = (safePage - 1) * safeLimit;
        const now = new Date();

        const query = {};
        if (typeof search === "string" && search.trim()) {
            const rx = new RegExp(escapeRegex(search.trim()), "i");
            query.$or = [
                { title: rx },
                { advertiserName: rx },
                { advertiserEmail: rx },
            ];
        }

        if (typeof advertiser === "string" && advertiser.trim()) {
            query.advertiserName = new RegExp(`^${escapeRegex(advertiser.trim())}$`, "i");
        }

        if (typeof placement === "string" && placement.trim()) {
            query.placements = placement.trim();
        }
        if (adType && AD_TYPES.includes(String(adType).trim())) {
            query.adType = String(adType).trim() === "fullscreen" ? "fullscreen" : { $ne: "fullscreen" };
        }

        switch (status) {
            case "active":
                query.isActive = true;
                query.startDate = { $lte: now };
                query.expiryDate = { $gte: now };
                break;
            case "scheduled":
                query.isActive = true;
                query.startDate = { $gt: now };
                break;
            case "expired":
                query.expiryDate = { $lt: now };
                break;
            case "disabled":
                query.isActive = false;
                break;
            case "inactive":
                query.$or = [
                    ...(query.$or ? [] : []),
                    { isActive: false },
                    { expiryDate: { $lt: now } },
                    { startDate: { $gt: now } },
                ];
                if (typeof search === "string" && search.trim()) {
                    const rx = new RegExp(escapeRegex(search.trim()), "i");
                    delete query.$or;
                    query.$and = [
                        { $or: [{ title: rx }, { advertiserName: rx }, { advertiserEmail: rx }] },
                        { $or: [{ isActive: false }, { expiryDate: { $lt: now } }, { startDate: { $gt: now } }] },
                    ];
                }
                break;
            default:
                break;
        }

        const allowedSorts = {
            createdAt: "createdAt",
            impressionsCount: "impressionsCount",
            clicksCount: "clicksCount",
            startDate: "startDate",
            expiryDate: "expiryDate",
            title: "title",
        };
        const sortField = allowedSorts[sortBy] || "createdAt";
        const dir = sortOrder === "asc" ? 1 : -1;

        const [total, ads] = await Promise.all([
            Advertisement.countDocuments(query),
            Advertisement.find(query)
                .sort({ [sortField]: dir, _id: -1 })
                .skip(skip)
                .limit(safeLimit)
                .lean(),
        ]);

        return res.status(200).json({
            success: true,
            data: {
                advertisements: ads.map((ad) => enrichAdvertisement(ad, now)),
                pagination: {
                    page: safePage,
                    limit: safeLimit,
                    total,
                    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
                },
            },
        });
    } catch (error) {
        console.error("List Advertisements Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to fetch advertisements",
        });
    }
};

export const getAdvertisementById = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid advertisement ID",
            });
        }

        const ad = await Advertisement.findById(id).lean();
        if (!ad) {
            return res.status(404).json({
                success: false,
                message: "Advertisement not found",
            });
        }

        const dailyStats = await AdDailyStat.find({ adId: ad._id })
            .sort({ dateKey: 1 })
            .lean();

        return res.status(200).json({
            success: true,
            data: {
                advertisement: enrichAdvertisement(ad),
                dailyStats: dailyStats.map((row) => ({
                    dateKey: row.dateKey,
                    impressions: row.impressions,
                    clicks: row.clicks,
                    ctr: row.impressions > 0 ? Number(((row.clicks / row.impressions) * 100).toFixed(2)) : 0,
                })),
            },
        });
    } catch (error) {
        console.error("Get Advertisement Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to fetch advertisement",
        });
    }
};

export const createAdvertisement = async (req, res) => {
    try {
        const { errors, payload } = validateAdvertisementInput({
            body: req.body,
            isCreate: true,
            hasFile: Boolean(req.file),
        });

        if (Object.keys(errors).length > 0) {
            return res.status(400).json({
                success: false,
                message: Object.values(errors)[0],
                errors,
            });
        }

        if (payload.shopTargetingMode === "selected") {
            const existingShopCount = await Shop.countDocuments({
                _id: { $in: payload.targetShopIds },
            });
            if (existingShopCount !== payload.targetShopIds.length) {
                return res.status(400).json({
                    success: false,
                    message: "One or more selected target shops do not exist",
                    errors: { targetShopIds: "Select valid existing shops" },
                });
            }
        }

        let uploadResult;
        try {
            uploadResult = await uploadToCloudinary(req.file.buffer, "vyapix/ads");
        } catch (uploadError) {
            console.error("Cloudinary Ad Upload Error:", uploadError?.message || uploadError);
            return res.status(502).json({
                success: false,
                message: "Failed to upload advertisement banner to Cloudinary",
                errors: { banner: "Failed to upload banner image" },
            });
        }

        const advertisement = await Advertisement.create({
            ...payload,
            banner: {
                url: uploadResult.secure_url,
                publicId: uploadResult.public_id,
                originalName: sanitizePlainText(req.file.originalname || "", 120),
            },
            createdBy: req.admin.id,
            updatedBy: req.admin.id,
        });

        await logAdminAction({
            action: "AD_CREATED",
            entityType: "advertisement",
            entityId: advertisement._id,
            description: `Created advertisement "${advertisement.title}" for ${advertisement.advertiserName}`,
            newState: {
                isActive: advertisement.isActive,
                placements: advertisement.placements,
                shopTargetingMode: advertisement.shopTargetingMode,
            },
            affectedShopIds: (advertisement.targetShopIds || []).map((sid) => String(sid)),
            metadata: { placements: advertisement.placements, isActive: advertisement.isActive },
            req,
        });

        return res.status(201).json({
            success: true,
            message: "Advertisement created successfully",
            data: {
                advertisement: enrichAdvertisement(advertisement.toObject()),
            },
        });
    } catch (error) {
        console.error("Create Advertisement Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Server error while creating advertisement",
        });
    }
};

export const updateAdvertisement = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid advertisement ID",
            });
        }

        const existing = await Advertisement.findById(id);
        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Advertisement not found",
            });
        }

        const { errors, payload } = validateAdvertisementInput({
            body: req.body,
            isCreate: false,
            hasFile: Boolean(req.file),
            existingAd: existing,
        });

        if (Object.keys(errors).length > 0) {
            return res.status(400).json({
                success: false,
                message: Object.values(errors)[0],
                errors,
            });
        }

        if (payload.shopTargetingMode === "selected") {
            const existingShopCount = await Shop.countDocuments({
                _id: { $in: payload.targetShopIds },
            });
            if (existingShopCount !== payload.targetShopIds.length) {
                return res.status(400).json({
                    success: false,
                    message: "One or more selected target shops do not exist",
                    errors: { targetShopIds: "Select valid existing shops" },
                });
            }
        }

        let nextBanner = existing.banner;
        const previousPublicId = existing.banner?.publicId;

        if (req.file) {
            try {
                const uploadResult = await uploadToCloudinary(req.file.buffer, "vyapix/ads");
                nextBanner = {
                    url: uploadResult.secure_url,
                    publicId: uploadResult.public_id,
                    originalName: sanitizePlainText(req.file.originalname || "", 120),
                };
            } catch (uploadError) {
                console.error("Cloudinary Ad Update Error:", uploadError?.message || uploadError);
                return res.status(502).json({
                    success: false,
                    message: "Failed to upload updated banner image",
                });
            }
        }

        const prevState = {
            isActive: existing.isActive,
            placements: [...(existing.placements || [])],
            shopTargetingMode: existing.shopTargetingMode || "all",
        };

        Object.assign(existing, payload, {
            banner: nextBanner,
            updatedBy: req.admin.id,
        });
        await existing.save();

        if (req.file && previousPublicId && previousPublicId !== nextBanner.publicId) {
            await cloudinary.uploader.destroy(previousPublicId).catch(() => {});
        }

        await logAdminAction({
            action: "AD_UPDATED",
            entityType: "advertisement",
            entityId: existing._id,
            description: `Updated advertisement "${existing.title}"`,
            previousState: prevState,
            newState: {
                isActive: existing.isActive,
                placements: existing.placements,
                shopTargetingMode: existing.shopTargetingMode,
            },
            affectedShopIds: (existing.targetShopIds || []).map((sid) => String(sid)),
            metadata: { placements: existing.placements, isActive: existing.isActive },
            req,
        });

        return res.status(200).json({
            success: true,
            message: "Advertisement updated successfully",
            data: {
                advertisement: enrichAdvertisement(existing.toObject()),
            },
        });
    } catch (error) {
        console.error("Update Advertisement Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Server error while updating advertisement",
        });
    }
};

export const toggleAdvertisementStatus = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid advertisement ID",
            });
        }

        const existing = await Advertisement.findById(id);
        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Advertisement not found",
            });
        }

        const previousIsActive = existing.isActive;
        const nextStatus = req.body?.isActive !== undefined
            ? parseBooleanInput(req.body.isActive, !existing.isActive)
            : !existing.isActive;

        existing.isActive = nextStatus;
        existing.updatedBy = req.admin.id;
        await existing.save();

        await logAdminAction({
            action: "AD_STATUS_TOGGLED",
            entityType: "advertisement",
            entityId: existing._id,
            description: `${nextStatus ? "Activated" : "Deactivated"} advertisement "${existing.title}"`,
            previousState: { isActive: previousIsActive },
            newState: { isActive: nextStatus },
            metadata: { isActive: nextStatus },
            req,
        });

        return res.status(200).json({
            success: true,
            message: `Advertisement ${nextStatus ? "activated" : "deactivated"} successfully`,
            data: {
                advertisement: enrichAdvertisement(existing.toObject()),
            },
        });
    } catch (error) {
        console.error("Toggle Advertisement Status Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Server error while toggling advertisement status",
        });
    }
};

export const deleteAdvertisement = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid advertisement ID",
            });
        }

        const deleted = await Advertisement.findByIdAndDelete(id);
        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: "Advertisement not found",
            });
        }

        await AdDailyStat.deleteMany({ adId: deleted._id });

        if (deleted.banner?.publicId) {
            await cloudinary.uploader.destroy(deleted.banner.publicId).catch(() => {});
        }

        await logAdminAction({
            action: "AD_DELETED",
            entityType: "advertisement",
            entityId: deleted._id,
            description: `Deleted advertisement "${deleted.title}" (${deleted.advertiserName})`,
            previousState: {
                isActive: deleted.isActive,
                placements: deleted.placements,
            },
            newState: null,
            req,
        });

        return res.status(200).json({
            success: true,
            message: "Advertisement deleted successfully",
        });
    } catch (error) {
        console.error("Delete Advertisement Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Server error while deleting advertisement",
        });
    }
};

export const listAdvertisers = async (req, res) => {
    try {
        const { search = "", status = "all" } = req.query;
        const now = new Date();

        const ads = await Advertisement.find({})
            .sort({ createdAt: -1 })
            .lean();

        const map = new Map();
        for (const ad of ads) {
            const key = String(ad.advertiserName || "Unknown").trim().toLowerCase();
            if (!map.has(key)) {
                map.set(key, {
                    id: key,
                    advertiserName: ad.advertiserName,
                    advertiserEmail: ad.advertiserEmail || "",
                    advertiserPhone: ad.advertiserPhone || "",
                    totalAds: 0,
                    activeAds: 0,
                    impressions: 0,
                    clicks: 0,
                    latestAdAt: ad.createdAt,
                    ads: [],
                });
            }
            const entry = map.get(key);
            if (!entry.advertiserEmail && ad.advertiserEmail) entry.advertiserEmail = ad.advertiserEmail;
            if (!entry.advertiserPhone && ad.advertiserPhone) entry.advertiserPhone = ad.advertiserPhone;

            const enriched = enrichAdvertisement(ad, now);
            entry.totalAds += 1;
            if (enriched.effectiveStatus === "active") entry.activeAds += 1;
            entry.impressions += enriched.impressionsCount;
            entry.clicks += enriched.clicksCount;
            entry.ads.push({
                _id: enriched._id,
                title: enriched.title,
                effectiveStatus: enriched.effectiveStatus,
                impressionsCount: enriched.impressionsCount,
                clicksCount: enriched.clicksCount,
                ctr: enriched.ctr,
                startDate: enriched.startDate,
                expiryDate: enriched.expiryDate,
            });
        }

        let advertisers = Array.from(map.values()).map((a) => ({
            ...a,
            ctr: a.impressions > 0 ? Number(((a.clicks / a.impressions) * 100).toFixed(2)) : 0,
        }));

        if (typeof search === "string" && search.trim()) {
            const needle = search.trim().toLowerCase();
            advertisers = advertisers.filter(
                (a) =>
                    a.advertiserName.toLowerCase().includes(needle) ||
                    a.advertiserEmail.toLowerCase().includes(needle) ||
                    a.advertiserPhone.toLowerCase().includes(needle)
            );
        }

        if (status === "active") {
            advertisers = advertisers.filter((a) => a.activeAds > 0);
        } else if (status === "inactive") {
            advertisers = advertisers.filter((a) => a.activeAds === 0);
        }

        return res.status(200).json({
            success: true,
            data: {
                advertisers,
                total: advertisers.length,
            },
        });
    } catch (error) {
        console.error("List Advertisers Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to load advertisers",
        });
    }
};
