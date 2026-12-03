import express from "express";
import authMiddleware from "../middleware/auth.middleware.js";
import flexAuthMiddleware from "../middleware/flexAuth.middleware.js";
import {
    chatWithAssistant,
    generatePackagingImages,
    getAdminAiUsageOverview,
    getPackagingUsageStatus,
} from "../controllers/ai.controller.js";

const router = express.Router();

router.post("/chat", flexAuthMiddleware, chatWithAssistant);

router.get("/usage", authMiddleware, getPackagingUsageStatus);
router.get("/usage/overview", authMiddleware, getAdminAiUsageOverview);
router.post("/generate-packaging", authMiddleware, generatePackagingImages);

export default router;
