import express from "express";
import {
    createAdvertisement,
    deleteAdvertisement,
    getAdvertisementById,
    listAdvertisements,
    listAdvertisers,
    toggleAdvertisementStatus,
    updateAdvertisement,
} from "../../controllers/admin/adminAds.controller.js";
import adminAuthMiddleware from "../../middleware/admin/adminAuth.middleware.js";
import requireSuperAdmin from "../../middleware/admin/requireSuperAdmin.middleware.js";
import { handleAdBannerUpload } from "../../middleware/admin/adminUpload.middleware.js";

const router = express.Router();

router.use(adminAuthMiddleware, requireSuperAdmin);

router.get("/", listAdvertisements);
router.get("/advertisers/summary", listAdvertisers);
router.get("/:id", getAdvertisementById);
router.post("/", handleAdBannerUpload, createAdvertisement);
router.put("/:id", handleAdBannerUpload, updateAdvertisement);
router.patch("/:id/status", toggleAdvertisementStatus);
router.delete("/:id", deleteAdvertisement);

export default router;
