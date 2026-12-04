import Advertisement, { AD_PLACEMENTS, AD_TYPES } from "../../models/admin/advertisement.model.js";
import AdSenseConfig from "../../models/admin/adSenseConfig.model.js";
import AdminSettings from "../../models/admin/adminSettings.model.js";
import { validateHttpUrl } from "../../validation/admin/adminValidation.js";

const EXCLUDED_ROUTE_PREFIXES = [
    "/billing",
    "/checkout",
    "/payment",
    "/accounts",
    "/profile",
    "/activity",
    "/login",
    "/register",
    "/forgot-password",
    "/admin",
];

const DEFAULT_ACTIVE_PLACEMENTS = [
    "bottom_sticky",
    "top_banner",
    "in_content",
    "sidebar_banner",
    "fullscreen_interstitial",
    "home_top",
    "home_mid",
    "features_banner",
    "pricing_banner",
    "public_footer",
];

export const DEFAULT_ELIGIBLE_PAGE_GROUPS = {
    publicPages: true,
    dashboardPages: false,
    cataloguePages: false,
    invoiceHistoryPages: false,
};

export const resolveRoutePageGroup = (routePath = "", explicitPageGroup = "") => {
    const cleanPath = String(routePath || "").trim().toLowerCase();
    for (const prefix of EXCLUDED_ROUTE_PREFIXES) {
        if (cleanPath === prefix || cleanPath.startsWith(`${prefix}/`)) {
            return { pageGroup: "excluded", isExcluded: true, isPublicContentPage: false };
        }
    }

    if (cleanPath.startsWith("/dashboard") || explicitPageGroup === "dashboardPages") {
        return { pageGroup: "dashboardPages", isExcluded: false, isPublicContentPage: false };
    }

    if (
        cleanPath.startsWith("/products") ||
        cleanPath.startsWith("/product/") ||
        cleanPath.startsWith("/archived") ||
        explicitPageGroup === "cataloguePages"
    ) {
        return { pageGroup: "cataloguePages", isExcluded: false, isPublicContentPage: false };
    }

    if (cleanPath.startsWith("/invoices") || explicitPageGroup === "invoiceHistoryPages") {
        return { pageGroup: "invoiceHistoryPages", isExcluded: false, isPublicContentPage: false };
    }

    return { pageGroup: "publicPages", isExcluded: false, isPublicContentPage: true };
};

export const getOrCreateDefaultAdminSettings = async () => {
    return AdminSettings.findOneAndUpdate(
        { key: "default" },
        { $setOnInsert: { key: "default" } },
        { upsert: true, returnDocument: "after" }
    ).lean();
};

export const normalizeSettingsState = (settings) => {
    const rawGroups = settings?.eligiblePageGroups || {};
    let activePlacements =
        Array.isArray(settings?.activePlacements) && settings.activePlacements.length > 0
            ? settings.activePlacements.filter((p) => AD_PLACEMENTS.includes(p))
            : DEFAULT_ACTIVE_PLACEMENTS;

    if (
        Array.isArray(settings?.activePlacements) &&
        settings.activePlacements.length > 0 &&
        !activePlacements.includes("fullscreen_interstitial")
    ) {
        activePlacements = [...activePlacements, "fullscreen_interstitial"];
    }

    return {
        adsEnabledGlobally: settings?.adsEnabledGlobally !== false,
        customAdsEnabled: settings?.customAdsEnabled !== false,
        publicWebsiteAdsEnabled: settings?.publicWebsiteAdsEnabled !== false,
        stickyAllowDismiss: settings?.stickyAllowDismiss !== false,
        activePlacements,
        eligiblePageGroups: {
            publicPages: rawGroups.publicPages !== false,
            dashboardPages: Boolean(rawGroups.dashboardPages),
            cataloguePages: Boolean(rawGroups.cataloguePages),
            invoiceHistoryPages: Boolean(rawGroups.invoiceHistoryPages),
        },
        maxAdsPerPlacement: Math.min(20, Math.max(1, Number(settings?.maxAdsPerPlacement) || 2)),
        impressionCooldownSeconds: Math.min(3600, Math.max(5, Number(settings?.impressionCooldownSeconds) || 30)),
        bannerRotationIntervalSeconds: Math.min(300, Math.max(5, Number(settings?.bannerRotationIntervalSeconds) || 15)),
        bannerCloseCooldownSeconds: Math.min(3600, Math.max(10, Number(settings?.bannerCloseCooldownSeconds) || 120)),
        bannerAutoRotationEnabled: settings?.bannerAutoRotationEnabled !== false,
        bannerCloseButtonEnabled: settings?.bannerCloseButtonEnabled !== false,
        bannerCloseDelaySeconds: Math.min(30, Math.max(0, Number(settings?.bannerCloseDelaySeconds ?? 5))),
        fullscreenDisplayFrequencyMinutes: Math.min(1440, Math.max(1, Number(settings?.fullscreenDisplayFrequencyMinutes) || 60)),
        fullscreenCloseDelaySeconds: Math.min(30, Math.max(0, Number(settings?.fullscreenCloseDelaySeconds ?? 5))),
    };
};

export const evaluateAdvertisementDisplayEligibility = async ({
    placement = "",
    adType = "",
    routePath = "/",
    pageGroup = "",
    shop = null,
    now = new Date(),
} = {}) => {
    const [settingsDoc, adSenseDoc] = await Promise.all([
        AdminSettings.findOne({ key: "default" }).lean(),
        AdSenseConfig.findOne({ key: "default" }).lean(),
    ]);

    const settings = normalizeSettingsState(settingsDoc);
    const routeInfo = resolveRoutePageGroup(routePath, pageGroup);
    const cleanPlacement = typeof placement === "string" ? placement.trim() : "";
    const cleanAdType = AD_TYPES.includes(String(adType || "").trim())
        ? String(adType).trim()
        : "";

    const baseConfig = {
        adsEnabledGlobally: settings.adsEnabledGlobally,
        customAdsEnabled: settings.customAdsEnabled,
        publicWebsiteAdsEnabled: settings.publicWebsiteAdsEnabled,
        stickyAllowDismiss: settings.stickyAllowDismiss,
        pageGroup: routeInfo.pageGroup,
        shopAdsEnabled: shop ? shop.adsEnabled !== false : true,
        deliveryConfig: {
            bannerRotationIntervalSeconds: settings.bannerRotationIntervalSeconds,
            bannerCloseCooldownSeconds: settings.bannerCloseCooldownSeconds,
            bannerAutoRotationEnabled: settings.bannerAutoRotationEnabled,
            bannerCloseButtonEnabled: settings.bannerCloseButtonEnabled,
            bannerCloseDelaySeconds: settings.bannerCloseDelaySeconds,
            fullscreenDisplayFrequencyMinutes: settings.fullscreenDisplayFrequencyMinutes,
            fullscreenCloseDelaySeconds: settings.fullscreenCloseDelaySeconds,
        },
    };

    if (!settings.adsEnabledGlobally) {
        return {
            ads: [],
            adsense: { enabled: false },
            config: { ...baseConfig, reason: "GLOBAL_ADS_DISABLED" },
        };
    }

    const adSenseAllowedByRoute =
        cleanAdType !== "fullscreen" &&
        routeInfo.isPublicContentPage &&
        !routeInfo.isExcluded &&
        settings.publicWebsiteAdsEnabled &&
        settings.eligiblePageGroups.publicPages;

    const adSenseEnabled = Boolean(
        adSenseAllowedByRoute &&
        adSenseDoc?.enabled &&
        adSenseDoc?.publisherId &&
        (!shop || shop.adsEnabled !== false)
    );

    const publicAdSense = adSenseEnabled
        ? {
              enabled: true,
              publisherId: adSenseDoc.publisherId,
              autoAdsEnabled: Boolean(adSenseDoc.autoAdsEnabled),
              slots: adSenseDoc.slots || {},
          }
        : { enabled: false };

    if (!settings.customAdsEnabled) {
        return {
            ads: [],
            adsense: publicAdSense,
            config: { ...baseConfig, reason: "CUSTOM_ADS_DISABLED" },
        };
    }

    if (routeInfo.isExcluded) {
        return {
            ads: [],
            adsense: { enabled: false },
            config: { ...baseConfig, reason: "EXCLUDED_ROUTE" },
        };
    }

    if (routeInfo.pageGroup === "publicPages") {
        if (!settings.publicWebsiteAdsEnabled || !settings.eligiblePageGroups.publicPages) {
            return {
                ads: [],
                adsense: { enabled: false },
                config: { ...baseConfig, reason: "PUBLIC_WEBSITE_ADS_DISABLED" },
            };
        }
    } else if (!settings.eligiblePageGroups[routeInfo.pageGroup]) {
        return {
            ads: [],
            adsense: { enabled: false },
            config: { ...baseConfig, reason: "PAGE_GROUP_DISABLED" },
        };
    }

    if (cleanPlacement && cleanAdType !== "fullscreen") {
        if (!AD_PLACEMENTS.includes(cleanPlacement) || !settings.activePlacements.includes(cleanPlacement)) {
            return {
                ads: [],
                adsense: publicAdSense,
                config: { ...baseConfig, reason: "PLACEMENT_DISABLED" },
            };
        }
    }

    if (shop && shop.adsEnabled === false) {
        return {
            ads: [],
            adsense: { enabled: false },
            config: { ...baseConfig, reason: "SHOP_ADS_DISABLED" },
        };
    }

    const query = {
        isActive: true,
        startDate: { $lte: now },
        expiryDate: { $gte: now },
    };

    if (cleanAdType === "fullscreen") {
        query.adType = "fullscreen";
        if (cleanPlacement && AD_PLACEMENTS.includes(cleanPlacement)) {
            query.placements = cleanPlacement;
        }
    } else if (cleanAdType === "banner") {
        query.adType = { $ne: "fullscreen" };
        if (cleanPlacement) {
            query.placements = cleanPlacement;
        } else {
            query.placements = { $in: settings.activePlacements };
        }
    } else if (cleanPlacement) {
        query.placements = cleanPlacement;
        if (cleanPlacement === "fullscreen_interstitial") {
            query.adType = "fullscreen";
        } else {
            query.adType = { $ne: "fullscreen" };
        }
    } else {
        query.adType = { $ne: "fullscreen" };
        query.placements = { $in: settings.activePlacements };
    }

    if (shop?._id) {
        query.$or = [
            { shopTargetingMode: { $ne: "selected" } },
            { shopTargetingMode: "selected", targetShopIds: shop._id },
        ];
    } else {
        query.shopTargetingMode = { $ne: "selected" };
    }

    const rotationCap = Math.max(settings.maxAdsPerPlacement, 12);

    const candidates = await Advertisement.find(query)
        .select(
            "title description ctaText adType advertiserName redirectUrl banner.url placements startDate expiryDate allowDismiss closeDelaySeconds fullscreenCooldownMinutes shopTargetingMode"
        )
        .sort({ createdAt: -1 })
        .limit(rotationCap * 2)
        .lean();

    const validAds = [];
    for (const doc of candidates) {
        const validBanner = validateHttpUrl(doc.banner?.url || "");
        const validRedirect = validateHttpUrl(doc.redirectUrl || "");
        if (!validBanner || !validRedirect) continue;

        const docAdType = doc.adType === "fullscreen" ? "fullscreen" : "banner";
        const allowDismiss =
            docAdType === "fullscreen"
                ? doc.allowDismiss !== false
                : doc.allowDismiss !== false && settings.stickyAllowDismiss && settings.bannerCloseButtonEnabled;

        validAds.push({
            id: String(doc._id),
            title: doc.title,
            description: doc.description || "",
            ctaText: doc.ctaText || "Learn More",
            adType: docAdType,
            advertiserName: doc.advertiserName,
            redirectUrl: validRedirect,
            bannerUrl: validBanner,
            placements: doc.placements,
            allowDismiss,
            closeDelaySeconds: Math.min(
                30,
                Math.max(
                    0,
                    Number(
                        doc.closeDelaySeconds ??
                            (docAdType === "fullscreen"
                                ? settings.fullscreenCloseDelaySeconds
                                : settings.bannerCloseDelaySeconds)
                    )
                )
            ),
            fullscreenCooldownMinutes: Math.min(
                1440,
                Math.max(1, Number(doc.fullscreenCooldownMinutes ?? settings.fullscreenDisplayFrequencyMinutes))
            ),
        });

        if (validAds.length >= rotationCap) break;
    }

    return {
        ads: validAds,
        adsense: publicAdSense,
        config: {
            ...baseConfig,
            reason: validAds.length > 0 ? "ELIGIBLE" : "NO_MATCHING_ADS",
        },
    };
};

export const evaluateAdvertisementTrackingEligibility = async ({
    adId,
    shop = null,
    now = new Date(),
} = {}) => {
    const [settingsDoc, ad] = await Promise.all([
        AdminSettings.findOne({ key: "default" }).lean(),
        Advertisement.findOne({
            _id: adId,
            isActive: true,
            startDate: { $lte: now },
            expiryDate: { $gte: now },
        })
            .select("_id adType banner.url redirectUrl shopTargetingMode targetShopIds")
            .lean(),
    ]);

    const settings = normalizeSettingsState(settingsDoc);
    if (!settings.adsEnabledGlobally || !settings.customAdsEnabled) {
        return { eligible: false, settings, ad: null };
    }

    if (shop && shop.adsEnabled === false) {
        return { eligible: false, settings, ad: null };
    }

    if (!ad) {
        return { eligible: false, settings, ad: null };
    }

    if (
        ad.shopTargetingMode === "selected" &&
        (!shop?._id || !(ad.targetShopIds || []).some((sid) => String(sid) === String(shop._id)))
    ) {
        return { eligible: false, settings, ad: null };
    }

    if (!validateHttpUrl(ad.banner?.url || "") || !validateHttpUrl(ad.redirectUrl || "")) {
        return { eligible: false, settings, ad: null };
    }

    return { eligible: true, settings, ad };
};
