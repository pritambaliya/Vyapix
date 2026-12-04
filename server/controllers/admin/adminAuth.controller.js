import validator from "validator";
import AdminSettings from "../../models/admin/adminSettings.model.js";
import {
    ADMIN_COOKIE_NAME,
    generateAdminToken,
    getAdminCookieOptions,
    getAdminEnvAuthConfig,
    timingSafeCompare,
} from "../../utils/admin/generateAdminToken.js";
import { logAdminAction } from "../../services/admin/adminAudit.service.js";

export const loginAdmin = async (req, res) => {
    try {
        const config = getAdminEnvAuthConfig();
        if (!config.isValid) {
            console.error("[AdminAuth] Environment configuration invalid:", {
                emailConfigured: config.emailConfigured,
                passwordConfigured: config.passwordConfigured,
                secretConfigured: config.secretConfigured,
            });
            return res.status(503).json({
                success: false,
                message: "Admin authentication is not configured properly on the server",
            });
        }

        const rawEmail = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
        const password = typeof req.body?.password === "string" ? req.body.password : "";
        const rememberMe = Boolean(req.body?.rememberMe);
        const emailNormalized = Boolean(rawEmail) && validator.isEmail(rawEmail);

        if (!rawEmail || !password) {
            console.info("[AdminAuth] Login diagnostics:", {
                configValid: true,
                emailNormalized,
                emailMatch: false,
                passwordMatch: false,
            });
            return res.status(400).json({
                success: false,
                message: "Email and password are required",
            });
        }

        if (!emailNormalized) {
            console.info("[AdminAuth] Login diagnostics:", {
                configValid: true,
                emailNormalized: false,
                emailMatch: false,
                passwordMatch: false,
            });
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email address",
            });
        }

        const emailMatch = timingSafeCompare(rawEmail, config.adminEmail);
        const passwordMatch = timingSafeCompare(password, config.adminPassword);

        console.info("[AdminAuth] Login diagnostics:", {
            configValid: true,
            emailNormalized: true,
            emailMatch,
            passwordMatch,
        });

        if (!emailMatch || !passwordMatch) {
            await logAdminAction({
                adminId: "SUPER_ADMIN",
                adminEmail: "SUPER_ADMIN",
                action: "ADMIN_LOGIN_FAILED",
                entityType: "auth",
                description: "Failed Super Admin login attempt",
                req,
            });
            return res.status(401).json({
                success: false,
                message: "Invalid email or password",
            });
        }

        let sessionHours = 12;
        let rememberDays = 7;
        try {
            const settings = await AdminSettings.findOne({ key: "default" }).lean();
            if (settings) {
                sessionHours = Math.min(168, Math.max(1, Number(settings.sessionHours) || 12));
                rememberDays = Math.min(30, Math.max(1, Number(settings.rememberSessionDays) || 7));
            }
        } catch {
        }

        const expiresIn = rememberMe ? `${rememberDays}d` : `${sessionHours}h`;
        const maxAgeMs = rememberMe
            ? rememberDays * 24 * 60 * 60 * 1000
            : sessionHours * 60 * 60 * 1000;

        const token = generateAdminToken({ expiresIn });
        res.cookie(ADMIN_COOKIE_NAME, token, getAdminCookieOptions({ maxAgeMs }));

        await logAdminAction({
            adminId: "SUPER_ADMIN",
            adminEmail: "SUPER_ADMIN",
            action: "ADMIN_LOGIN",
            entityType: "auth",
            entityId: "SUPER_ADMIN",
            description: "Super Admin signed in via environment authentication",
            metadata: { rememberMe },
            req,
        });

        return res.status(200).json({
            success: true,
            message: "Admin login successful",
        });
    } catch (error) {
        console.error("Admin Login Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Unable to process login request",
        });
    }
};

export const logoutAdmin = async (req, res) => {
    try {
        res.clearCookie(ADMIN_COOKIE_NAME, getAdminCookieOptions());

        if (req.cookies?.[ADMIN_COOKIE_NAME]) {
            await logAdminAction({
                adminId: "SUPER_ADMIN",
                adminEmail: "SUPER_ADMIN",
                action: "ADMIN_LOGOUT",
                entityType: "auth",
                entityId: "SUPER_ADMIN",
                description: "Super Admin logged out",
                req,
            });
        }

        return res.status(200).json({
            success: true,
            message: "Admin logged out successfully",
        });
    } catch (error) {
        console.error("Admin Logout Error:", error?.message || error);
        return res.status(500).json({
            success: false,
            message: "Server error while logging out",
        });
    }
};

export const getAdminProfile = async (req, res) => {
    return res.status(200).json({
        success: true,
        data: {
            admin: {
                id: req.admin.id,
                name: req.admin.name,
                role: req.admin.role,
                status: req.admin.status,
                authMode: req.admin.authMode,
            },
        },
    });
};
