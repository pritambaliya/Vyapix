import express from "express";
import {
    getAdminAnalytics,
    getAdminOverview,
} from "../../controllers/admin/adminOverviewAnalytics.controller.js";
import adminAuthMiddleware from "../../middleware/admin/adminAuth.middleware.js";
import requireSuperAdmin from "../../middleware/admin/requireSuperAdmin.middleware.js";

const router = express.Router();

router.use(adminAuthMiddleware, requireSuperAdmin);

router.get("/overview", getAdminOverview);
router.get("/analytics", getAdminAnalytics);

export default router;
