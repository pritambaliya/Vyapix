import express from "express";
import authMiddleware from "../middleware/auth.middleware.js";
import { getDashboardOverview } from "../controllers/dashboard.controller.js";

const router = express.Router();

router.get("/overview", authMiddleware, getDashboardOverview);

export default router;
