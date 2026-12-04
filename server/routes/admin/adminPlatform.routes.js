import express from "express";
import { listAdvertisers } from "../../controllers/admin/adminAds.controller.js";
import {
    getAdminActivityLogs,
    getAdminSettings,
    updateAdminSettings,
} from "../../controllers/admin/adminActivitySettings.controller.js";
import {
    bulkUpdateShopAdStatus,
    getAdminShopAdDetails,
    getGlobalAdControl,
    listAdminShops,
    updateGlobalAdControl,
    updateShopAdStatus,
} from "../../controllers/admin/adminControl.controller.js";
import adminAuthMiddleware from "../../middleware/admin/adminAuth.middleware.js";
import requireSuperAdmin from "../../middleware/admin/requireSuperAdmin.middleware.js";

const router = express.Router();

router.use(adminAuthMiddleware, requireSuperAdmin);

router.get("/advertisers", listAdvertisers);
router.get("/activity-logs", getAdminActivityLogs);
router.get("/settings", getAdminSettings);
router.put("/settings", updateAdminSettings);

router.get("/ad-control", getGlobalAdControl);
router.put("/ad-control", updateGlobalAdControl);

router.get("/shops", listAdminShops);
router.patch("/shops/bulk/ads", bulkUpdateShopAdStatus);
router.get("/shops/:shopId", getAdminShopAdDetails);
router.patch("/shops/:shopId/ads", updateShopAdStatus);

export default router;
