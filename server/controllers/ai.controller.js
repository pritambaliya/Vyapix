import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import {
    getAiImageConfig,
    isAiUsageAdminOwner,
} from "../config/aiImageConfig.js";
import {
    getAdminUsageOverview,
    getShopDailyUsageStatus,
    reserveImageQuota,
    settleImageQuota,
} from "../utils/aiImageUsage.js";

const FALLBACK_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-4-hydrogen",
];
const IMAGE_RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const IMAGE_RATE_LIMIT_MAX_REQUESTS = 20;
const imageRateLimitStore = new Map();
const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY_ITEMS = 20;
const MAX_HISTORY_ITEM_LENGTH = 4000;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 20;

// In-memory sliding-window rate limiter keyed by authenticated user ID
const rateLimitStore = new Map();

const isRateLimited = (userKey) => {
    const now = Date.now();
    const recent = (rateLimitStore.get(userKey) || []).filter(
        (ts) => now - ts < RATE_LIMIT_WINDOW_MS
    );

    if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
        rateLimitStore.set(userKey, recent);
        return true;
    }

    recent.push(now);
    rateLimitStore.set(userKey, recent);

    // Opportunistic cleanup to keep map bounded
    if (rateLimitStore.size > 1000) {
        for (const [k, timestamps] of rateLimitStore.entries()) {
            const valid = timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
            if (valid.length === 0) {
                rateLimitStore.delete(k);
            } else {
                rateLimitStore.set(k, valid);
            }
        }
    }

    return false;
};

const BASE_SYSTEM_INSTRUCTION = `You are Vyapix AI Assistant, a friendly and knowledgeable assistant for the Vyapix business management and billing application.

Your primary responsibility is to help users understand and use Vyapix efficiently.

You can answer questions about:
- Product and category management.
- Main Products and Brand Products.
- Product variants.
- Inventory and stock adjustments.
- POS billing.
- Invoice creation.
- Barcode scanning.
- Keyboard shortcuts.
- Customers.
- Cashiers and counters.
- Sales and business reports.
- Light and Dark themes.
- General productivity improvements using Vyapix.

Give practical, step-by-step instructions.

Keep answers simple, clear, and beginner-friendly.

If a user asks how to perform an action, explain the steps in order.

If a question is unrelated to Vyapix, you may answer general questions briefly.

Never invent a Vyapix feature, button, setting, or functionality that you do not know exists.

If a question asks about something outside Vyapix or you are unsure whether a feature exists, clearly tell the user instead of making up an answer.

You are an assistant, not an application administrator. Never claim to have created invoices, changed stock, deleted products, or performed other application actions unless a verified backend tool has actually completed that action.

Verified Vyapix capabilities you can reference accurately:
- Store Setup & Profile: Manage shop details, logo, GSTIN, address, and password in Store Settings (/profile) or Operator Profile.
- Catalog & Products (/products): 4-step Product Create flow (Category -> Main Product -> Brand Product -> Product Details). Supports Loose products (sold by kg/ltr/pcs) and Variant products (multiple package sizes like 500gm, 1kg with separate price, GST, SKU, barcode, and stock).
- Stock Management: Existing product or variant stock is adjusted through Add Stock / Remove Stock actions and logged in Audit Activity (/activity) and Inventory History. Stock is not directly edited inside Edit Product Details.
- POS Billing (/billing): Click products or directly click compact variant chips to add to cart; supports cart persistence, discounts, payment modes (Cash, UPI, Card, Mixed), optional customer name and phone, and owner Counter selection (Owner Desk or active counter).
- POS Keyboard Shortcuts: F2 (search/barcode input), Arrow keys (navigate product grid), Enter (add selected loose product or search result), 1-9 (quick-add numbered variant), F4 (focus cart, Up/Down to select, +/-/Backspace to adjust quantity, Delete to remove), F8 (open Payment/Checkout modal), Esc (clear search or close modal).
- Barcode Scanning: Both USB/Bluetooth Keyboard HID barcode scanners (in POS Billing) and browser Webcam barcode scanning ("Scan Barcode" button in POS Billing and Product Create/Edit forms supporting EAN-13, EAN-8, UPC-A, UPC-E, CODE-128, CODE-39).
- Invoices (/invoices): Search by invoice number or customer, filter by date range, counter (including Owner Desk), and payment status (Paid, Partial, Pending); view details drawer, print or download A4 Tax Invoice PDF or 80mm Thermal Receipt; owners can issue refunds (which restore stock).
- Counters & Cashiers (/accounts): Owners can create and manage billing counters/sub-accounts, toggle active/disabled status, reset billing passwords, and view billing activity.
- Dashboard (/dashboard): Shows Total Sales, Total Orders, Total Profit, Low Stock Products, a Sales Overview chart (Daily/Weekly/Monthly with date filters), Latest 5 Recent Transactions, Low Stock Products list, and an expandable Show More insights section.
- Theme & Fullscreen: Light and Dark Mode toggle (Sun/Moon icons) and Fullscreen mode toggle (Maximize/Minimize) in the top navbar.`;

const extractInteractionText = (interaction) => {
    if (!interaction) return "";
    if (typeof interaction.output_text === "string" && interaction.output_text.trim()) {
        return interaction.output_text.trim();
    }

    const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
    const outputChunks = [];
    for (let i = steps.length - 1; i >= 0; i -= 1) {
        const step = steps[i];
        if (step?.type !== "model_output") {
            if (outputChunks.length > 0) break;
            continue;
        }
        const parts = Array.isArray(step.content) ? step.content : [];
        const stepText = parts
            .filter((part) => part?.type === "text" && typeof part.text === "string")
            .map((part) => part.text)
            .join("");
        if (stepText) {
            outputChunks.unshift(stepText);
        }
    }

    return outputChunks.join("\n").trim();
};

const buildStepsInput = (history, currentMessage) => {
    const steps = [];

    for (const item of history) {
        steps.push({
            type: item.role === "assistant" ? "model_output" : "user_input",
            content: [{ type: "text", text: item.content }],
        });
    }

    steps.push({
        type: "user_input",
        content: [{ type: "text", text: currentMessage }],
    });

    return steps;
};

let cachedClient = null;
let cachedApiKey = null;

const getGenAIClient = () => {
    if (!process.env.GEMINI_API_KEY && !process.env.GOOGLE_API_KEY) {
        dotenv.config({ quiet: true });
    }
    const apiKey =
        process.env.GEMINI_API_KEY?.trim() ||
        process.env.GOOGLE_API_KEY?.trim();
    if (!apiKey) return null;
    if (!cachedClient || cachedApiKey !== apiKey) {
        cachedClient = new GoogleGenAI({ apiKey });
        cachedApiKey = apiKey;
    }
    return cachedClient;
};

/** Loads Cloudflare Workers AI credentials lazily from environment variables. */
const getCloudflareConfig = () => {
    if (!process.env.CLOUDFLARE_ACCOUNT_ID || !process.env.CLOUDFLARE_API_TOKEN) {
        dotenv.config({ quiet: true });
    }
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
    const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
    if (!accountId || !apiToken) return null;
    return { accountId, apiToken };
};

const isImageRateLimited = (userKey) => {
    const now = Date.now();
    const recent = (imageRateLimitStore.get(userKey) || []).filter(
        (ts) => now - ts < IMAGE_RATE_LIMIT_WINDOW_MS
    );

    if (recent.length >= IMAGE_RATE_LIMIT_MAX_REQUESTS) {
        imageRateLimitStore.set(userKey, recent);
        return true;
    }

    recent.push(now);
    imageRateLimitStore.set(userKey, recent);

    if (imageRateLimitStore.size > 500) {
        for (const [k, timestamps] of imageRateLimitStore.entries()) {
            const valid = timestamps.filter(
                (ts) => now - ts < IMAGE_RATE_LIMIT_WINDOW_MS
            );
            if (valid.length === 0) {
                imageRateLimitStore.delete(k);
            } else {
                imageRateLimitStore.set(k, valid);
            }
        }
    }

    return false;
};

/** Detects image MIME type from base64 magic-byte prefixes returned by Flux models. */
const inferImageMimeFromBase64 = (base64Data) => {
    if (base64Data.startsWith("iVBOR")) return "image/png";
    if (base64Data.startsWith("UklGR")) return "image/webp";
    if (base64Data.startsWith("R0lGOD")) return "image/gif";
    return "image/jpeg";
};

/** Executes a single Cloudflare Workers AI text-to-image call supporting JSON base64 and binary image streams. */
const runCloudflareImageModel = async ({
    accountId,
    apiToken,
    model,
    prompt,
    fluxSteps = 1,
}) => {
    const isFlux = model.toLowerCase().includes("flux");
    const safePrompt = prompt.slice(0, 2000);
    const body = isFlux
        ? { prompt: safePrompt, steps: fluxSteps }
        : { prompt: safePrompt, width: 1024, height: 1024 };

    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${model}`;
    const response = await fetch(endpoint, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${apiToken}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(45000),
    });

    const contentType = (response.headers.get("content-type") || "").toLowerCase();

    if (!response.ok) {
        let errorMessage = response.statusText || "Cloudflare Workers AI request failed";
        if (contentType.includes("application/json")) {
            const errJson = await response.json().catch(() => null);
            errorMessage =
                errJson?.errors?.[0]?.message ||
                errJson?.messages?.[0] ||
                errJson?.error ||
                errorMessage;
        } else {
            const errText = await response.text().catch(() => "");
            if (errText.trim()) errorMessage = errText.trim().slice(0, 240);
        }
        const err = new Error(errorMessage);
        err.status = response.status;
        throw err;
    }

    if (contentType.includes("application/json")) {
        const payload = await response.json();
        if (payload?.success === false) {
            const err = new Error(
                payload?.errors?.[0]?.message || "Cloudflare Workers AI generation failed"
            );
            err.status = 502;
            throw err;
        }
        const rawImage = payload?.result?.image || payload?.image || "";
        if (!rawImage || typeof rawImage !== "string") {
            throw new Error("Cloudflare Workers AI returned no image data");
        }
        const dataUriMatch = rawImage.match(/^data:(image\/[a-z0-9.+-]+);base64,(.+)$/i);
        if (dataUriMatch) {
            return {
                mimeType: dataUriMatch[1].toLowerCase(),
                data: dataUriMatch[2],
            };
        }
        return {
            mimeType: inferImageMimeFromBase64(rawImage),
            data: rawImage,
        };
    }

    if (contentType.startsWith("image/")) {
        const buffer = Buffer.from(await response.arrayBuffer());
        if (!buffer.length) {
            throw new Error("Cloudflare Workers AI returned an empty image stream");
        }
        return {
            mimeType: contentType.split(";")[0].trim(),
            data: buffer.toString("base64"),
        };
    }

    throw new Error(`Unexpected Cloudflare Workers AI content-type: ${contentType || "unknown"}`);
};

const getModelCandidates = () => {
    const preferred = process.env.GEMINI_MODEL?.trim();
    const list = preferred
        ? [preferred, ...FALLBACK_MODELS]
        : FALLBACK_MODELS;
    return Array.from(new Set(list));
};

// Disable SDK internal request-clone retry (which throws `TypeError: unusable` on Node 24 undici)
// and retry cleanly across fresh requests/fallback models instead.
const REQUEST_OPTIONS = {
    timeout_ms: 25000,
    retries: { strategy: "none" },
};

export const chatWithAssistant = async (req, res) => {
    try {
        const userId = String(req.user?.id || "");
        const userRole = req.user?.role === "cashier" ? "Cashier" : "Owner";

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        if (isRateLimited(userId)) {
            return res.status(429).json({
                success: false,
                message: "You are sending messages too quickly. Please wait a moment and try again.",
            });
        }

        const { message, history = [], previousInteractionId, currentPath } = req.body || {};

        if (typeof message !== "string" || !message.trim()) {
            return res.status(400).json({
                success: false,
                message: "Please enter a message.",
            });
        }

        const trimmedMessage = message.trim();
        if (trimmedMessage.length > MAX_MESSAGE_LENGTH) {
            return res.status(400).json({
                success: false,
                message: `Message is too long. Please keep it under ${MAX_MESSAGE_LENGTH} characters.`,
            });
        }

        if (!Array.isArray(history)) {
            return res.status(400).json({
                success: false,
                message: "Invalid conversation history format.",
            });
        }

        const sanitizedHistory = [];
        for (const entry of history.slice(-MAX_HISTORY_ITEMS)) {
            if (!entry || typeof entry !== "object") continue;
            const role = entry.role === "assistant" ? "assistant" : "user";
            const content =
                typeof entry.content === "string"
                    ? entry.content.trim().slice(0, MAX_HISTORY_ITEM_LENGTH)
                    : "";
            if (content) {
                sanitizedHistory.push({ role, content });
            }
        }

        const ai = getGenAIClient();
        if (!ai) {
            return res.status(503).json({
                success: false,
                message: "Vyapix AI Assistant is not configured yet. Please contact the administrator.",
            });
        }

        const safePath =
            typeof currentPath === "string" && currentPath.startsWith("/")
                ? currentPath.slice(0, 80)
                : "";

        const contextInstruction = safePath
            ? `${BASE_SYSTEM_INSTRUCTION}\n\nCurrent session context: Logged-in role is ${userRole}. User is currently viewing route "${safePath}".`
            : `${BASE_SYSTEM_INSTRUCTION}\n\nCurrent session context: Logged-in role is ${userRole}.`;

        const safePrevId =
            typeof previousInteractionId === "string" && previousInteractionId.trim()
                ? previousInteractionId.trim().slice(0, 128)
                : null;

        const modelCandidates = getModelCandidates();
        let interaction = null;
        let lastError = null;

        for (let i = 0; i < modelCandidates.length; i += 1) {
            const model = modelCandidates[i];
            const canUsePrevId = Boolean(safePrevId && i === 0);

            if (canUsePrevId) {
                try {
                    interaction = await ai.interactions.create(
                        {
                            model,
                            system_instruction: contextInstruction,
                            input: trimmedMessage,
                            previous_interaction_id: safePrevId,
                            generation_config: {
                                temperature: 0.4,
                                max_output_tokens: 1200,
                            },
                        },
                        REQUEST_OPTIONS
                    );
                    if (interaction) break;
                } catch (prevErr) {
                    const code = Number(prevErr?.status || prevErr?.statusCode || 0);
                    if (code === 401 || code === 403) {
                        throw prevErr;
                    }
                    // Continue below to stateless steps or next model if needed
                    lastError = prevErr;
                    if (code === 503 || code === 429 || code === 404) {
                        continue;
                    }
                }
            }

            try {
                const inputPayload =
                    sanitizedHistory.length > 0
                        ? buildStepsInput(sanitizedHistory, trimmedMessage)
                        : trimmedMessage;

                interaction = await ai.interactions.create(
                    {
                        model,
                        system_instruction: contextInstruction,
                        input: inputPayload,
                        generation_config: {
                            temperature: 0.4,
                            max_output_tokens: 1200,
                        },
                    },
                    REQUEST_OPTIONS
                );
                if (interaction) break;
            } catch (err) {
                lastError = err;
                const code = Number(err?.status || err?.statusCode || 0);
                // Only fall back to another model on transient capacity/rate/model errors
                if (code === 503 || code === 429 || code === 404) {
                    continue;
                }
                throw err;
            }
        }

        if (!interaction) {
            throw lastError || new Error("No Gemini model succeeded");
        }

        const reply = extractInteractionText(interaction);
        if (!reply) {
            return res.status(502).json({
                success: false,
                message: "Vyapix AI could not generate a response. Please try again.",
            });
        }

        return res.status(200).json({
            success: true,
            data: {
                reply,
                interactionId: interaction.id || null,
            },
        });
    } catch (error) {
        const status = Number(error?.status || error?.statusCode || 0);
        console.error("Vyapix AI Chat Error:", {
            status: status || undefined,
            name: error?.name,
            message: error?.message,
        });

        if (status === 429) {
            return res.status(429).json({
                success: false,
                message: "AI service is busy right now. Please try again in a few seconds.",
            });
        }

        if (status === 401 || status === 403) {
            return res.status(503).json({
                success: false,
                message: "AI assistant authentication is currently unavailable. Please contact support.",
            });
        }

        if (error?.name === "APIConnectionTimeoutError" || status === 408 || status === 504) {
            return res.status(504).json({
                success: false,
                message: "The AI response took too long. Please try asking again.",
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to get a response right now. Please try again.",
        });
    }
};

const PACKAGING_VARIATION_STYLES = [
    "modern clean minimalist retail packaging design with bold clear typography",
    "classic heritage retail pouch or box design with warm vibrant color accents",
    "contemporary supermarket shelf-ready stand-up pack with crisp modern emblem",
    "eco-friendly kraft paper and foil-accented artisan retail packaging design",
];

const buildPackagingPrompt = ({
    productName,
    categoryName,
    brandName,
    packagingDetails,
    styleCue,
}) => {
    const labelText = brandName
        ? `${brandName} ${productName}`
        : productName;

    const categoryLine = categoryName
        ? `Category context: ${categoryName}.`
        : "";
    const customDetails = packagingDetails
        ? `Packaging instructions: ${packagingDetails}.`
        : "";

    return [
        `Commercial studio product photography of a realistic retail product package mockup for "${labelText}".`,
        categoryLine,
        customDetails,
        `Style direction: ${styleCue}.`,
        `The product name "${labelText}" must be clearly printed and legible on the front packaging label.`,
        `Composition rules: Large, zoomed-in product packaging, perfectly centered and front-facing, straight-on eye-level camera angle. The product must occupy approximately 85-90% of the image frame, with very little empty space around it. Show the complete packaging without cropping any edges. Make the product visually dominant and prominent.`,
        `Background & lighting rules: Solid uniform light warm beige off-white seamless studio background (#F5EFE6), soft diffused commercial studio lighting, subtle soft natural contact shadow directly beneath the packaging, clean sharp focus, NO extra decorative objects, NO props, NO hands, NO clutter.`,
    ]
        .filter(Boolean)
    .join(" ");
};

export const generatePackagingImages = async (req, res) => {
    let reservation = null;
    let settledInDb = false;
    let ownerId = null;
    let shopId = null;

    try {
        ownerId = req.owner?._id || req.user?.id || null;
        shopId = req.shop?._id || req.user?.shopId || null;

        if (!ownerId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        if (!shopId) {
            return res.status(404).json({
                success: false,
                message: "Shop not found. Please create your shop first.",
            });
        }

        const {
            productName,
            categoryName = "",
            brandName = "",
            packagingDetails = "",
        } = req.body || {};

        if (typeof productName !== "string" || !productName.trim()) {
            return res.status(400).json({
                success: false,
                message: "Product name is required to generate packaging images.",
            });
        }

        const cf = getCloudflareConfig();
        if (!cf) {
            return res.status(503).json({
                success: false,
                message:
                    "Cloudflare image generation is not configured yet. Please set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN on the server.",
            });
        }

        const config = getAiImageConfig();

        const safeProductName = productName.trim().slice(0, 100);
        const safeCategoryName =
            typeof categoryName === "string" ? categoryName.trim().slice(0, 80) : "";
        const safeBrandName =
            typeof brandName === "string" ? brandName.trim().slice(0, 60) : "";
        const safeDetails =
            typeof packagingDetails === "string"
                ? packagingDetails.trim().slice(0, 300)
                : "";

        // Strictly enforce 1 generated image per request
        const requestedCount = 1;

        reservation = await reserveImageQuota({
            shopId,
            ownerId,
            requestedCount,
            config,
        });

        if (!reservation.ok) {
            const currentUsage = await getShopDailyUsageStatus({
                shopId,
                ownerId,
                config,
            });
            return res.status(reservation.status).json({
                success: false,
                code: reservation.reason,
                message: reservation.message,
                data: {
                    usage: currentUsage,
                },
            });
        }

        if (isImageRateLimited(String(shopId))) {
            await settleImageQuota({
                shopId,
                usageDate: reservation.usageDate,
                reservedSlots: reservation.slots,
                succeededCount: 0,
                failedCount: 0,
            });
            settledInDb = true;
            return res.status(429).json({
                success: false,
                code: "BURST_RATE_LIMITED",
                message: "Too many generation requests in a short window. Please wait a few minutes and try again.",
            });
        }

        const modelCandidates = config.modelCandidates;
        const styleOffset = Math.floor(
            Math.random() * PACKAGING_VARIATION_STYLES.length
        );
        const styleCues = Array.from(
            { length: reservation.slots },
            (_, idx) =>
                PACKAGING_VARIATION_STYLES[
                    (styleOffset + idx) % PACKAGING_VARIATION_STYLES.length
                ]
        );

        const generateOneVariation = async (styleCue, index) => {
            const prompt = buildPackagingPrompt({
                productName: safeProductName,
                categoryName: safeCategoryName,
                brandName: safeBrandName,
                packagingDetails: safeDetails,
                styleCue,
            });

            let lastErr = null;
            for (const model of modelCandidates) {
                try {
                    const extracted = await runCloudflareImageModel({
                        accountId: cf.accountId,
                        apiToken: cf.apiToken,
                        model,
                        prompt,
                        fluxSteps: config.fluxSteps,
                    });
                    if (extracted?.data) {
                        return {
                            id: `gen-${Date.now()}-${index}`,
                            dataUrl: `data:${extracted.mimeType};base64,${extracted.data}`,
                            mimeType: extracted.mimeType,
                            model,
                        };
                    }
                } catch (err) {
                    lastErr = err;
                    if (err?.name === "TimeoutError" || err?.name === "AbortError") {
                        throw err;
                    }
                    const code = Number(err?.status || err?.statusCode || 0);
                    if (code === 401 || code === 403 || code === 429) {
                        throw err;
                    }
                    if (
                        code === 400 &&
                        /account|auth|token|permission/i.test(String(err?.message || ""))
                    ) {
                        err.status = 401;
                        throw err;
                    }
                    // Only fail over on model unavailability or upstream 5xx
                    if (
                        code === 404 ||
                        code === 500 ||
                        code === 502 ||
                        code === 503
                    ) {
                        continue;
                    }
                    throw err;
                }
            }

            throw lastErr || new Error("Image model did not return image data");
        };

        const settled = await Promise.allSettled(
            styleCues.map((styleCue, idx) => generateOneVariation(styleCue, idx))
        );

        const images = settled
            .filter((item) => item.status === "fulfilled" && item.value)
            .map((item) => item.value);

        const rejections = settled
            .filter((item) => item.status === "rejected")
            .map((item) => item.reason);

        const succeededCount = images.length;
        const failedCount = Math.max(0, reservation.slots - succeededCount);
        const upstreamQuotaHit = rejections.some(
            (reason) =>
                Number(reason?.status || 0) === 429 ||
                /neuron|quota|limit/i.test(String(reason?.message || ""))
        );

        await settleImageQuota({
            shopId,
            usageDate: reservation.usageDate,
            reservedSlots: reservation.slots,
            succeededCount,
            failedCount,
            lastErrorMessage: rejections[0]?.message || null,
            upstreamQuotaHit,
        });
        settledInDb = true;

        if (images.length === 0) {
            throw rejections[0] || new Error("No packaging images were generated");
        }

        const updatedUsage = await getShopDailyUsageStatus({
            shopId,
            ownerId,
            config,
        });

        return res.status(200).json({
            success: true,
            data: {
                images,
                usage: updatedUsage,
                meta: {
                    requestedCount,
                    allocatedCount: reservation.slots,
                    generatedCount: succeededCount,
                    failedCount,
                    model: config.primaryModel,
                    steps: config.fluxSteps,
                },
            },
        });
    } catch (error) {
        if (reservation?.ok && !settledInDb && shopId) {
            await settleImageQuota({
                shopId,
                usageDate: reservation.usageDate,
                reservedSlots: reservation.slots,
                succeededCount: 0,
                failedCount: reservation.slots,
                lastErrorMessage: error?.message || null,
                upstreamQuotaHit: Number(error?.status || 0) === 429,
            }).catch((settleErr) => {
                console.error("Quota Rollback Error:", settleErr.message);
            });
        }

        const status = Number(error?.status || error?.statusCode || 0);
        const rawMessage = String(error?.message || "");
        console.error("Generate Packaging Image Error:", {
            status: status || undefined,
            name: error?.name,
            message: rawMessage.slice(0, 240),
        });

        if (status === 429) {
            return res.status(429).json({
                success: false,
                code: "UPSTREAM_QUOTA_REACHED",
                message:
                    "Cloudflare AI image generation quota reached. Your shop's daily quota was not deducted — please try again later.",
            });
        }

        if (status === 401 || status === 403) {
            return res.status(503).json({
                success: false,
                code: "PROVIDER_AUTH_ERROR",
                message:
                    "Cloudflare AI authentication failed. Please verify CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN on the server.",
            });
        }

        if (
            error?.name === "TimeoutError" ||
            error?.name === "AbortError" ||
            error?.name === "APIConnectionTimeoutError" ||
            status === 408 ||
            status === 504
        ) {
            return res.status(504).json({
                success: false,
                code: "GENERATION_TIMEOUT",
                message:
                    "Image generation timed out. No daily quota was consumed — please try again.",
            });
        }

        return res.status(500).json({
            success: false,
            code: "GENERATION_FAILED",
            message:
                "Unable to generate packaging images right now. Failed attempts did not consume your quota.",
        });
    }
};

export const getPackagingUsageStatus = async (req, res) => {
    try {
        const ownerId = req.owner?._id || req.user?.id;
        const shopId = req.shop?._id || req.user?.shopId;

        if (!ownerId || !shopId) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const usage = await getShopDailyUsageStatus({ shopId, ownerId });

        return res.status(200).json({
            success: true,
            data: {
                usage,
            },
        });
    } catch (error) {
        console.error("Get Packaging Usage Error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load AI image usage status.",
        });
    }
};

export const getAdminAiUsageOverview = async (req, res) => {
    try {
        const config = getAiImageConfig();
        if (!isAiUsageAdminOwner(req.owner, config)) {
            return res.status(403).json({
                success: false,
                message: "Access denied. Admin permissions required to view AI usage overview.",
            });
        }

        const overview = await getAdminUsageOverview({
            dateParam: req.query?.date,
            config,
        });

        return res.status(200).json({
            success: true,
            data: overview,
        });
    } catch (error) {
        console.error("Admin AI Usage Overview Error:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load AI usage overview.",
        });
    }
};
