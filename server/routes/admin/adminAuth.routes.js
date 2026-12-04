import express from "express";
import {
    getAdminProfile,
    loginAdmin,
    logoutAdmin,
} from "../../controllers/admin/adminAuth.controller.js";
import adminAuthMiddleware from "../../middleware/admin/adminAuth.middleware.js";
import requireSuperAdmin from "../../middleware/admin/requireSuperAdmin.middleware.js";
import { adminLoginRateLimiter } from "../../middleware/admin/adminRateLimit.middleware.js";

const router = express.Router();

router.post("/login", adminLoginRateLimiter, loginAdmin);
router.post("/logout", logoutAdmin);

router.use(adminAuthMiddleware, requireSuperAdmin);

router.get("/me", getAdminProfile);

export default router;
