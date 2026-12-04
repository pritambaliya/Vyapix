import mongoose from "mongoose";

const adminSettingsSchema = new mongoose.Schema(
    {
        key: {
            type: String,
            unique: true,
            default: "default",
        },
        portalName: {
            type: String,
            trim: true,
            default: "Vyapix Admin",
            maxlength: 80,
        },
        supportEmail: {
            type: String,
            trim: true,
            lowercase: true,
            default: "",
        },
        adsEnabledGlobally: {
            type: Boolean,
            default: true,
        },
        customAdsEnabled: {
            type: Boolean,
            default: true,
        },
        publicWebsiteAdsEnabled: {
            type: Boolean,
            default: true,
        },
        stickyAllowDismiss: {
            type: Boolean,
            default: true,
        },
        activePlacements: {
            type: [String],
            default: [
                "bottom_sticky",
                "top_banner",
                "in_content",
                "sidebar_banner",
                "home_top",
                "home_mid",
                "features_banner",
                "pricing_banner",
                "public_footer",
            ],
        },
        eligiblePageGroups: {
            publicPages: {
                type: Boolean,
                default: true,
            },
            dashboardPages: {
                type: Boolean,
                default: false,
            },
            cataloguePages: {
                type: Boolean,
                default: false,
            },
            invoiceHistoryPages: {
                type: Boolean,
                default: false,
            },
        },
        maxAdsPerPlacement: {
            type: Number,
            default: 2,
            min: 1,
            max: 10,
        },
        impressionCooldownSeconds: {
            type: Number,
            default: 30,
            min: 5,
            max: 3600,
        },
        sessionHours: {
            type: Number,
            default: 12,
            min: 1,
            max: 168,
        },
        rememberSessionDays: {
            type: Number,
            default: 7,
            min: 1,
            max: 30,
        },
        updatedBy: {
            type: String,
            trim: true,
            default: "",
        },
    },
    {
        timestamps: true,
    }
);

const AdminSettings = mongoose.model("AdminSettings", adminSettingsSchema);

export default AdminSettings;
