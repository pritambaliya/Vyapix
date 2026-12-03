import mongoose from "mongoose";

const passwordResetSchema = new mongoose.Schema(
    {
        ownerId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Owner",
            required: true,
            index: true,
        },

        email: {
            type: String,
            required: true,
            lowercase: true,
            trim: true,
            index: true,
        },

        otpSalt: {
            type: String,
            required: true,
        },

        otpHash: {
            type: String,
            required: true,
        },

        otpExpiresAt: {
            type: Date,
            required: true,
        },

        otpUsedAt: {
            type: Date,
            default: null,
        },

        attempts: {
            type: Number,
            default: 0,
        },

        maxAttempts: {
            type: Number,
            default: 5,
        },

        resetTokenHash: {
            type: String,
            default: null,
            index: true,
        },

        resetTokenExpiresAt: {
            type: Date,
            default: null,
        },

        resetTokenUsedAt: {
            type: Date,
            default: null,
        },

        invalidatedAt: {
            type: Date,
            default: null,
        },

        expiresAt: {
            type: Date,
            required: true,
        },
    },
    {
        timestamps: true,
    }
);

passwordResetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
passwordResetSchema.index({ email: 1, createdAt: -1 });

const PasswordReset = mongoose.model("PasswordReset", passwordResetSchema);

export default PasswordReset;
