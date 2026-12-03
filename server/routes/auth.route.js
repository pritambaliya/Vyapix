import express from "express";
import { registerOwner, loginOwner, getOwnerProfile, logout } from "../controllers/auth.controller.js";
import { getLoginCaptcha } from "../controllers/captcha.controller.js";
import {
    requestForgotPasswordOtp,
    verifyForgotPasswordOtp,
    resetOwnerPassword,
} from "../controllers/passwordReset.controller.js";
import authMiddleware from "../middleware/auth.middleware.js";
import verifyImageCaptchaMiddleware from "../middleware/captcha.middleware.js";
import {
    captchaGenerateRateLimiter,
    captchaVerifyRateLimiter,
    forgotPasswordRequestRateLimiter,
    forgotPasswordVerifyRateLimiter,
} from "../middleware/rateLimit.middleware.js";
import upload from "../middleware/upload.middleware.js";

const router = express.Router();

router.get("/captcha", captchaGenerateRateLimiter, getLoginCaptcha);
router.post("/register",
    upload.fields([
        {
            name: "logo",
            maxCount: 1,
        },
    ]), registerOwner);
router.post("/login", captchaVerifyRateLimiter, verifyImageCaptchaMiddleware, loginOwner);
router.post("/forgot-password/request-otp", forgotPasswordRequestRateLimiter, requestForgotPasswordOtp);
router.post("/forgot-password/verify-otp", forgotPasswordVerifyRateLimiter, verifyForgotPasswordOtp);
router.post("/forgot-password/reset-password", forgotPasswordVerifyRateLimiter, resetOwnerPassword);
router.get("/me", authMiddleware, getOwnerProfile);
router.post("/logout", logout);

export default router;