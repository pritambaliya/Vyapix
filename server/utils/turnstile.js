import crypto from "node:crypto";

export const TURNSTILE_SITEVERIFY_URL =
    "https://challenges.cloudflare.com/turnstile/v0/siteverify";
export const MAX_TURNSTILE_TOKEN_LENGTH = 2048;

const DEFAULT_REPLAY_TTL_MS = 10 * 60 * 1000;
const DEFAULT_MAX_REPLAY_ENTRIES = 5000;
const SITEVERIFY_TIMEOUT_MS = 10000;
const LOOPBACK_IPS = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

export const createReplayStore = ({
    ttlMs = DEFAULT_REPLAY_TTL_MS,
    maxEntries = DEFAULT_MAX_REPLAY_ENTRIES,
} = {}) => {
    const usedTokens = new Map();
    const inFlightTokens = new Set();

    const purgeExpired = (now = Date.now()) => {
        for (const [digest, expiresAt] of usedTokens.entries()) {
            if (expiresAt <= now) {
                usedTokens.delete(digest);
            }
        }
    };

    const isUnavailable = (digest, now = Date.now()) => {
        purgeExpired(now);
        return inFlightTokens.has(digest) || usedTokens.has(digest);
    };

    const markInFlight = (digest) => {
        inFlightTokens.add(digest);
    };

    const clearInFlight = (digest) => {
        inFlightTokens.delete(digest);
    };

    const markUsed = (digest, now = Date.now()) => {
        purgeExpired(now);

        if (usedTokens.size >= maxEntries) {
            const oldestKey = usedTokens.keys().next().value;
            if (oldestKey) {
                usedTokens.delete(oldestKey);
            }
        }

        usedTokens.set(digest, now + ttlMs);
    };

    const clear = () => {
        usedTokens.clear();
        inFlightTokens.clear();
    };

    return {
        isUnavailable,
        markInFlight,
        clearInFlight,
        markUsed,
        clear,
    };
};

const defaultReplayStore = createReplayStore();

const hashToken = (token) =>
    crypto.createHash("sha256").update(token).digest("hex");

const normalizeAllowedHostnames = (rawHostnames) => {
    if (!rawHostnames || typeof rawHostnames !== "string") {
        return [];
    }

    return rawHostnames
        .split(",")
        .map((host) => host.trim().toLowerCase())
        .filter(Boolean);
};

export const verifyTurnstileToken = async ({
    token,
    remoteIp,
    secretKey = process.env.TURNSTILE_SECRET_KEY,
    allowedHostnames = process.env.TURNSTILE_ALLOWED_HOSTNAMES,
    fetchImpl = globalThis.fetch,
    replayStore = defaultReplayStore,
} = {}) => {
    const trimmedSecret =
        typeof secretKey === "string" ? secretKey.trim() : "";

    if (!trimmedSecret) {
        return {
            ok: false,
            status: 503,
            code: "CAPTCHA_NOT_CONFIGURED",
            message:
                "Security verification is not configured on the server. Please contact the administrator.",
        };
    }

    if (typeof token !== "string") {
        return {
            ok: false,
            status: 400,
            code: "CAPTCHA_REQUIRED",
            message: "Please complete the CAPTCHA verification.",
        };
    }

    const cleanToken = token.trim();
    if (!cleanToken) {
        return {
            ok: false,
            status: 400,
            code: "CAPTCHA_REQUIRED",
            message: "Please complete the CAPTCHA verification.",
        };
    }

    if (cleanToken.length > MAX_TURNSTILE_TOKEN_LENGTH) {
        return {
            ok: false,
            status: 400,
            code: "CAPTCHA_INVALID",
            message:
                "Invalid security verification token. Please complete the CAPTCHA again.",
        };
    }

    if (typeof fetchImpl !== "function") {
        return {
            ok: false,
            status: 503,
            code: "CAPTCHA_UNAVAILABLE",
            message:
                "Security verification service is unavailable. Please try again.",
        };
    }

    const tokenDigest = hashToken(cleanToken);
    if (replayStore.isUnavailable(tokenDigest)) {
        return {
            ok: false,
            status: 400,
            code: "CAPTCHA_REUSED",
            message:
                "Security verification has expired or was already used. Please verify again.",
        };
    }

    replayStore.markInFlight(tokenDigest);

    try {
        const payload = {
            secret: trimmedSecret,
            response: cleanToken,
        };

        if (typeof remoteIp === "string") {
            const cleanIp = remoteIp.trim();
            if (cleanIp && !LOOPBACK_IPS.has(cleanIp)) {
                payload.remoteip = cleanIp;
            }
        }

        const response = await fetchImpl(TURNSTILE_SITEVERIFY_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(SITEVERIFY_TIMEOUT_MS),
        });

        if (!response.ok) {
            return {
                ok: false,
                status: 503,
                code: "CAPTCHA_UNAVAILABLE",
                message:
                    "Unable to verify security check right now. Please try again.",
            };
        }

        const outcome = await response.json();
        if (!outcome || typeof outcome !== "object") {
            return {
                ok: false,
                status: 503,
                code: "CAPTCHA_UNAVAILABLE",
                message:
                    "Unable to verify security check right now. Please try again.",
            };
        }

        const errorCodes = Array.isArray(outcome["error-codes"])
            ? outcome["error-codes"]
            : [];

        // Mark consumed once Cloudflare returns a definitive token decision
        if (!errorCodes.includes("internal-error")) {
            replayStore.markUsed(tokenDigest);
        }

        if (outcome.success !== true) {
            if (
                errorCodes.includes("invalid-input-secret") ||
                errorCodes.includes("missing-input-secret")
            ) {
                console.error(
                    "Turnstile server configuration error:",
                    errorCodes
                );
                return {
                    ok: false,
                    status: 503,
                    code: "CAPTCHA_CONFIG_ERROR",
                    message:
                        "Security verification is misconfigured on the server. Please contact the administrator.",
                };
            }

            if (errorCodes.includes("timeout-or-duplicate")) {
                return {
                    ok: false,
                    status: 400,
                    code: "CAPTCHA_EXPIRED",
                    message:
                        "Security verification expired or was already used. Please verify again.",
                };
            }

            if (errorCodes.includes("internal-error")) {
                return {
                    ok: false,
                    status: 503,
                    code: "CAPTCHA_UNAVAILABLE",
                    message:
                        "Unable to verify security check right now. Please try again.",
                };
            }

            return {
                ok: false,
                status: 400,
                code: "CAPTCHA_FAILED",
                message:
                    "Security verification failed. Please complete the CAPTCHA and try again.",
            };
        }

        const permittedHosts = normalizeAllowedHostnames(allowedHostnames);
        if (permittedHosts.length > 0) {
            const verifiedHost =
                typeof outcome.hostname === "string"
                    ? outcome.hostname.trim().toLowerCase()
                    : "";

            if (!verifiedHost || !permittedHosts.includes(verifiedHost)) {
                return {
                    ok: false,
                    status: 403,
                    code: "CAPTCHA_HOSTNAME_MISMATCH",
                    message:
                        "Security verification failed for this domain. Please reload and try again.",
                };
            }
        }

        return {
            ok: true,
            hostname: outcome.hostname || null,
            challengeTs: outcome.challenge_ts || null,
        };
    } catch (error) {
        console.error(
            "Turnstile Siteverify Error:",
            error?.name || error?.message || "Unknown error"
        );
        return {
            ok: false,
            status: 503,
            code: "CAPTCHA_UNAVAILABLE",
            message:
                "Unable to verify security check right now. Please try again.",
        };
    } finally {
        replayStore.clearInFlight(tokenDigest);
    }
};

export default verifyTurnstileToken;
