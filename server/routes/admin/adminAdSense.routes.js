import express from "express";
import {
    getAdSenseConfig,
    updateAdSenseConfig,
} from "../../controllers/admin/adminAdSense.controller.js";
import adminAuthMiddleware from "../../middleware/admin/adminAuth.middleware.js";
import requireSuperAdmin from "../../middleware/admin/requireSuperAdmin.middleware.js";

const router = express.Router();

router.use(adminAuthMiddleware, requireSuperAdmin);

router.get("/", getAdSenseConfig);
router.put("/", updateAdSenseConfig);

export default router;
