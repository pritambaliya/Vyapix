import mongoose from "mongoose";

export const AD_TYPES = ["banner", "fullscreen"];

export const AD_PLACEMENTS = [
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

const advertisementSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 160,
        },
        description: {
            type: String,
            trim: true,
            maxlength: 400,
            default: "",
        },
        ctaText: {
            type: String,
            trim: true,
            maxlength: 40,
            default: "Learn More",
        },
        adType: {
            type: String,
            enum: AD_TYPES,
            default: "banner",
            index: true,
        },
        advertiserName: {
            type: String,
            required: true,
            trim: true,
            maxlength: 120,
        },
        advertiserEmail: {
            type: String,
            trim: true,
            lowercase: true,
            default: "",
        },
        advertiserPhone: {
            type: String,
            trim: true,
            default: "",
        },
        redirectUrl: {
            type: String,
            required: true,
            trim: true,
        },
        banner: {
            url: {
                type: String,
                required: true,
            },
            publicId: {
                type: String,
                default: null,
            },
            originalName: {
                type: String,
                default: "",
            },
        },
        placements: {
            type: [
                {
                    type: String,
                    enum: AD_PLACEMENTS,
                },
            ],
            default: ["bottom_sticky"],
            validate: {
                validator: (list) => Array.isArray(list) && list.length > 0,
                message: "At least one placement must be selected",
            },
        },
        shopTargetingMode: {
            type: String,
            enum: ["all", "selected"],
            default: "all",
            index: true,
        },
        targetShopIds: {
            type: [
                {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "Shop",
                },
            ],
            default: [],
        },
        allowDismiss: {
            type: Boolean,
            default: true,
        },
        closeDelaySeconds: {
            type: Number,
            default: 5,
            min: 0,
            max: 30,
        },
        fullscreenCooldownMinutes: {
            type: Number,
            default: 60,
            min: 1,
            max: 1440,
        },
        startDate: {
            type: Date,
            required: true,
        },
        expiryDate: {
            type: Date,
            required: true,
        },
        isActive: {
            type: Boolean,
            default: true,
            index: true,
        },
        impressionsCount: {
            type: Number,
            default: 0,
            min: 0,
        },
        clicksCount: {
            type: Number,
            default: 0,
            min: 0,
        },
        closeCount: {
            type: Number,
            default: 0,
            min: 0,
        },
        redisplayCount: {
            type: Number,
            default: 0,
            min: 0,
        },
        createdBy: {
            type: String,
            trim: true,
            default: "SUPER_ADMIN",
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

advertisementSchema.index({ isActive: 1, startDate: 1, expiryDate: 1, placements: 1 });
advertisementSchema.index({ advertiserName: 1, createdAt: -1 });

const Advertisement = mongoose.model("Advertisement", advertisementSchema);

export default Advertisement;
