import mongoose from "mongoose";

const aiImageUsageSchema = new mongoose.Schema(
    {
        shopId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Shop",
            required: true,
            index: true,
        },

        ownerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Owner",
            required: true,
            index: true,
        },

        usageDate: {
            type: String,
            required: true,
            index: true,
        },

        generatedImageCount: {
            type: Number,
            default: 0,
            min: 0,
        },

        successfulGenerations: {
            type: Number,
            default: 0,
            min: 0,
        },

        failedGenerations: {
            type: Number,
            default: 0,
            min: 0,
        },

        reservedCount: {
            type: Number,
            default: 0,
            min: 0,
        },

        reservedUpdatedAt: {
            type: Date,
            default: null,
        },

        requestCount: {
            type: Number,
            default: 0,
            min: 0,
        },

        lastGeneratedAt: {
            type: Date,
            default: null,
        },

        lastErrorMessage: {
            type: String,
            default: null,
            trim: true,
            maxlength: 240,
        },
    },
    {
        timestamps: true,
    }
);

aiImageUsageSchema.index({ shopId: 1, usageDate: 1 }, { unique: true });
aiImageUsageSchema.index({ usageDate: 1, generatedImageCount: -1 });

const AiImageUsage = mongoose.model("AiImageUsage", aiImageUsageSchema);

export default AiImageUsage;
