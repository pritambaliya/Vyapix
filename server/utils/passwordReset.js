import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import validator from "validator";
import Owner from "../models/owner.model.js";
import PasswordReset from "../models/passwordReset.model.js";
import {
    buildPasswordResetOtpEmail,
    getEmailConfiguration,
    sendTransactionalEmail,
} from "./emailService.js";

export const OTP_EXPIRY_MS = 5 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const RESET_TOKEN_EXPIRY_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

const RECORD_TTL_GRACE_MS = 20 * 60 * 1000;
const SCRYPT_KEY_LENGTH = 32;
const SCRYPT_OPTIONS = { N: 4096, r: 8, p: 1 };
const MAX_COOLDOWN_ENTRIES = 10000;

const OTP_SENT_MESSAGE =
    "A 6-digit verification code has been sent to your email.";

const hashOtp = (otp, salt) =>
    crypto.scryptSync(otp, salt, SCRYPT_KEY_LENGTH, SCRYPT_OPTIONS);

const hashTokenDigest = (token) =>
    crypto.createHash("sha256").update(token).digest("hex");

const normalizeEmail = (email) =>
    typeof email === "string" ? email.trim().toLowerCase() : "";

export const validateResetPasswordStrength = (password) => {
    if (typeof password !== "string" || password.length < 8) {
        return "Password must be at least 8 characters long.";
    }
    if (!/[A-Z]/.test(password)) {
        return "Password must include at least one uppercase letter.";
    }
    if (!/[a-z]/.test(password)) {
        return "Password must include at least one lowercase letter.";
    }
    if (!/[0-9]/.test(password)) {
        return "Password must include at least one number.";
    }
    if (!/[^A-Za-z0-9]/.test(password)) {
        return "Password must include at least one special character.";
    }
    return "";
};

export const createPasswordResetService = ({
    OwnerModel = Owner,
    ResetModel = PasswordReset,
    sendEmailFn = sendTransactionalEmail,
    getEmailConfigFn = getEmailConfiguration,
    nowFn = () => Date.now(),
    generateOtpFn = () =>
        String(crypto.randomInt(0, 1_000_000)).padStart(6, "0"),
    otpExpiryMs = OTP_EXPIRY_MS,
    resendCooldownMs = OTP_RESEND_COOLDOWN_MS,
    resetTokenExpiryMs = RESET_TOKEN_EXPIRY_MS,
    maxAttempts = OTP_MAX_ATTEMPTS,
} = {}) => {
    const emailCooldowns = new Map();

    const purgeExpiredCooldowns = (now) => {
        for (const [key, expiresAt] of emailCooldowns.entries()) {
            if (expiresAt <= now) {
                emailCooldowns.delete(key);
            }
        }
    };

    const requestOtp = async ({ email } = {}) => {
        const cleanEmail = normalizeEmail(email);

        if (!cleanEmail) {
            return {
                ok: false,
                status: 400,
                code: "EMAIL_REQUIRED",
                message: "Email address is required.",
            };
        }

        if (!validator.isEmail(cleanEmail)) {
            return {
                ok: false,
                status: 400,
                code: "INVALID_EMAIL",
                message: "Please provide a valid email address.",
            };
        }

        const owner = await OwnerModel.findOne({ email: cleanEmail });

        if (!owner) {
            return {
                ok: false,
                status: 404,
                code: "EMAIL_NOT_REGISTERED",
                message:
                    "This email is not registered. Please check your email or create an account.",
            };
        }

        const emailConfig = getEmailConfigFn();
        if (!emailConfig.configured) {
            return {
                ok: false,
                status: 503,
                code: "EMAIL_NOT_CONFIGURED",
                message:
                    "Password reset email service is not configured yet. Please contact the administrator.",
            };
        }

        const nowMs = nowFn();
        const now = new Date(nowMs);
        purgeExpiredCooldowns(nowMs);

        const emailKey = hashTokenDigest(cleanEmail);
        const cooldownUntil = emailCooldowns.get(emailKey);
        if (cooldownUntil && cooldownUntil > nowMs) {
            const retryAfterSeconds = Math.max(
                1,
                Math.ceil((cooldownUntil - nowMs) / 1000)
            );
            return {
                ok: false,
                status: 429,
                code: "OTP_COOLDOWN",
                retryAfterSeconds,
                message: `Please wait ${retryAfterSeconds} seconds before requesting another verification code.`,
            };
        }

        if (emailCooldowns.size >= MAX_COOLDOWN_ENTRIES) {
            const oldestKey = emailCooldowns.keys().next().value;
            if (oldestKey) {
                emailCooldowns.delete(oldestKey);
            }
        }
        emailCooldowns.set(emailKey, nowMs + resendCooldownMs);

        const otp = generateOtpFn();
        const otpSalt = crypto.randomBytes(16).toString("hex");
        const otpHash = hashOtp(otp, otpSalt).toString("hex");

        await ResetModel.updateMany(
            {
                ownerId: owner._id,
                invalidatedAt: null,
            },
            {
                $set: {
                    invalidatedAt: now,
                },
            }
        );

        const resetRecord = await ResetModel.create({
            ownerId: owner._id,
            email: cleanEmail,
            otpSalt,
            otpHash,
            otpExpiresAt: new Date(nowMs + otpExpiryMs),
            maxAttempts,
            expiresAt: new Date(nowMs + RECORD_TTL_GRACE_MS),
        });

        const emailContent = buildPasswordResetOtpEmail({
            recipientName: owner.name,
            otp,
            expiresMinutes: Math.max(1, Math.round(otpExpiryMs / 60000)),
        });

        const delivery = await sendEmailFn({
            to: owner.email,
            ...emailContent,
        });

        if (!delivery.ok) {
            emailCooldowns.delete(emailKey);
            await ResetModel.updateMany(
                {
                    _id: resetRecord._id,
                    invalidatedAt: null,
                },
                {
                    $set: {
                        invalidatedAt: new Date(),
                    },
                }
            );
            return delivery;
        }

        return {
            ok: true,
            status: 200,
            message: OTP_SENT_MESSAGE,
            data: {
                cooldownSeconds: Math.floor(resendCooldownMs / 1000),
                expiresInSeconds: Math.floor(otpExpiryMs / 1000),
            },
        };
    };

    const verifyOtp = async ({ email, otp } = {}) => {
        const cleanEmail = normalizeEmail(email);
        const cleanOtp = typeof otp === "string" ? otp.trim() : "";

        if (!cleanEmail || !validator.isEmail(cleanEmail)) {
            return {
                ok: false,
                status: 400,
                code: "INVALID_EMAIL",
                message: "Please provide a valid email address.",
            };
        }

        if (!/^\d{6}$/.test(cleanOtp)) {
            return {
                ok: false,
                status: 400,
                code: "OTP_FORMAT_INVALID",
                message: "Please enter the 6-digit verification code.",
            };
        }

        const nowMs = nowFn();
        const now = new Date(nowMs);

        const record = await ResetModel.findOne({ email: cleanEmail }).sort({
            createdAt: -1,
        });

        if (!record) {
            return {
                ok: false,
                status: 400,
                code: "OTP_INVALID",
                message:
                    "Invalid or expired verification code. Please request a new one.",
            };
        }

        if (record.otpUsedAt) {
            return {
                ok: false,
                status: 400,
                code: "OTP_USED",
                message:
                    "This verification code has already been used. Please request a new one.",
            };
        }

        if (record.invalidatedAt || record.attempts >= record.maxAttempts) {
            return {
                ok: false,
                status: 400,
                code: "OTP_LOCKED",
                message:
                    "This verification code is no longer valid. Please request a new one.",
            };
        }

        if (new Date(record.otpExpiresAt).getTime() <= nowMs) {
            await ResetModel.updateMany(
                { _id: record._id, invalidatedAt: null },
                { $set: { invalidatedAt: now } }
            );
            return {
                ok: false,
                status: 400,
                code: "OTP_EXPIRED",
                message:
                    "Verification code has expired. Please request a new one.",
            };
        }

        const candidateBuf = hashOtp(cleanOtp, record.otpSalt);
        const storedBuf = Buffer.from(record.otpHash, "hex");
        const matches =
            candidateBuf.length === storedBuf.length &&
            crypto.timingSafeEqual(candidateBuf, storedBuf);

        if (!matches) {
            const incremented = await ResetModel.findOneAndUpdate(
                {
                    _id: record._id,
                    otpUsedAt: null,
                    invalidatedAt: null,
                    attempts: { $lt: record.maxAttempts },
                },
                {
                    $inc: { attempts: 1 },
                },
                { new: true }
            );

            if (incremented && incremented.attempts >= incremented.maxAttempts) {
                await ResetModel.updateMany(
                    { _id: record._id, invalidatedAt: null },
                    { $set: { invalidatedAt: now } }
                );
                return {
                    ok: false,
                    status: 400,
                    code: "OTP_LOCKED",
                    message:
                        "Too many incorrect attempts. Please request a new verification code.",
                };
            }

            return {
                ok: false,
                status: 400,
                code: "OTP_INCORRECT",
                message:
                    "Invalid or expired verification code. Please check your email and try again.",
            };
        }

        const rawResetToken = crypto.randomBytes(32).toString("base64url");
        const resetTokenHash = hashTokenDigest(rawResetToken);
        const resetTokenExpiresAt = new Date(nowMs + resetTokenExpiryMs);

        const consumedOtp = await ResetModel.findOneAndUpdate(
            {
                _id: record._id,
                otpUsedAt: null,
                invalidatedAt: null,
                otpExpiresAt: { $gt: now },
                attempts: { $lt: record.maxAttempts },
            },
            {
                $set: {
                    otpUsedAt: now,
                    resetTokenHash,
                    resetTokenExpiresAt,
                    expiresAt: new Date(
                        Math.max(
                            new Date(record.expiresAt).getTime(),
                            nowMs + RECORD_TTL_GRACE_MS
                        )
                    ),
                },
            },
            { new: true }
        );

        if (!consumedOtp) {
            return {
                ok: false,
                status: 400,
                code: "OTP_USED",
                message:
                    "This verification code has already been used. Please request a new one.",
            };
        }

        return {
            ok: true,
            status: 200,
            message: "Verification code confirmed.",
            data: {
                resetToken: rawResetToken,
                expiresInSeconds: Math.floor(resetTokenExpiryMs / 1000),
            },
        };
    };

    const resetPassword = async ({
        resetToken,
        newPassword,
        confirmPassword,
    } = {}) => {
        const cleanToken =
            typeof resetToken === "string" ? resetToken.trim() : "";

        if (!cleanToken) {
            return {
                ok: false,
                status: 400,
                code: "RESET_TOKEN_REQUIRED",
                message:
                    "Password reset verification is required. Please verify your OTP first.",
            };
        }

        const strengthError = validateResetPasswordStrength(newPassword);
        if (strengthError) {
            return {
                ok: false,
                status: 400,
                code: "WEAK_PASSWORD",
                message: strengthError,
            };
        }

        if (
            confirmPassword !== undefined &&
            newPassword !== confirmPassword
        ) {
            return {
                ok: false,
                status: 400,
                code: "PASSWORD_MISMATCH",
                message: "Passwords do not match.",
            };
        }

        const nowMs = nowFn();
        const now = new Date(nowMs);
        const tokenHash = hashTokenDigest(cleanToken);

        const consumedReset = await ResetModel.findOneAndUpdate(
            {
                resetTokenHash: tokenHash,
                otpUsedAt: { $ne: null },
                resetTokenUsedAt: null,
                invalidatedAt: null,
                resetTokenExpiresAt: { $gt: now },
            },
            {
                $set: {
                    resetTokenUsedAt: now,
                    invalidatedAt: now,
                },
            },
            { new: true }
        );

        if (!consumedReset) {
            return {
                ok: false,
                status: 400,
                code: "RESET_TOKEN_INVALID",
                message:
                    "Password reset session has expired or already been used. Please start again.",
            };
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        const updatedOwner = await OwnerModel.findByIdAndUpdate(
            consumedReset.ownerId,
            {
                $set: { password: hashedPassword },
                $inc: { tokenVersion: 1 },
            },
            { new: true }
        );

        if (!updatedOwner) {
            return {
                ok: false,
                status: 400,
                code: "OWNER_NOT_FOUND",
                message: "Unable to complete password reset. Please try again.",
            };
        }

        await ResetModel.updateMany(
            {
                ownerId: consumedReset.ownerId,
                invalidatedAt: null,
            },
            {
                $set: {
                    invalidatedAt: now,
                    resetTokenUsedAt: now,
                },
            }
        );

        return {
            ok: true,
            status: 200,
            message:
                "Password reset successfully. Please sign in with your new password.",
        };
    };

    return {
        requestOtp,
        verifyOtp,
        resetPassword,
    };
};

const defaultPasswordResetService = createPasswordResetService();

export default defaultPasswordResetService;
