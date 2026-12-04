import mongoose from "mongoose";

export const ADMIN_AUDIT_ACTIONS = [
    "ADMIN_LOGIN",
    "ADMIN_LOGIN_FAILED",
    "ADMIN_LOGOUT",
    "AD_CREATED",
    "AD_UPDATED",
    "AD_STATUS_TOGGLED",
    "AD_DELETED",
    "ADSENSE_UPDATED",
    "SETTINGS_UPDATED",
    "GLOBAL_AD_CONTROL_UPDATED",
    "SHOP_AD_STATUS_UPDATED",
    "BULK_SHOP_AD_STATUS_UPDATED",
];

const adminActivityLogSchema = new mongoose.Schema(
    {
        adminId: {
            type: String,
            default: "SUPER_ADMIN",
            index: true,
        },
        adminEmail: {
            type: String,
            trim: true,
            default: "SUPER_ADMIN",
        },
        action: {
            type: String,
            enum: ADMIN_AUDIT_ACTIONS,
            required: true,
            index: true,
        },
        entityType: {
            type: String,
            enum: ["auth", "advertisement", "adsense", "settings", "profile", "global_control", "shop_ads"],
            required: true,
        },
        entityId: {
            type: String,
            default: null,
        },
        description: {
            type: String,
            required: true,
            trim: true,
        },
        previousState: {
            type: mongoose.Schema.Types.Mixed,
            default: null,
        },
        newState: {
            type: mongoose.Schema.Types.Mixed,
            default: null,
        },
        affectedShopIds: {
            type: [String],
            default: [],
        },
        metadata: {
            type: mongoose.Schema.Types.Mixed,
            default: {},
        },
        ipAddress: {
            type: String,
            default: "",
        },
        userAgent: {
            type: String,
            default: "",
        },
    },
    {
        timestamps: true,
    }
);

adminActivityLogSchema.index({ createdAt: -1 });
adminActivityLogSchema.index({ action: 1, createdAt: -1 });

const AdminActivityLog = mongoose.model("AdminActivityLog", adminActivityLogSchema);

export default AdminActivityLog;
