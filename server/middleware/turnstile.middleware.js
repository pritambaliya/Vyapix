import { verifyTurnstileToken } from "../utils/turnstile.js";

/**
 * Extract the Cloudflare Turnstile token from standard login request fields
 * and verify it against Cloudflare Siteverify before processing authentication.
 */
export const createTurnstileMiddleware = (options = {}) => {
    const verifyFn = options.verifyFn || verifyTurnstileToken;

    return async (req, res, next) => {
        const token =
            req.body?.turnstileToken ?? req.body?.["cf-turnstile-response"];
        const cfConnectingIp = req.headers?.["cf-connecting-ip"];
        const remoteIp = Array.isArray(cfConnectingIp)
            ? cfConnectingIp[0]
            : cfConnectingIp;

        const verification = await verifyFn({
            token,
            remoteIp,
            ...options,
        });

        if (!verification.ok) {
            return res.status(verification.status).json({
                success: false,
                code: verification.code,
                message: verification.message,
            });
        }

        return next();
    };
};

const verifyTurnstileMiddleware = createTurnstileMiddleware();

export default verifyTurnstileMiddleware;
