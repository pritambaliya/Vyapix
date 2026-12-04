import validator from "validator";
import AdminActivityLog from "../../models/admin/adminActivityLog.model.js";
import AdminSettings from "../../models/admin/adminSettings.model.js";
import { logAdminAction } from "../../services/admin/adminAudit.service.js";
import {
    parseBooleanInput,
    parseExpiryDate,
    parseStartDate,
    sanitizePlainText,
} from "../../validation/admin/adminValidation.js";

const escapeRegex = (str = "") => String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const getAdminActivityLogs = async (req, res) => {
    try {
        const {
            page = 1,
            limit = 20,
            action = "",
            entityType = "",
            search = "",
            startDate = "",
            endDate = "",
        } = req.query;

        const safePage = Math.max(1, Number(page) || 1);
        const safeLimit = Math.min(100, Math.max(1, Number(limit) || 20));
        const skip = (safePage - 1) * safeLimit;

        const query = {};
        if (typeof action === "string" && action.trim()) {
            query.action = action.trim();
        }
        if (typeof entityType === "string" && entityType.trim()) {
            query.entityType = entityType.trim();
        }
        if (typeof search === "string" && search.trim()) {
            const rx = new RegExp(escapeRegex(search.trim()), "i");
            query.$or = [
                { description: rx },
                { adminEmail: rx },
                { action: rx },
            ];
        }

        const parsedStart = startDate ? parseStartDate(startDate) : null;
        const parsedEnd = endDate ? parseExpiryDate(endDate) : null;
        if (parsedStart || parsedEnd) {
            query.createdAt = {};
            if (parsedStart) query.createdAt.$gte = parsedStart;
            if (parsedEnd) query.createdAt.$lte = parsedEnd;
        }

        const [total, logs] = await Promise.all([
            AdminActivityLog.countDocuments(query),
            AdminActivityLog.find(query)
                .sort({ createdAt: -1, _id: -1 })
                .skip(skip)
                .limit(safeLimit)
                .lean(),
        ]);

        return res.status(200).json({
            success: true,
            data: {
                logs,
                pagination: {
                    page: safePage,
                    limit: safeLimit,
                    total,
                    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
                },
            },
        });
    } catch (error) {
        console.error("Admin Activity Logs Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to fetch admin activity logs",
        });
    }
};

export const getAdminSettings = async (req, res) => {
    try {
        const settings = await AdminSettings.findOneAndUpdate(
            { key: "default" },
            { $setOnInsert: { key: "default" } },
            { upsert: true, returnDocument: "after" }
        ).lean();

        return res.status(200).json({
            success: true,
            data: {
                settings: {
                    portalName: settings.portalName,
                    supportEmail: settings.supportEmail || "",
                    adsEnabledGlobally: Boolean(settings.adsEnabledGlobally),
                    maxAdsPerPlacement: settings.maxAdsPerPlacement,
                    impressionCooldownSeconds: settings.impressionCooldownSeconds,
                    sessionHours: settings.sessionHours,
                    rememberSessionDays: settings.rememberSessionDays,
                    updatedAt: settings.updatedAt,
                },
            },
        });
    } catch (error) {
        console.error("Get Admin Settings Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to load admin settings",
        });
    }
};

export const updateAdminSettings = async (req, res) => {
    try {
        const body = req.body || {};
        const errors = {};

        const portalName = sanitizePlainText(body.portalName || "Vyapix Admin", 80);
        const supportEmail = typeof body.supportEmail === "string" ? body.supportEmail.trim().toLowerCase() : "";
        const adsEnabledGlobally = parseBooleanInput(body.adsEnabledGlobally, true);
        const maxAdsPerPlacement = Number(body.maxAdsPerPlacement);
        const impressionCooldownSeconds = Number(body.impressionCooldownSeconds);
        const sessionHours = Number(body.sessionHours);
        const rememberSessionDays = Number(body.rememberSessionDays);

        if (!portalName) errors.portalName = "Portal name is required";
        if (supportEmail && !validator.isEmail(supportEmail)) {
            errors.supportEmail = "Provide a valid support email address";
        }
        if (!Number.isInteger(maxAdsPerPlacement) || maxAdsPerPlacement < 1 || maxAdsPerPlacement > 10) {
            errors.maxAdsPerPlacement = "Max ads per placement must be between 1 and 10";
        }
        if (!Number.isInteger(impressionCooldownSeconds) || impressionCooldownSeconds < 5 || impressionCooldownSeconds > 3600) {
            errors.impressionCooldownSeconds = "Impression cooldown must be between 5 and 3600 seconds";
        }
        if (!Number.isInteger(sessionHours) || sessionHours < 1 || sessionHours > 168) {
            errors.sessionHours = "Standard session duration must be between 1 and 168 hours";
        }
        if (!Number.isInteger(rememberSessionDays) || rememberSessionDays < 1 || rememberSessionDays > 30) {
            errors.rememberSessionDays = "Extended session duration must be between 1 and 30 days";
        }

        if (Object.keys(errors).length > 0) {
            return res.status(400).json({
                success: false,
                message: Object.values(errors)[0],
                errors,
            });
        }

        const updated = await AdminSettings.findOneAndUpdate(
            { key: "default" },
            {
                $set: {
                    portalName,
                    supportEmail,
                    adsEnabledGlobally,
                    maxAdsPerPlacement,
                    impressionCooldownSeconds,
                    sessionHours,
                    rememberSessionDays,
                    updatedBy: req.admin.id,
                },
            },
            { upsert: true, returnDocument: "after" }
        ).lean();

        await logAdminAction({
            action: "SETTINGS_UPDATED",
            entityType: "settings",
            entityId: updated._id,
            description: "Updated global portal and ad delivery settings",
            metadata: {
                adsEnabledGlobally,
                maxAdsPerPlacement,
                impressionCooldownSeconds,
                sessionHours,
                rememberSessionDays,
            },
            req,
        });

        return res.status(200).json({
            success: true,
            message: "Settings updated successfully",
            data: {
                settings: {
                    portalName: updated.portalName,
                    supportEmail: updated.supportEmail || "",
                    adsEnabledGlobally: Boolean(updated.adsEnabledGlobally),
                    maxAdsPerPlacement: updated.maxAdsPerPlacement,
                    impressionCooldownSeconds: updated.impressionCooldownSeconds,
                    sessionHours: updated.sessionHours,
                    rememberSessionDays: updated.rememberSessionDays,
                    updatedAt: updated.updatedAt,
                },
            },
        });
    } catch (error) {
        console.error("Update Admin Settings Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to update admin settings",
        });
    }
};
