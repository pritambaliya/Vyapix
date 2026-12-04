import AdSenseConfig from "../../models/admin/adSenseConfig.model.js";
import { logAdminAction } from "../../services/admin/adminAudit.service.js";
import {
    parseBooleanInput,
    sanitizePlainText,
    validateAdSlotId,
    validatePublisherId,
} from "../../validation/admin/adminValidation.js";

const SLOT_KEYS = ["homeTop", "homeMid", "featuresInline", "pricingInline", "publicFooter"];

const sanitizeAdSenseResponse = (doc) => ({
    enabled: Boolean(doc?.enabled),
    publisherId: doc?.publisherId || "",
    autoAdsEnabled: Boolean(doc?.autoAdsEnabled),
    slots: {
        homeTop: doc?.slots?.homeTop || "",
        homeMid: doc?.slots?.homeMid || "",
        featuresInline: doc?.slots?.featuresInline || "",
        pricingInline: doc?.slots?.pricingInline || "",
        publicFooter: doc?.slots?.publicFooter || "",
    },
    complianceAcknowledged: Boolean(doc?.complianceAcknowledged),
    notes: doc?.notes || "",
    lastValidatedAt: doc?.lastValidatedAt || null,
    updatedAt: doc?.updatedAt || null,
});

export const getAdSenseConfig = async (req, res) => {
    try {
        const doc = await AdSenseConfig.findOneAndUpdate(
            { key: "default" },
            { $setOnInsert: { key: "default" } },
            { upsert: true, returnDocument: "after" }
        ).lean();

        return res.status(200).json({
            success: true,
            data: {
                adsense: sanitizeAdSenseResponse(doc),
            },
        });
    } catch (error) {
        console.error("Get AdSense Config Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to load Google AdSense settings",
        });
    }
};

export const updateAdSenseConfig = async (req, res) => {
    try {
        const body = req.body || {};
        const enabled = parseBooleanInput(body.enabled, false);
        const autoAdsEnabled = parseBooleanInput(body.autoAdsEnabled, false);
        const complianceAcknowledged = parseBooleanInput(body.complianceAcknowledged, false);
        const notes = sanitizePlainText(body.notes || "", 500);

        const errors = {};
        const validatedPubId = validatePublisherId(body.publisherId || "");
        if (validatedPubId === null) {
            errors.publisherId = "Publisher ID must match format ca-pub-XXXXXXXXXXXXXXXX (16 digits)";
        }

        if (enabled && !validatedPubId) {
            errors.publisherId = "Valid Publisher ID is required when AdSense is enabled";
        }

        if (enabled && !complianceAcknowledged) {
            errors.complianceAcknowledged = "Confirm AdSense policy compliance before enabling";
        }

        const nextSlots = {};
        const rawSlots = body.slots && typeof body.slots === "object" ? body.slots : {};
        for (const key of SLOT_KEYS) {
            const checkedSlot = validateAdSlotId(rawSlots[key] || "");
            if (checkedSlot === null) {
                errors[`slots.${key}`] = "Ad Slot ID must be 8–14 numeric digits";
            } else {
                nextSlots[key] = checkedSlot;
            }
        }

        if (Object.keys(errors).length > 0) {
            return res.status(400).json({
                success: false,
                message: Object.values(errors)[0],
                errors,
            });
        }

        const prevConfig = await AdSenseConfig.findOne({ key: "default" }).lean();

        const updated = await AdSenseConfig.findOneAndUpdate(
            { key: "default" },
            {
                $set: {
                    enabled,
                    publisherId: validatedPubId || "",
                    autoAdsEnabled,
                    slots: nextSlots,
                    complianceAcknowledged,
                    notes,
                    lastValidatedAt: new Date(),
                    updatedBy: req.admin.id,
                },
            },
            { upsert: true, returnDocument: "after" }
        ).lean();

        await logAdminAction({
            action: "ADSENSE_UPDATED",
            entityType: "adsense",
            entityId: updated._id,
            description: `${enabled ? "Enabled" : "Updated"} Google AdSense configuration`,
            previousState: { enabled: Boolean(prevConfig?.enabled), autoAdsEnabled: Boolean(prevConfig?.autoAdsEnabled) },
            newState: { enabled, autoAdsEnabled },
            metadata: {
                enabled,
                hasPublisherId: Boolean(validatedPubId),
                autoAdsEnabled,
                configuredSlots: Object.values(nextSlots).filter(Boolean).length,
            },
            req,
        });

        return res.status(200).json({
            success: true,
            message: "Google AdSense configuration saved",
            data: {
                adsense: sanitizeAdSenseResponse(updated),
            },
        });
    } catch (error) {
        console.error("Update AdSense Config Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to save Google AdSense settings",
        });
    }
};
