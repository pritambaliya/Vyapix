import crypto from "node:crypto";
import { generateRandomCaptchaText, renderCaptchaPng } from "./captchaImage.js";

export const CAPTCHA_TTL_MS = 3 * 60 * 1000;
export const CAPTCHA_MAX_STORE_SIZE = 10000;

const SCRYPT_KEY_LENGTH = 32;
const SCRYPT_OPTIONS = { N: 4096, r: 8, p: 1 };
const USED_TOMBSTONE_EXTRA_MS = 60 * 1000;

export const normalizeCaptchaInput = (value) =>
    typeof value === "string" ? value.trim().toUpperCase() : "";

const hashCaptchaAnswer = (normalizedAnswer, salt) =>
    crypto.scryptSync(normalizedAnswer, salt, SCRYPT_KEY_LENGTH, SCRYPT_OPTIONS);

export const createImageCaptchaService = ({
    ttlMs = CAPTCHA_TTL_MS,
    maxChallenges = CAPTCHA_MAX_STORE_SIZE,
    nowFn = () => Date.now(),
    generateTextFn = generateRandomCaptchaText,
} = {}) => {
    const challenges = new Map();

    const purgeStale = (now = nowFn()) => {
        for (const [id, entry] of challenges.entries()) {
            const removeAfter = entry.used
                ? entry.expiresAt + USED_TOMBSTONE_EXTRA_MS
                : entry.expiresAt;
            if (removeAfter <= now) {
                challenges.delete(id);
            }
        }
    };

    const generateChallenge = ({ previousCaptchaId } = {}) => {
        const now = nowFn();
        purgeStale(now);

        if (
            typeof previousCaptchaId === "string" &&
            previousCaptchaId.trim()
        ) {
            challenges.delete(previousCaptchaId.trim());
        }

        if (challenges.size >= maxChallenges) {
            const oldestKey = challenges.keys().next().value;
            if (oldestKey) {
                challenges.delete(oldestKey);
            }
        }

        const answer = generateTextFn();
        const salt = crypto.randomBytes(16).toString("hex");
        const answerHash = hashCaptchaAnswer(normalizeCaptchaInput(answer), salt);
        const pngBuffer = renderCaptchaPng(answer);
        const captchaId = crypto.randomBytes(24).toString("base64url");

        challenges.set(captchaId, {
            salt,
            answerHash,
            createdAt: now,
            expiresAt: now + ttlMs,
            used: false,
        });

        return {
            captchaId,
            imageDataUrl: `data:image/png;base64,${pngBuffer.toString("base64")}`,
            expiresInSeconds: Math.floor(ttlMs / 1000),
        };
    };

    const verifyChallenge = ({ captchaId, captchaInput } = {}) => {
        const cleanId = typeof captchaId === "string" ? captchaId.trim() : "";
        const cleanInput = normalizeCaptchaInput(captchaInput);

        if (!cleanId) {
            return {
                ok: false,
                status: 400,
                code: "CAPTCHA_REQUIRED",
                message: "Please complete the CAPTCHA verification.",
            };
        }

        if (!cleanInput) {
            return {
                ok: false,
                status: 400,
                code: "CAPTCHA_REQUIRED",
                message: "Please enter the characters shown in the CAPTCHA.",
            };
        }

        const now = nowFn();
        const record = challenges.get(cleanId);

        if (!record) {
            purgeStale(now);
            return {
                ok: false,
                status: 400,
                code: "CAPTCHA_INVALID",
                message:
                    "CAPTCHA challenge is invalid or expired. Please enter the new CAPTCHA.",
            };
        }

        if (record.used) {
            return {
                ok: false,
                status: 400,
                code: "CAPTCHA_USED",
                message:
                    "This CAPTCHA has already been used. Please enter the new CAPTCHA.",
            };
        }

        if (record.expiresAt <= now) {
            challenges.delete(cleanId);
            return {
                ok: false,
                status: 400,
                code: "CAPTCHA_EXPIRED",
                message:
                    "CAPTCHA challenge has expired. Please enter the new CAPTCHA.",
            };
        }

        record.used = true;

        if (!/^[A-Z0-9]{5,6}$/.test(cleanInput)) {
            return {
                ok: false,
                status: 400,
                code: "CAPTCHA_INCORRECT",
                message:
                    "Incorrect CAPTCHA text. Please enter the new CAPTCHA.",
            };
        }

        const candidateHash = hashCaptchaAnswer(cleanInput, record.salt);
        const matches = crypto.timingSafeEqual(candidateHash, record.answerHash);

        if (!matches) {
            return {
                ok: false,
                status: 400,
                code: "CAPTCHA_INCORRECT",
                message:
                    "Incorrect CAPTCHA text. Please enter the new CAPTCHA.",
            };
        }

        return {
            ok: true,
        };
    };

    const getStoreSize = () => challenges.size;

    const clear = () => {
        challenges.clear();
    };

    return {
        generateChallenge,
        verifyChallenge,
        getStoreSize,
        clear,
    };
};

const defaultImageCaptchaService = createImageCaptchaService();

export default defaultImageCaptchaService;
