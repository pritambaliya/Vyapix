import { createRateLimiter } from "../rateLimit.middleware.js";

export const adminLoginRateLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    code: "ADMIN_LOGIN_RATE_LIMITED",
    message: "Too many admin login attempts. Please wait a few minutes and try again.",
});

export const publicAdTrackRateLimiter = createRateLimiter({
    windowMs: 60 * 1000,
    max: 60,
    code: "PUBLIC_AD_RATE_LIMITED",
    message: "Too many tracking requests.",
});
