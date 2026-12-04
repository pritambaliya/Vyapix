import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import validator from "validator";

export const ADMIN_COOKIE_NAME = "adminToken";

export const timingSafeCompare = (leftValue, rightValue) => {
    const leftDigest = crypto
        .createHash("sha256")
        .update(Buffer.from(String(leftValue ?? ""), "utf8"))
        .digest();
    const rightDigest = crypto
        .createHash("sha256")
        .update(Buffer.from(String(rightValue ?? ""), "utf8"))
        .digest();
    return crypto.timingSafeEqual(leftDigest, rightDigest);
};

export const getAdminEnvAuthConfig = () => {
    const adminEmail =
        typeof process.env.ADMIN_EMAIL === "string"
            ? process.env.ADMIN_EMAIL.trim().toLowerCase()
            : "";
    const adminPassword =
        typeof process.env.ADMIN_PASSWORD === "string"
            ? process.env.ADMIN_PASSWORD
            : "";
    const jwtSecret =
        typeof process.env.ADMIN_JWT_SECRET === "string"
            ? process.env.ADMIN_JWT_SECRET.trim()
            : "";

    const emailConfigured = Boolean(adminEmail) && validator.isEmail(adminEmail);
    const passwordConfigured = adminPassword.length > 0;
    const secretConfigured = jwtSecret.length >= 24;

    return {
        isValid: emailConfigured && passwordConfigured && secretConfigured,
        emailConfigured,
        passwordConfigured,
        secretConfigured,
        adminEmail,
        adminPassword,
        jwtSecret,
    };
};

export const createAdminCredentialFingerprint = (config) => {
    return crypto
        .createHmac("sha256", config.jwtSecret)
        .update(`${config.adminEmail}\0${config.adminPassword}`)
        .digest("hex");
};

export const getAdminCookieOptions = ({ maxAgeMs } = {}) => {
    const isProduction = process.env.NODE_ENV === "production";
    const cookieDomain = String(process.env.ADMIN_COOKIE_DOMAIN || "").trim();

    const options = {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? "none" : "lax",
        path: "/",
    };

    if (isProduction && cookieDomain) {
        options.domain = cookieDomain;
    }

    if (Number.isFinite(maxAgeMs) && maxAgeMs > 0) {
        options.maxAge = maxAgeMs;
    }

    return options;
};

export const generateAdminToken = ({ expiresIn = "12h" } = {}) => {
    const config = getAdminEnvAuthConfig();
    if (!config.isValid) {
        throw new Error("Admin authentication environment configuration is incomplete");
    }

    return jwt.sign(
        {
            sub: "SUPER_ADMIN",
            role: "SUPER_ADMIN",
            type: "admin_session",
            fp: createAdminCredentialFingerprint(config),
        },
        config.jwtSecret,
        { expiresIn }
    );
};
