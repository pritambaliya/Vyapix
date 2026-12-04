import express from "express";
import {
    getPublicAds,
    trackPublicAdClick,
    trackPublicAdClose,
    trackPublicAdImpression,
    trackPublicAdRedisplay,
} from "../controllers/admin/publicAds.controller.js";
import { publicAdTrackRateLimiter } from "../middleware/admin/adminRateLimit.middleware.js";
import optionalShopContextMiddleware from "../middleware/admin/optionalShopContext.middleware.js";

const router = express.Router();

router.use(optionalShopContextMiddleware);

router.get("/", getPublicAds);
router.post("/:id/impression", publicAdTrackRateLimiter, trackPublicAdImpression);
router.post("/:id/click", publicAdTrackRateLimiter, trackPublicAdClick);
router.post("/:id/close", publicAdTrackRateLimiter, trackPublicAdClose);
router.post("/:id/redisplay", publicAdTrackRateLimiter, trackPublicAdRedisplay);

export default router;
