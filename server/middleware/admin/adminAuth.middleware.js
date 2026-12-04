import jwt from "jsonwebtoken";
import {
    ADMIN_COOKIE_NAME,
    createAdminCredentialFingerprint,
    getAdminEnvAuthConfig,
    timingSafeCompare,
} from "../../utils/admin/generateAdminToken.js";

const adminAuthMiddleware = async (req, res, next) => {
    try {
        const config = getAdminEnvAuthConfig();
        if (!config.isValid) {
            return res.status(503).json({
                success: false,
                message: "Admin authentication is not configured on the server",
            });
        }

        const token = req.cookies?.[ADMIN_COOKIE_NAME];
        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Admin authentication required",
            });
        }

        const decoded = jwt.verify(token, config.jwtSecret);
        if (
            !decoded ||
            decoded.sub !== "SUPER_ADMIN" ||
            decoded.role !== "SUPER_ADMIN" ||
            decoded.type !== "admin_session"
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid admin session",
            });
        }

        const expectedFingerprint = createAdminCredentialFingerprint(config);
        if (!decoded.fp || !timingSafeCompare(decoded.fp, expectedFingerprint)) {
            return res.status(401).json({
                success: false,
                message: "Session expired. Please sign in again.",
            });
        }

        req.admin = {
            id: "SUPER_ADMIN",
            name: "Super Admin",
            role: "SUPER_ADMIN",
            status: "active",
            authMode: "environment",
        };
        req.user = {
            id: "SUPER_ADMIN",
            role: "SUPER_ADMIN",
        };

        return next();
    } catch {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired admin authentication",
        });
    }
};

export default adminAuthMiddleware;
