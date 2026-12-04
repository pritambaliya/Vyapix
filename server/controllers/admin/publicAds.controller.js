import crypto from "node:crypto";
import mongoose from "mongoose";
import Advertisement from "../../models/admin/advertisement.model.js";
import AdDailyStat from "../../models/admin/adDailyStat.model.js";
import { getClientIp } from "../../middleware/rateLimit.middleware.js";
import { getIstDateKey } from "../../validation/admin/adminValidation.js";
import {
    evaluateAdvertisementDisplayEligibility,
    evaluateAdvertisementTrackingEligibility,
} from "../../services/admin/adRuleEngine.service.js";

const recentTrackKeys = new Map();
const MAX_TRACK_KEYS = 20000;

const shouldDedupeTrack = (key, windowMs) => {
    const now = Date.now();
    const expiresAt = recentTrackKeys.get(key);
    if (expiresAt && expiresAt > now) {
        return true;
    }

    if (recentTrackKeys.size >= MAX_TRACK_KEYS) {
        for (const [k, exp] of recentTrackKeys.entries()) {
            if (exp <= now) recentTrackKeys.delete(k);
        }
        if (recentTrackKeys.size >= MAX_TRACK_KEYS) {
            const oldest = recentTrackKeys.keys().next().value;
            if (oldest) recentTrackKeys.delete(oldest);
        }
    }

    recentTrackKeys.set(key, now + windowMs);
    return false;
};

const makeVisitorKey = (req, prefix, adId) => {
    const ip = getClientIp(req);
    const ua = String(req.get?.("user-agent") || "").slice(0, 120);
    return `${prefix}:${adId}:${crypto.createHash("sha256").update(`${ip}|${ua}`).digest("hex").slice(0, 16)}`;
};

export const getPublicAds = async (req, res) => {
    try {
        res.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
        const placement = typeof req.query?.placement === "string" ? req.query.placement.trim() : "";
        const adType = typeof req.query?.adType === "string" ? req.query.adType.trim() : "";
        const routePath = typeof req.query?.route === "string" ? req.query.route.trim() : "/";
        const pageGroup = typeof req.query?.pageGroup === "string" ? req.query.pageGroup.trim() : "";

        const result = await evaluateAdvertisementDisplayEligibility({
            placement,
            adType,
            routePath,
            pageGroup,
            shop: req.shopContext || null,
        });

        return res.status(200).json({
            success: true,
            data: result,
        });
    } catch (error) {
        console.error("Get Public Ads Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to load advertisements",
        });
    }
};

export const trackPublicAdImpression = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: "Invalid advertisement ID" });
        }

        const now = new Date();
        const { eligible, settings, ad } = await evaluateAdvertisementTrackingEligibility({
            adId: id,
            shop: req.shopContext || null,
            now,
        });

        if (!eligible || !ad) {
            return res.status(404).json({
                success: false,
                message: "Active advertisement not found",
            });
        }

        const cooldownMs = Math.max(5, Number(settings?.impressionCooldownSeconds) || 30) * 1000;
        const dedupeKey = makeVisitorKey(req, "imp", id);
        if (shouldDedupeTrack(dedupeKey, cooldownMs)) {
            return res.status(200).json({
                success: true,
                deduplicated: true,
            });
        }

        const dateKey = getIstDateKey(now);
        await Promise.all([
            Advertisement.updateOne({ _id: ad._id }, { $inc: { impressionsCount: 1 } }),
            AdDailyStat.updateOne(
                { adId: ad._id, dateKey },
                { $inc: { impressions: 1 } },
                { upsert: true }
            ),
        ]);

        return res.status(200).json({
            success: true,
            deduplicated: false,
        });
    } catch (error) {
        console.error("Track Ad Impression Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to record impression",
        });
    }
};

export const trackPublicAdClick = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: "Invalid advertisement ID" });
        }

        const now = new Date();
        const { eligible, ad } = await evaluateAdvertisementTrackingEligibility({
            adId: id,
            shop: req.shopContext || null,
            now,
        });

        if (!eligible || !ad) {
            return res.status(404).json({
                success: false,
                message: "Active advertisement not found",
            });
        }

        const dedupeKey = makeVisitorKey(req, "clk", id);
        if (shouldDedupeTrack(dedupeKey, 3000)) {
            return res.status(200).json({
                success: true,
                deduplicated: true,
            });
        }

        const dateKey = getIstDateKey(now);
        await Promise.all([
            Advertisement.updateOne({ _id: ad._id }, { $inc: { clicksCount: 1 } }),
            AdDailyStat.updateOne(
                { adId: ad._id, dateKey },
                { $inc: { clicks: 1 } },
                { upsert: true }
            ),
        ]);

        return res.status(200).json({
            success: true,
            deduplicated: false,
        });
    } catch (error) {
        console.error("Track Ad Click Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to record click",
        });
    }
};

export const trackPublicAdClose = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: "Invalid advertisement ID" });
        }

        const now = new Date();
        const { eligible, ad } = await evaluateAdvertisementTrackingEligibility({
            adId: id,
            shop: req.shopContext || null,
            now,
        });

        if (!eligible || !ad) {
            return res.status(404).json({
                success: false,
                message: "Active advertisement not found",
            });
        }

        const dedupeKey = makeVisitorKey(req, "cls", id);
        if (shouldDedupeTrack(dedupeKey, 2000)) {
            return res.status(200).json({ success: true, deduplicated: true });
        }

        const dateKey = getIstDateKey(now);
        await Promise.all([
            Advertisement.updateOne({ _id: ad._id }, { $inc: { closeCount: 1 } }),
            AdDailyStat.updateOne(
                { adId: ad._id, dateKey },
                { $inc: { closes: 1 } },
                { upsert: true }
            ),
        ]);

        return res.status(200).json({ success: true, deduplicated: false });
    } catch (error) {
        console.error("Track Ad Close Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to record close event",
        });
    }
};

export const trackPublicAdRedisplay = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: "Invalid advertisement ID" });
        }

        const now = new Date();
        const { eligible, ad } = await evaluateAdvertisementTrackingEligibility({
            adId: id,
            shop: req.shopContext || null,
            now,
        });

        if (!eligible || !ad) {
            return res.status(404).json({
                success: false,
                message: "Active advertisement not found",
            });
        }

        const dedupeKey = makeVisitorKey(req, "rds", id);
        if (shouldDedupeTrack(dedupeKey, 5000)) {
            return res.status(200).json({ success: true, deduplicated: true });
        }

        const dateKey = getIstDateKey(now);
        await Promise.all([
            Advertisement.updateOne({ _id: ad._id }, { $inc: { redisplayCount: 1 } }),
            AdDailyStat.updateOne(
                { adId: ad._id, dateKey },
                { $inc: { redisplays: 1 } },
                { upsert: true }
            ),
        ]);

        return res.status(200).json({ success: true, deduplicated: false });
    } catch (error) {
        console.error("Track Ad Redisplay Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to record redisplay event",
        });
    }
};
