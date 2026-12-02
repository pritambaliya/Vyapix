import dotenv from "dotenv";

/** Parses a bounded positive integer from an environment value. */
const parsePositiveInt = (raw, fallback, min = 1, max = Number.MAX_SAFE_INTEGER) => {
    const parsed = Number.parseInt(String(raw ?? "").trim(), 10);
    if (!Number.isFinite(parsed) || parsed < min) return fallback;
    return Math.min(max, parsed);
};

/** Parses a bounded non-negative integer from an environment value. */
const parseNonNegativeInt = (raw, fallback, max = Number.MAX_SAFE_INTEGER) => {
    const parsed = Number.parseInt(String(raw ?? "").trim(), 10);
    if (!Number.isFinite(parsed) || parsed < 0) return fallback;
    return Math.min(max, parsed);
};

/** Returns current UTC date key (YYYY-MM-DD) aligned with Cloudflare's 00:00 UTC reset schedule. */
export const getUtcUsageDateKey = (date = new Date()) => {
    const d = date instanceof Date ? date : new Date(date);
    return d.toISOString().slice(0, 10);
};

/** Returns the next 00:00:00.000Z UTC timestamp ISO string when daily counters reset. */
export const getNextUtcResetIso = (date = new Date()) => {
    const d = date instanceof Date ? date : new Date(date);
    return new Date(
        Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0, 0)
    ).toISOString();
};

/** Validates whether a date parameter matches strict YYYY-MM-DD format. */
export const isValidUtcDateKey = (value) =>
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim());

/**
 * Loads configurable AI image generation limits and Cloudflare runtime settings.
 * Reads dynamically from environment variables so limits remain configurable without code edits.
 */
export const getAiImageConfig = () => {
    if (
        !process.env.CLOUDFLARE_ACCOUNT_ID ||
        !process.env.CLOUDFLARE_API_TOKEN ||
        !process.env.AI_IMAGE_SHOP_DAILY_LIMIT
    ) {
        dotenv.config({ quiet: true });
    }

    const primaryModel =
        process.env.CLOUDFLARE_IMAGE_MODEL?.trim() ||
        "@cf/black-forest-labs/flux-1-schnell";

    // Default to 1 generation step for FLUX.1 Schnell to maximize shared daily quantity
    const fluxSteps = parsePositiveInt(process.env.CLOUDFLARE_FLUX_STEPS, 1, 1, 8);

    const cloudflareDailyNeuronBudget = parsePositiveInt(
        process.env.CLOUDFLARE_DAILY_NEURON_LIMIT,
        10000,
        100,
        10000000
    );

    const defaultNeuronsPerImage = Math.max(1, Math.round(19.2 + fluxSteps * 9.6));
    const estimatedNeuronsPerImage = parsePositiveInt(
        process.env.CLOUDFLARE_NEURONS_PER_IMAGE,
        defaultNeuronsPerImage,
        1,
        10000
    );

    // 10 images per shop per UTC day by default
    const shopDailyLimit = parsePositiveInt(
        process.env.AI_IMAGE_SHOP_DAILY_LIMIT,
        10,
        1,
        10000
    );

    // Shared global daily cap across all shops (derived safely from neuron budget if unset)
    const derivedGlobalAllowance = Math.max(
        1,
        Math.floor((cloudflareDailyNeuronBudget * 0.98) / estimatedNeuronsPerImage)
    );
    const globalDailyAllowance = parsePositiveInt(
        process.env.AI_IMAGE_GLOBAL_DAILY_LIMIT,
        derivedGlobalAllowance,
        1,
        1000000
    );

    // Reserve safety buffer so generation stops cleanly before hitting Cloudflare's hard limit
    const defaultBuffer =
        globalDailyAllowance > 5
            ? Math.min(20, Math.max(1, Math.floor(globalDailyAllowance * 0.06)))
            : 0;
    const hasExplicitBuffer =
        process.env.AI_IMAGE_GLOBAL_SAFETY_BUFFER !== undefined &&
        String(process.env.AI_IMAGE_GLOBAL_SAFETY_BUFFER).trim() !== "";
    const globalReserveBuffer = hasExplicitBuffer
        ? parseNonNegativeInt(
              process.env.AI_IMAGE_GLOBAL_SAFETY_BUFFER,
              defaultBuffer,
              Math.max(0, globalDailyAllowance - 1)
          )
        : defaultBuffer;

    const globalUsableCap = Math.max(1, globalDailyAllowance - globalReserveBuffer);

    // Fixed at 1 image per request to conserve shared Cloudflare allowance
    const maxVariationsPerRequest = 1;

    const staleReservationMs = parsePositiveInt(
        process.env.AI_IMAGE_STALE_RESERVATION_MS,
        120000,
        30000,
        900000
    );

    const enableFallbackModels =
        String(process.env.CLOUDFLARE_ENABLE_FALLBACK_MODELS || "true")
            .trim()
            .toLowerCase() !== "false";

    const fallbackModels = enableFallbackModels
        ? [primaryModel, "@cf/bytedance/stable-diffusion-xl-lightning"]
        : [primaryModel];

    const adminEmails = String(process.env.AI_ADMIN_EMAILS || "")
        .split(",")
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean);

    return {
        primaryModel,
        modelCandidates: Array.from(new Set(fallbackModels)),
        fluxSteps,
        shopDailyLimit,
        globalDailyAllowance,
        globalReserveBuffer,
        globalUsableCap,
        minVariationsPerRequest: 1,
        maxVariationsPerRequest,
        cloudflareDailyNeuronBudget,
        estimatedNeuronsPerImage,
        staleReservationMs,
        adminEmails,
    };
};

/** Checks whether the authenticated store owner is authorized to view cross-shop admin AI usage. */
export const isAiUsageAdminOwner = (owner, config = getAiImageConfig()) => {
    if (!owner) return false;
    if (config.adminEmails.length === 0) {
        // Vyapix owner accounts operate as Store Administrators when AI_ADMIN_EMAILS is unset
        return true;
    }
    const email = String(owner.email || "").trim().toLowerCase();
    return Boolean(email && config.adminEmails.includes(email));
};
