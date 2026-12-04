import mongoose from "mongoose";
import Advertisement, { AD_PLACEMENTS, AD_TYPES } from "../../models/admin/advertisement.model.js";
import AdDailyStat from "../../models/admin/adDailyStat.model.js";
import AdminActivityLog from "../../models/admin/adminActivityLog.model.js";
import { computeEffectiveStatus } from "./adminAds.controller.js";
import { getIstDateKey } from "../../validation/admin/adminValidation.js";

const IST_OFFSET_MS = 330 * 60 * 1000;

const shiftIstDayKey = (dateKey, deltaDays) => {
    const [y, m, d] = dateKey.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
};

const formatDateLabel = (dateKey) => {
    const [y, m, d] = dateKey.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0) - IST_OFFSET_MS);
    return dt.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        timeZone: "Asia/Kolkata",
    });
};

const buildDateKeySeries = (startKey, endKey) => {
    const keys = [];
    let cursor = startKey;
    let guard = 0;
    while (cursor <= endKey && guard < 95) {
        keys.push(cursor);
        cursor = shiftIstDayKey(cursor, 1);
        guard += 1;
    }
    return keys;
};

export const getAdminOverview = async (req, res) => {
    try {
        const now = new Date();
        const todayKey = getIstDateKey(now);
        const weekStartKey = shiftIstDayKey(todayKey, -6);

        const [ads, dailyStats, recentLogs] = await Promise.all([
            Advertisement.find({}).lean(),
            AdDailyStat.find({ dateKey: { $gte: weekStartKey, $lte: todayKey } }).lean(),
            AdminActivityLog.find({})
                .sort({ createdAt: -1 })
                .limit(8)
                .lean(),
        ]);

        let activeAds = 0;
        let disabledAds = 0;
        let scheduledAds = 0;
        let expiredAds = 0;
        let totalImpressions = 0;
        let totalClicks = 0;
        let totalCloses = 0;
        let totalRedisplays = 0;
        let bannerImpressions = 0;
        let bannerClicks = 0;
        let fullscreenImpressions = 0;
        let fullscreenClicks = 0;

        for (const ad of ads) {
            const st = computeEffectiveStatus(ad, now);
            if (st === "active") activeAds += 1;
            else if (st === "disabled") disabledAds += 1;
            else if (st === "scheduled") scheduledAds += 1;
            else if (st === "expired") expiredAds += 1;

            const imp = Number(ad.impressionsCount || 0);
            const clk = Number(ad.clicksCount || 0);
            const cls = Number(ad.closeCount || 0);
            const rds = Number(ad.redisplayCount || 0);
            totalImpressions += imp;
            totalClicks += clk;
            totalCloses += cls;
            totalRedisplays += rds;

            if (ad.adType === "fullscreen") {
                fullscreenImpressions += imp;
                fullscreenClicks += clk;
            } else {
                bannerImpressions += imp;
                bannerClicks += clk;
            }
        }

        const totalAds = ads.length;
        const inactiveAds = totalAds - activeAds;
        const overallCtr = totalImpressions > 0
            ? Number(((totalClicks / totalImpressions) * 100).toFixed(2))
            : 0;

        const dayMap = new Map();
        for (const dk of buildDateKeySeries(weekStartKey, todayKey)) {
            dayMap.set(dk, {
                dateKey: dk,
                label: formatDateLabel(dk),
                impressions: 0,
                clicks: 0,
                ctr: 0,
            });
        }

        for (const stat of dailyStats) {
            const bucket = dayMap.get(stat.dateKey);
            if (bucket) {
                bucket.impressions += Number(stat.impressions || 0);
                bucket.clicks += Number(stat.clicks || 0);
            }
        }

        const last7DaysTrend = Array.from(dayMap.values()).map((row) => ({
            ...row,
            ctr: row.impressions > 0 ? Number(((row.clicks / row.impressions) * 100).toFixed(2)) : 0,
        }));

        return res.status(200).json({
            success: true,
            data: {
                kpis: {
                    totalAds,
                    activeAds,
                    inactiveAds,
                    disabledAds,
                    scheduledAds,
                    expiredAds,
                    totalImpressions,
                    totalClicks,
                    totalCloses,
                    totalRedisplays,
                    overallCtr,
                    bannerImpressions,
                    bannerClicks,
                    bannerCtr: bannerImpressions > 0 ? Number(((bannerClicks / bannerImpressions) * 100).toFixed(2)) : 0,
                    fullscreenImpressions,
                    fullscreenClicks,
                    fullscreenCtr: fullscreenImpressions > 0 ? Number(((fullscreenClicks / fullscreenImpressions) * 100).toFixed(2)) : 0,
                },
                last7DaysTrend,
                recentActivity: recentLogs,
            },
        });
    } catch (error) {
        console.error("Admin Overview Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to load admin overview metrics",
        });
    }
};

export const getAdminAnalytics = async (req, res) => {
    try {
        const { startDate, endDate, adId = "", placement = "", adType = "" } = req.query;
        const now = new Date();
        const todayKey = getIstDateKey(now);

        const dateRx = /^\d{4}-\d{2}-\d{2}$/;
        let endKey = dateRx.test(String(endDate || "")) ? String(endDate) : todayKey;
        let startKey = dateRx.test(String(startDate || ""))
            ? String(startDate)
            : shiftIstDayKey(todayKey, -13);

        if (startKey > endKey) {
            const tmp = startKey;
            startKey = endKey;
            endKey = tmp;
        }

        const keys = buildDateKeySeries(startKey, endKey);
        if (keys.length > 90) {
            startKey = shiftIstDayKey(endKey, -89);
        }
        const seriesKeys = buildDateKeySeries(startKey, endKey);

        const adFilter = {};
        if (adId) {
            if (!mongoose.Types.ObjectId.isValid(adId)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid advertisement filter ID",
                });
            }
            adFilter._id = new mongoose.Types.ObjectId(adId);
        }
        if (placement && AD_PLACEMENTS.includes(String(placement))) {
            adFilter.placements = String(placement);
        }
        if (adType && AD_TYPES.includes(String(adType))) {
            adFilter.adType = String(adType) === "fullscreen" ? "fullscreen" : { $ne: "fullscreen" };
        }

        const matchedAds = await Advertisement.find(adFilter).lean();
        const matchedAdIds = matchedAds.map((a) => a._id);
        const adTypeMap = new Map(matchedAds.map((a) => [String(a._id), a.adType === "fullscreen" ? "fullscreen" : "banner"]));

        const statQuery = {
            dateKey: { $gte: startKey, $lte: endKey },
            adId: { $in: matchedAdIds },
        };
        const stats = matchedAdIds.length > 0 ? await AdDailyStat.find(statQuery).lean() : [];

        const dayMap = new Map();
        for (const dk of seriesKeys) {
            dayMap.set(dk, {
                dateKey: dk,
                date: formatDateLabel(dk),
                impressions: 0,
                clicks: 0,
                closes: 0,
                redisplays: 0,
                bannerImpressions: 0,
                bannerClicks: 0,
                fullscreenImpressions: 0,
                fullscreenClicks: 0,
                ctr: 0,
            });
        }

        const adPeriodMap = new Map();
        for (const stat of stats) {
            const imp = Number(stat.impressions || 0);
            const clk = Number(stat.clicks || 0);
            const cls = Number(stat.closes || 0);
            const rds = Number(stat.redisplays || 0);
            const fmt = adTypeMap.get(String(stat.adId)) || "banner";

            const dayRow = dayMap.get(stat.dateKey);
            if (dayRow) {
                dayRow.impressions += imp;
                dayRow.clicks += clk;
                dayRow.closes += cls;
                dayRow.redisplays += rds;
                if (fmt === "fullscreen") {
                    dayRow.fullscreenImpressions += imp;
                    dayRow.fullscreenClicks += clk;
                } else {
                    dayRow.bannerImpressions += imp;
                    dayRow.bannerClicks += clk;
                }
            }

            const key = String(stat.adId);
            if (!adPeriodMap.has(key)) {
                adPeriodMap.set(key, { impressions: 0, clicks: 0, closes: 0, redisplays: 0 });
            }
            adPeriodMap.get(key).impressions += imp;
            adPeriodMap.get(key).clicks += clk;
            adPeriodMap.get(key).closes += cls;
            adPeriodMap.get(key).redisplays += rds;
        }

        const dailySeries = Array.from(dayMap.values()).map((row) => ({
            ...row,
            ctr: row.impressions > 0 ? Number(((row.clicks / row.impressions) * 100).toFixed(2)) : 0,
        }));

        const totalImpressions = dailySeries.reduce((s, r) => s + r.impressions, 0);
        const totalClicks = dailySeries.reduce((s, r) => s + r.clicks, 0);
        const totalCloses = dailySeries.reduce((s, r) => s + r.closes, 0);
        const totalRedisplays = dailySeries.reduce((s, r) => s + r.redisplays, 0);
        const bannerImpressions = dailySeries.reduce((s, r) => s + r.bannerImpressions, 0);
        const bannerClicks = dailySeries.reduce((s, r) => s + r.bannerClicks, 0);
        const fullscreenImpressions = dailySeries.reduce((s, r) => s + r.fullscreenImpressions, 0);
        const fullscreenClicks = dailySeries.reduce((s, r) => s + r.fullscreenClicks, 0);
        const overallCtr = totalImpressions > 0 ? Number(((totalClicks / totalImpressions) * 100).toFixed(2)) : 0;

        const adPerformance = matchedAds.map((ad) => {
            const pStats = adPeriodMap.get(String(ad._id)) || { impressions: 0, clicks: 0, closes: 0, redisplays: 0 };
            const ctr = pStats.impressions > 0
                ? Number(((pStats.clicks / pStats.impressions) * 100).toFixed(2))
                : 0;
            return {
                _id: ad._id,
                title: ad.title,
                adType: ad.adType === "fullscreen" ? "fullscreen" : "banner",
                advertiserName: ad.advertiserName,
                placements: ad.placements,
                effectiveStatus: computeEffectiveStatus(ad, now),
                periodImpressions: pStats.impressions,
                periodClicks: pStats.clicks,
                periodCloses: pStats.closes,
                periodRedisplays: pStats.redisplays,
                periodCtr: ctr,
                lifetimeImpressions: Number(ad.impressionsCount || 0),
                lifetimeClicks: Number(ad.clicksCount || 0),
                lifetimeCloses: Number(ad.closeCount || 0),
                lifetimeRedisplays: Number(ad.redisplayCount || 0),
            };
        });

        return res.status(200).json({
            success: true,
            data: {
                range: { startDate: startKey, endDate: endKey },
                summary: {
                    totalImpressions,
                    totalClicks,
                    totalCloses,
                    totalRedisplays,
                    overallCtr,
                    bannerImpressions,
                    bannerClicks,
                    bannerCtr: bannerImpressions > 0 ? Number(((bannerClicks / bannerImpressions) * 100).toFixed(2)) : 0,
                    fullscreenImpressions,
                    fullscreenClicks,
                    fullscreenCtr: fullscreenImpressions > 0 ? Number(((fullscreenClicks / fullscreenImpressions) * 100).toFixed(2)) : 0,
                    adCount: matchedAds.length,
                },
                dailySeries,
                adPerformance,
            },
        });
    } catch (error) {
        console.error("Admin Analytics Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to load advertisement analytics",
        });
    }
};
