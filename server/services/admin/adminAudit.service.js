import AdminActivityLog from "../../models/admin/adminActivityLog.model.js";
import { getClientIp } from "../../middleware/rateLimit.middleware.js";

const SENSITIVE_KEY_PATTERN = /password|token|secret|hash|cookie|authorization/i;

const sanitizeStructuredValue = (input) => {
    if (input === null || input === undefined) return null;
    if (typeof input !== "object") return input;
    if (Array.isArray(input)) {
        return input.slice(0, 100).map((item) => sanitizeStructuredValue(item));
    }
    const out = {};
    for (const [k, v] of Object.entries(input)) {
        if (SENSITIVE_KEY_PATTERN.test(k)) continue;
        out[k] = sanitizeStructuredValue(v);
    }
    return out;
};

const sanitizeMetadata = (input) => {
    if (!input || typeof input !== "object" || Array.isArray(input)) {
        return {};
    }
    return sanitizeStructuredValue(input) || {};
};

export const logAdminAction = async ({
    adminId = "SUPER_ADMIN",
    adminEmail = "SUPER_ADMIN",
    action,
    entityType,
    entityId = null,
    description,
    previousState = null,
    newState = null,
    affectedShopIds = [],
    metadata = {},
    req = null,
}) => {
    try {
        await AdminActivityLog.create({
            adminId: String(adminId || req?.admin?.id || "SUPER_ADMIN"),
            adminEmail: String(adminEmail || "SUPER_ADMIN"),
            action,
            entityType,
            entityId: entityId ? String(entityId) : null,
            description: String(description || action),
            previousState: sanitizeStructuredValue(previousState),
            newState: sanitizeStructuredValue(newState),
            affectedShopIds: Array.isArray(affectedShopIds)
                ? affectedShopIds.map((id) => String(id)).slice(0, 500)
                : [],
            metadata: sanitizeMetadata(metadata),
            ipAddress: req ? getClientIp(req) : "",
            userAgent: req ? String(req.get?.("user-agent") || "").slice(0, 260) : "",
        });
    } catch (error) {
        console.error("Admin Audit Log Error:", error?.message || "Failed to record audit log");
    }
};
