import mongoose from "mongoose";

const aiGlobalUsageSchema = new mongoose.Schema(
    {
        // UTC date string (YYYY-MM-DD) aligned with Cloudflare 00:00 UTC reset schedule
        usageDate: {
            type: String,
            required: true,
            unique: true,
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

        lastUpstreamQuotaHitAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

const AiGlobalUsage = mongoose.model("AiGlobalUsage", aiGlobalUsageSchema);

export default AiGlobalUsage;
