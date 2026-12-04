import mongoose from "mongoose";

const adSenseConfigSchema = new mongoose.Schema(
    {
        key: {
            type: String,
            unique: true,
            default: "default",
        },
        enabled: {
            type: Boolean,
            default: false,
        },
        publisherId: {
            type: String,
            trim: true,
            default: "",
        },
        autoAdsEnabled: {
            type: Boolean,
            default: false,
        },
        slots: {
            homeTop: {
                type: String,
                trim: true,
                default: "",
            },
            homeMid: {
                type: String,
                trim: true,
                default: "",
            },
            featuresInline: {
                type: String,
                trim: true,
                default: "",
            },
            pricingInline: {
                type: String,
                trim: true,
                default: "",
            },
            publicFooter: {
                type: String,
                trim: true,
                default: "",
            },
        },
        complianceAcknowledged: {
            type: Boolean,
            default: false,
        },
        notes: {
            type: String,
            trim: true,
            maxlength: 500,
            default: "",
        },
        lastValidatedAt: {
            type: Date,
            default: null,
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

const AdSenseConfig = mongoose.model("AdSenseConfig", adSenseConfigSchema);

export default AdSenseConfig;
