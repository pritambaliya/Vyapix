const DEFAULT_MAX_BUCKETS = 20000;

export const getClientIp = (req) => {
    const cfIp = req.headers?.["cf-connecting-ip"];
    if (typeof cfIp === "string" && cfIp.trim()) {
        return cfIp.trim();
    }

    const forwarded = req.headers?.["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.trim()) {
        return forwarded.split(",")[0].trim();
    }

    return req.ip || req.socket?.remoteAddress || "unknown";
};

export const createRateLimiter = ({
    windowMs = 5 * 60 * 1000,
    max = 30,
    code = "RATE_LIMIT_EXCEEDED",
    message = "Too many requests. Please try again later.",
    keyGenerator = getClientIp,
    nowFn = () => Date.now(),
    maxBuckets = DEFAULT_MAX_BUCKETS,
} = {}) => {
    const buckets = new Map();

    const purgeExpired = (now = nowFn()) => {
        for (const [key, entry] of buckets.entries()) {
            if (entry.resetAt <= now) {
                buckets.delete(key);
            }
        }
    };

    const cleanupTimer = setInterval(() => {
        purgeExpired();
    }, Math.min(windowMs, 60 * 1000));

    if (typeof cleanupTimer.unref === "function") {
        cleanupTimer.unref();
    }

    const middleware = (req, res, next) => {
        const now = nowFn();
        const key = String(keyGenerator(req) || "unknown");

        let entry = buckets.get(key);
        if (!entry || entry.resetAt <= now) {
            if (buckets.size >= maxBuckets) {
                purgeExpired(now);
                if (buckets.size >= maxBuckets) {
                    const oldestKey = buckets.keys().next().value;
                    if (oldestKey) {
                        buckets.delete(oldestKey);
                    }
                }
            }

            entry = {
                count: 0,
                resetAt: now + windowMs,
            };
            buckets.set(key, entry);
        }

        entry.count += 1;

        const remaining = Math.max(0, max - entry.count);
        const resetEpochSeconds = Math.ceil(entry.resetAt / 1000);

        res.setHeader("X-RateLimit-Limit", String(max));
        res.setHeader("X-RateLimit-Remaining", String(remaining));
        res.setHeader("X-RateLimit-Reset", String(resetEpochSeconds));

        if (entry.count > max) {
            const retryAfterSeconds = Math.max(
                1,
                Math.ceil((entry.resetAt - now) / 1000)
            );
            res.setHeader("Retry-After", String(retryAfterSeconds));

            return res.status(429).json({
                success: false,
                code,
                message,
                retryAfterSeconds,
            });
        }

        return next();
    };

    middleware.reset = () => {
        buckets.clear();
    };

    return middleware;
};

export const captchaGenerateRateLimiter = createRateLimiter({
    windowMs: 5 * 60 * 1000,
    max: 30,
    code: "CAPTCHA_RATE_LIMITED",
    message:
        "Too many CAPTCHA refresh requests. Please wait a few minutes before trying again.",
});

export const captchaVerifyRateLimiter = createRateLimiter({
    windowMs: 5 * 60 * 1000,
    max: 15,
    code: "LOGIN_RATE_LIMITED",
    message:
        "Too many login attempts. Please wait a few minutes and try again.",
});

export const forgotPasswordRequestRateLimiter = createRateLimiter({
    windowMs: 10 * 60 * 1000,
    max: 5,
    code: "OTP_RATE_LIMITED",
    message:
        "Too many password reset requests. Please wait a few minutes before trying again.",
});

export const forgotPasswordVerifyRateLimiter = createRateLimiter({
    windowMs: 10 * 60 * 1000,
    max: 15,
    code: "OTP_VERIFY_RATE_LIMITED",
    message:
        "Too many verification attempts. Please wait a few minutes before trying again.",
});
