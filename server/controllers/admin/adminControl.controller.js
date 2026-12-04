import mongoose from "mongoose";
import Shop from "../../models/shop.model.js";
import Owner from "../../models/owner.model.js";
import AdSenseConfig from "../../models/admin/adSenseConfig.model.js";
import AdminSettings from "../../models/admin/adminSettings.model.js";
import { AD_PLACEMENTS } from "../../models/admin/advertisement.model.js";
import { logAdminAction } from "../../services/admin/adminAudit.service.js";
import { normalizeSettingsState } from "../../services/admin/adRuleEngine.service.js";
import { parseBooleanInput } from "../../validation/admin/adminValidation.js";

const escapeRegex = (str = "") => String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const buildGlobalControlPayload = (settingsDoc, adSenseDoc) => {
    const normalized = normalizeSettingsState(settingsDoc);
    const hasPublisherId = Boolean(adSenseDoc?.publisherId);
    const complianceAcknowledged = Boolean(adSenseDoc?.complianceAcknowledged);
    return {
        adsEnabledGlobally: normalized.adsEnabledGlobally,
        customAdsEnabled: normalized.customAdsEnabled,
        googleAdSenseEnabled: Boolean(adSenseDoc?.enabled),
        publicWebsiteAdsEnabled: normalized.publicWebsiteAdsEnabled,
        stickyAllowDismiss: normalized.stickyAllowDismiss,
        activePlacements: normalized.activePlacements,
        eligiblePageGroups: normalized.eligiblePageGroups,
        maxAdsPerPlacement: normalized.maxAdsPerPlacement,
        impressionCooldownSeconds: normalized.impressionCooldownSeconds,
        bannerRotationIntervalSeconds: normalized.bannerRotationIntervalSeconds,
        bannerCloseCooldownSeconds: normalized.bannerCloseCooldownSeconds,
        bannerAutoRotationEnabled: normalized.bannerAutoRotationEnabled,
        bannerCloseButtonEnabled: normalized.bannerCloseButtonEnabled,
        bannerCloseDelaySeconds: normalized.bannerCloseDelaySeconds,
        fullscreenDisplayFrequencyMinutes: normalized.fullscreenDisplayFrequencyMinutes,
        fullscreenCloseDelaySeconds: normalized.fullscreenCloseDelaySeconds,
        adSenseReady: hasPublisherId && complianceAcknowledged,
        adSenseHasPublisherId: hasPublisherId,
        adSenseComplianceAcknowledged: complianceAcknowledged,
        updatedAt: settingsDoc?.updatedAt || adSenseDoc?.updatedAt || null,
    };
};

export const getGlobalAdControl = async (req, res) => {
    try {
        const [settingsDoc, adSenseDoc] = await Promise.all([
            AdminSettings.findOneAndUpdate(
                { key: "default" },
                { $setOnInsert: { key: "default" } },
                { upsert: true, returnDocument: "after" }
            ).lean(),
            AdSenseConfig.findOneAndUpdate(
                { key: "default" },
                { $setOnInsert: { key: "default" } },
                { upsert: true, returnDocument: "after" }
            ).lean(),
        ]);

        return res.status(200).json({
            success: true,
            data: {
                control: buildGlobalControlPayload(settingsDoc, adSenseDoc),
            },
        });
    } catch (error) {
        console.error("Get Global Ad Control Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to load centralized advertisement controls",
        });
    }
};

export const updateGlobalAdControl = async (req, res) => {
    try {
        const body = req.body || {};
        const [prevSettingsDoc, prevAdSenseDoc] = await Promise.all([
            AdminSettings.findOneAndUpdate(
                { key: "default" },
                { $setOnInsert: { key: "default" } },
                { upsert: true, returnDocument: "after" }
            ).lean(),
            AdSenseConfig.findOneAndUpdate(
                { key: "default" },
                { $setOnInsert: { key: "default" } },
                { upsert: true, returnDocument: "after" }
            ).lean(),
        ]);

        const prevPayload = buildGlobalControlPayload(prevSettingsDoc, prevAdSenseDoc);

        const nextAdsGlobally = body.adsEnabledGlobally !== undefined
            ? parseBooleanInput(body.adsEnabledGlobally, prevPayload.adsEnabledGlobally)
            : prevPayload.adsEnabledGlobally;

        const nextCustomAds = body.customAdsEnabled !== undefined
            ? parseBooleanInput(body.customAdsEnabled, prevPayload.customAdsEnabled)
            : prevPayload.customAdsEnabled;

        const nextPublicWebsiteAds = body.publicWebsiteAdsEnabled !== undefined
            ? parseBooleanInput(body.publicWebsiteAdsEnabled, prevPayload.publicWebsiteAdsEnabled)
            : prevPayload.publicWebsiteAdsEnabled;

        const nextStickyAllowDismiss = body.stickyAllowDismiss !== undefined
            ? parseBooleanInput(body.stickyAllowDismiss, prevPayload.stickyAllowDismiss)
            : prevPayload.stickyAllowDismiss;

        let nextActivePlacements = prevPayload.activePlacements;
        if (Array.isArray(body.activePlacements)) {
            nextActivePlacements = body.activePlacements
                .map((item) => String(item || "").trim())
                .filter((item) => AD_PLACEMENTS.includes(item));
            if (nextActivePlacements.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: "Keep at least one active advertisement placement selected",
                });
            }
        }

        const incomingGroups = body.eligiblePageGroups && typeof body.eligiblePageGroups === "object"
            ? body.eligiblePageGroups
            : null;
        const nextEligibleGroups = incomingGroups
            ? {
                  publicPages: parseBooleanInput(incomingGroups.publicPages, prevPayload.eligiblePageGroups.publicPages),
                  dashboardPages: parseBooleanInput(incomingGroups.dashboardPages, prevPayload.eligiblePageGroups.dashboardPages),
                  cataloguePages: parseBooleanInput(incomingGroups.cataloguePages, prevPayload.eligiblePageGroups.cataloguePages),
                  invoiceHistoryPages: parseBooleanInput(
                      incomingGroups.invoiceHistoryPages,
                      prevPayload.eligiblePageGroups.invoiceHistoryPages
                  ),
              }
            : prevPayload.eligiblePageGroups;

        let nextGoogleAdSense = prevPayload.googleAdSenseEnabled;
        if (body.googleAdSenseEnabled !== undefined) {
            nextGoogleAdSense = parseBooleanInput(body.googleAdSenseEnabled, prevPayload.googleAdSenseEnabled);
            if (nextGoogleAdSense) {
                if (!prevAdSenseDoc?.publisherId) {
                    return res.status(400).json({
                        success: false,
                        message: "Configure a valid Google AdSense Publisher ID on the Google AdSense page before enabling AdSense",
                    });
                }
                if (!prevAdSenseDoc?.complianceAcknowledged) {
                    return res.status(400).json({
                        success: false,
                        message: "Acknowledge Google AdSense content-page policy compliance before enabling AdSense",
                    });
                }
            }
        }

        const clampInt = (val, fallback, min, max) => {
            if (val === undefined || val === null || val === "") return fallback;
            const n = Number(val);
            if (!Number.isFinite(n)) return fallback;
            return Math.min(max, Math.max(min, Math.round(n)));
        };

        const nextBannerRotationInterval = clampInt(
            body.bannerRotationIntervalSeconds,
            prevPayload.bannerRotationIntervalSeconds,
            5,
            300
        );
        const nextBannerCloseCooldown = clampInt(
            body.bannerCloseCooldownSeconds,
            prevPayload.bannerCloseCooldownSeconds,
            10,
            3600
        );
        const nextBannerAutoRotation = body.bannerAutoRotationEnabled !== undefined
            ? parseBooleanInput(body.bannerAutoRotationEnabled, prevPayload.bannerAutoRotationEnabled)
            : prevPayload.bannerAutoRotationEnabled;
        const nextBannerCloseButton = body.bannerCloseButtonEnabled !== undefined
            ? parseBooleanInput(body.bannerCloseButtonEnabled, prevPayload.bannerCloseButtonEnabled)
            : prevPayload.bannerCloseButtonEnabled;
        const nextBannerCloseDelay = clampInt(
            body.bannerCloseDelaySeconds,
            prevPayload.bannerCloseDelaySeconds,
            0,
            30
        );
        const nextFullscreenFrequency = clampInt(
            body.fullscreenDisplayFrequencyMinutes,
            prevPayload.fullscreenDisplayFrequencyMinutes,
            1,
            1440
        );
        const nextFullscreenCloseDelay = clampInt(
            body.fullscreenCloseDelaySeconds,
            prevPayload.fullscreenCloseDelaySeconds,
            0,
            30
        );

        const [updatedSettingsDoc, updatedAdSenseDoc] = await Promise.all([
            AdminSettings.findOneAndUpdate(
                { key: "default" },
                {
                    $set: {
                        adsEnabledGlobally: nextAdsGlobally,
                        customAdsEnabled: nextCustomAds,
                        publicWebsiteAdsEnabled: nextPublicWebsiteAds,
                        stickyAllowDismiss: nextStickyAllowDismiss,
                        activePlacements: nextActivePlacements,
                        eligiblePageGroups: nextEligibleGroups,
                        bannerRotationIntervalSeconds: nextBannerRotationInterval,
                        bannerCloseCooldownSeconds: nextBannerCloseCooldown,
                        bannerAutoRotationEnabled: nextBannerAutoRotation,
                        bannerCloseButtonEnabled: nextBannerCloseButton,
                        bannerCloseDelaySeconds: nextBannerCloseDelay,
                        fullscreenDisplayFrequencyMinutes: nextFullscreenFrequency,
                        fullscreenCloseDelaySeconds: nextFullscreenCloseDelay,
                        updatedBy: req.admin.id,
                    },
                },
                { upsert: true, returnDocument: "after" }
            ).lean(),
            body.googleAdSenseEnabled !== undefined
                ? AdSenseConfig.findOneAndUpdate(
                      { key: "default" },
                      {
                          $set: {
                              enabled: nextGoogleAdSense,
                              updatedBy: req.admin.id,
                          },
                      },
                      { upsert: true, returnDocument: "after" }
                  ).lean()
                : Promise.resolve(prevAdSenseDoc),
        ]);

        const nextPayload = buildGlobalControlPayload(updatedSettingsDoc, updatedAdSenseDoc);

        await logAdminAction({
            action: "GLOBAL_AD_CONTROL_UPDATED",
            entityType: "global_control",
            entityId: String(updatedSettingsDoc._id),
            description: `Updated centralized ad control (Master: ${nextPayload.adsEnabledGlobally ? "ON" : "OFF"}, Custom: ${nextPayload.customAdsEnabled ? "ON" : "OFF"}, AdSense: ${nextPayload.googleAdSenseEnabled ? "ON" : "OFF"}, Public Web: ${nextPayload.publicWebsiteAdsEnabled ? "ON" : "OFF"})`,
            previousState: {
                adsEnabledGlobally: prevPayload.adsEnabledGlobally,
                customAdsEnabled: prevPayload.customAdsEnabled,
                googleAdSenseEnabled: prevPayload.googleAdSenseEnabled,
                publicWebsiteAdsEnabled: prevPayload.publicWebsiteAdsEnabled,
                activePlacements: prevPayload.activePlacements,
                eligiblePageGroups: prevPayload.eligiblePageGroups,
            },
            newState: {
                adsEnabledGlobally: nextPayload.adsEnabledGlobally,
                customAdsEnabled: nextPayload.customAdsEnabled,
                googleAdSenseEnabled: nextPayload.googleAdSenseEnabled,
                publicWebsiteAdsEnabled: nextPayload.publicWebsiteAdsEnabled,
                activePlacements: nextPayload.activePlacements,
                eligiblePageGroups: nextPayload.eligiblePageGroups,
            },
            req,
        });

        return res.status(200).json({
            success: true,
            message: "Centralized advertisement controls updated",
            data: {
                control: nextPayload,
            },
        });
    } catch (error) {
        console.error("Update Global Ad Control Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to update centralized advertisement controls",
        });
    }
};

export const listAdminShops = async (req, res) => {
    try {
        const {
            page = 1,
            limit = 10,
            search = "",
            adStatus = "all",
        } = req.query;

        const safePage = Math.max(1, Number(page) || 1);
        const safeLimit = Math.min(100, Math.max(1, Number(limit) || 10));
        const skip = (safePage - 1) * safeLimit;

        const query = {};
        if (typeof search === "string" && search.trim()) {
            const term = search.trim();
            const rx = new RegExp(escapeRegex(term), "i");
            const matchingOwners = await Owner.find({
                $or: [{ email: rx }, { name: rx }],
            })
                .select("_id")
                .lean();
            const ownerIds = matchingOwners.map((o) => o._id);

            const orConditions = [{ shopName: rx }];
            if (ownerIds.length > 0) {
                orConditions.push({ ownerId: { $in: ownerIds } });
            }
            if (mongoose.Types.ObjectId.isValid(term)) {
                orConditions.push({ _id: new mongoose.Types.ObjectId(term) });
            }
            query.$or = orConditions;
        }

        if (adStatus === "enabled") {
            query.adsEnabled = { $ne: false };
        } else if (adStatus === "disabled") {
            query.adsEnabled = false;
        }

        const [total, shops, totalAllShops, disabledShopsCount, settingsDoc] = await Promise.all([
            Shop.countDocuments(query),
            Shop.find(query)
                .populate("ownerId", "name email phone")
                .sort({ updatedAt: -1, _id: -1 })
                .skip(skip)
                .limit(safeLimit)
                .lean(),
            Shop.countDocuments({}),
            Shop.countDocuments({ adsEnabled: false }),
            AdminSettings.findOne({ key: "default" }).select("adsEnabledGlobally").lean(),
        ]);

        return res.status(200).json({
            success: true,
            data: {
                globalAdsEnabled: settingsDoc?.adsEnabledGlobally !== false,
                summary: {
                    totalShops: totalAllShops,
                    enabledShops: Math.max(0, totalAllShops - disabledShopsCount),
                    disabledShops: disabledShopsCount,
                },
                shops: shops.map((s) => ({
                    shopId: String(s._id),
                    shopName: s.shopName,
                    phone: s.phone,
                    address: s.address,
                    adsEnabled: s.adsEnabled !== false,
                    adsUpdatedAt: s.adsUpdatedAt || s.updatedAt,
                    adsUpdatedBy: s.adsUpdatedBy || "",
                    createdAt: s.createdAt,
                    owner: s.ownerId
                        ? {
                              id: String(s.ownerId._id),
                              name: s.ownerId.name,
                              email: s.ownerId.email,
                              phone: s.ownerId.phone,
                          }
                        : null,
                })),
                pagination: {
                    page: safePage,
                    limit: safeLimit,
                    total,
                    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
                },
            },
        });
    } catch (error) {
        console.error("List Admin Shops Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to fetch shop advertisement controls",
        });
    }
};

export const getAdminShopAdDetails = async (req, res) => {
    try {
        const { shopId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(shopId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Shop ID",
            });
        }

        const [shop, settingsDoc] = await Promise.all([
            Shop.findById(shopId).populate("ownerId", "name email phone").lean(),
            AdminSettings.findOne({ key: "default" }).select("adsEnabledGlobally customAdsEnabled").lean(),
        ]);

        if (!shop) {
            return res.status(404).json({
                success: false,
                message: "Shop not found",
            });
        }

        const globalOn = settingsDoc?.adsEnabledGlobally !== false && settingsDoc?.customAdsEnabled !== false;
        const shopOn = shop.adsEnabled !== false;

        return res.status(200).json({
            success: true,
            data: {
                shop: {
                    shopId: String(shop._id),
                    shopName: shop.shopName,
                    phone: shop.phone,
                    address: shop.address,
                    adsEnabled: shopOn,
                    effectiveAdsAllowed: globalOn && shopOn,
                    globalAdsEnabled: globalOn,
                    adsUpdatedAt: shop.adsUpdatedAt || shop.updatedAt,
                    adsUpdatedBy: shop.adsUpdatedBy || "",
                    owner: shop.ownerId
                        ? {
                              id: String(shop.ownerId._id),
                              name: shop.ownerId.name,
                              email: shop.ownerId.email,
                          }
                        : null,
                },
            },
        });
    } catch (error) {
        console.error("Get Shop Ad Details Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to load shop advertisement configuration",
        });
    }
};

export const updateShopAdStatus = async (req, res) => {
    try {
        const { shopId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(shopId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid Shop ID",
            });
        }

        if (req.body?.adsEnabled === undefined) {
            return res.status(400).json({
                success: false,
                message: "adsEnabled boolean is required",
            });
        }

        const existingShop = await Shop.findById(shopId).select("_id shopName adsEnabled").lean();
        if (!existingShop) {
            return res.status(404).json({
                success: false,
                message: "Shop not found",
            });
        }

        const previousAdsEnabled = existingShop.adsEnabled !== false;
        const nextAdsEnabled = parseBooleanInput(req.body.adsEnabled, previousAdsEnabled);
        const now = new Date();

        const updatedShop = await Shop.findByIdAndUpdate(
            shopId,
            {
                $set: {
                    adsEnabled: nextAdsEnabled,
                    adsUpdatedAt: now,
                    adsUpdatedBy: req.admin.id,
                },
            },
            { returnDocument: "after" }
        )
            .populate("ownerId", "name email phone")
            .lean();

        await logAdminAction({
            action: "SHOP_AD_STATUS_UPDATED",
            entityType: "shop_ads",
            entityId: String(updatedShop._id),
            description: `${nextAdsEnabled ? "Enabled" : "Stopped"} advertisements for shop "${updatedShop.shopName}" (${String(updatedShop._id)})`,
            previousState: { adsEnabled: previousAdsEnabled },
            newState: { adsEnabled: nextAdsEnabled },
            affectedShopIds: [String(updatedShop._id)],
            req,
        });

        return res.status(200).json({
            success: true,
            message: `Advertisements ${nextAdsEnabled ? "enabled" : "stopped"} for ${updatedShop.shopName}`,
            data: {
                shop: {
                    shopId: String(updatedShop._id),
                    shopName: updatedShop.shopName,
                    adsEnabled: updatedShop.adsEnabled !== false,
                    adsUpdatedAt: updatedShop.adsUpdatedAt,
                    adsUpdatedBy: updatedShop.adsUpdatedBy,
                },
            },
        });
    } catch (error) {
        console.error("Update Shop Ad Status Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to update shop advertisement status",
        });
    }
};

export const bulkUpdateShopAdStatus = async (req, res) => {
    try {
        const scope = String(req.body?.scope || "").trim();
        if (!["selected", "all"].includes(scope)) {
            return res.status(400).json({
                success: false,
                message: "Bulk operation scope must be 'selected' or 'all'",
            });
        }

        if (req.body?.adsEnabled === undefined) {
            return res.status(400).json({
                success: false,
                message: "adsEnabled boolean is required",
            });
        }

        const nextAdsEnabled = parseBooleanInput(req.body.adsEnabled, true);
        const now = new Date();

        let filter = {};
        let targetIds = [];

        if (scope === "selected") {
            const rawIds = Array.isArray(req.body?.shopIds) ? req.body.shopIds : [];
            const uniqueValidIds = Array.from(
                new Set(rawIds.map((id) => String(id || "").trim()).filter((id) => mongoose.Types.ObjectId.isValid(id)))
            );

            if (uniqueValidIds.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: "Select at least one valid shop",
                });
            }

            const existingTargetShops = await Shop.find({ _id: { $in: uniqueValidIds } })
                .select("_id adsEnabled")
                .lean();
            if (existingTargetShops.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "No matching shops found for bulk update",
                });
            }

            targetIds = existingTargetShops.map((s) => String(s._id));
            filter = { _id: { $in: existingTargetShops.map((s) => s._id) } };
        } else {
            const allShops = await Shop.find({}).select("_id").lean();
            targetIds = allShops.map((s) => String(s._id));
        }

        const result = await Shop.updateMany(filter, {
            $set: {
                adsEnabled: nextAdsEnabled,
                adsUpdatedAt: now,
                adsUpdatedBy: req.admin.id,
            },
        });

        await logAdminAction({
            action: "BULK_SHOP_AD_STATUS_UPDATED",
            entityType: "shop_ads",
            entityId: scope,
            description: `${nextAdsEnabled ? "Enabled" : "Stopped"} advertisements for ${scope === "all" ? "all shops" : `${targetIds.length} selected shop(s)`}`,
            previousState: { scope, targetCount: targetIds.length },
            newState: { scope, adsEnabled: nextAdsEnabled, modifiedCount: result.modifiedCount ?? 0 },
            affectedShopIds: targetIds.slice(0, 500),
            metadata: {
                scope,
                matchedCount: result.matchedCount ?? targetIds.length,
                modifiedCount: result.modifiedCount ?? 0,
            },
            req,
        });

        return res.status(200).json({
            success: true,
            message: `${nextAdsEnabled ? "Enabled" : "Stopped"} advertisements for ${scope === "all" ? "all shops" : `${targetIds.length} selected shop(s)`}`,
            data: {
                scope,
                adsEnabled: nextAdsEnabled,
                matchedCount: result.matchedCount ?? targetIds.length,
                modifiedCount: result.modifiedCount ?? 0,
                affectedShopIds: targetIds,
            },
        });
    } catch (error) {
        console.error("Bulk Update Shop Ad Status Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to perform bulk shop advertisement update",
        });
    }
};
