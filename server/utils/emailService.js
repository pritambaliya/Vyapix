import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import nodemailer from "nodemailer";
import validator from "validator";

const DEFAULT_SMTP_HOST = "smtp.gmail.com";
const DEFAULT_SMTP_PORT = 465;
const SMTP_CONNECTION_TIMEOUT_MS = 10000;
const SMTP_GREETING_TIMEOUT_MS = 10000;
const SMTP_SOCKET_TIMEOUT_MS = 15000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SERVER_ENV_PATH = path.resolve(__dirname, "..", ".env");

const EMAIL_ENV_KEYS = [
    "EMAIL_USER",
    "EMAIL_PASS",
    "EMAIL_FROM",
    "EMAIL_FROM_NAME",
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_SECURE",
];

let cachedTransportKey = "";
let cachedTransporter = null;

const escapeHtml = (value = "") =>
    String(value)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

const ensureEmailEnvLoaded = () => {
    const needsFallback =
        !String(process.env.EMAIL_USER || "").trim() ||
        !String(process.env.EMAIL_PASS || "").trim() ||
        !String(process.env.EMAIL_FROM || "").trim();

    if (!needsFallback || !fs.existsSync(SERVER_ENV_PATH)) {
        return;
    }

    try {
        const parsed = dotenv.parse(fs.readFileSync(SERVER_ENV_PATH, "utf8"));
        for (const key of EMAIL_ENV_KEYS) {
            if (
                !String(process.env[key] || "").trim() &&
                typeof parsed[key] === "string" &&
                parsed[key].trim()
            ) {
                process.env[key] = parsed[key];
            }
        }
    } catch {
    }
};

export const parseSenderAddress = (
    rawFrom = "",
    fallbackName = "Vyapix Security"
) => {
    const trimmed = String(rawFrom || "").trim();
    const fallbackDisplay = String(fallbackName || "").trim();

    if (!trimmed) {
        return { email: "", name: fallbackDisplay };
    }

    const angleMatch = trimmed.match(/^(.*?)\s*<([^<>]+)>$/);
    if (angleMatch) {
        const parsedName = angleMatch[1].trim().replace(/^["']|["']$/g, "");
        const parsedEmail = angleMatch[2].trim();
        return {
            email: parsedEmail,
            name: parsedName || fallbackDisplay,
        };
    }

    return {
        email: trimmed,
        name: fallbackDisplay,
    };
};

const parsePort = (rawPort) => {
    const parsed = Number.parseInt(String(rawPort ?? "").trim(), 10);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 65535) {
        return DEFAULT_SMTP_PORT;
    }
    return parsed;
};

const parseSecureFlag = (rawSecure, port) => {
    const normalized = String(rawSecure ?? "").trim().toLowerCase();
    if (normalized === "true") return true;
    if (normalized === "false") return false;
    return port === 465;
};

const getEmailDomain = (email = "") => {
    const atIdx = String(email).lastIndexOf("@");
    return atIdx >= 0
        ? String(email).slice(atIdx + 1).trim().toLowerCase()
        : "";
};

const sanitizeSmtpMessage = (message, secrets = []) => {
    let safe = String(message || "Unknown SMTP error");
    for (const secret of secrets) {
        if (secret && typeof secret === "string") {
            safe = safe.split(secret).join("[REDACTED]");
        }
    }
    return safe;
};

const logSmtpFailure = ({ err, config }) => {
    const safeMessage = sanitizeSmtpMessage(err?.message, [
        config?.pass,
        config?.user,
    ]);
    const safeResponse = err?.response
        ? sanitizeSmtpMessage(err.response, [config?.pass, config?.user])
        : null;

    console.error("Gmail SMTP email delivery failed:", {
        code: err?.code || null,
        responseCode: err?.responseCode || null,
        command: err?.command || null,
        message: safeMessage,
        ...(safeResponse ? { response: safeResponse } : {}),
        host: config?.host || DEFAULT_SMTP_HOST,
        port: config?.port || DEFAULT_SMTP_PORT,
        secure: Boolean(config?.secure),
        fromDomain: config?.fromDomain || null,
    });

    if (
        err?.code === "EAUTH" ||
        err?.responseCode === 535 ||
        err?.responseCode === 534
    ) {
        console.error(
            "Gmail SMTP Authentication Hint: Verify EMAIL_USER is your Gmail address, 2-Step Verification is enabled on that Google account, and EMAIL_PASS is a valid 16-character Google App Password (not your regular account password)."
        );
    } else if (
        err?.code === "ECONNECTION" ||
        err?.code === "ETIMEDOUT" ||
        err?.code === "ESOCKET" ||
        err?.code === "ENETUNREACH"
    ) {
        console.error(
            `Gmail SMTP Connectivity Hint: Unable to reach ${config?.host}:${config?.port}. Verify network/firewall outbound SMTP access or try SMTP_PORT=587 with SMTP_SECURE=false in deployment environments that block port 465.`
        );
    }
};

export const getEmailConfiguration = (env) => {
    const targetEnv = env ?? process.env;
    if (!env) {
        ensureEmailEnvLoaded();
    }

    const user = String(targetEnv.EMAIL_USER || "").trim();
    const pass = String(targetEnv.EMAIL_PASS || "").trim();
    const { email: fromEmail, name: fromName } = parseSenderAddress(
        targetEnv.EMAIL_FROM,
        targetEnv.EMAIL_FROM_NAME || "Vyapix Security"
    );

    if (!user || !validator.isEmail(user)) {
        return {
            configured: false,
            provider: "gmail-smtp",
            reason:
                "EMAIL_USER must be configured with a valid Gmail SMTP account address.",
        };
    }

    if (!pass) {
        return {
            configured: false,
            provider: "gmail-smtp",
            reason: "EMAIL_PASS (Gmail App Password) is not configured.",
        };
    }

    if (!fromEmail || !validator.isEmail(fromEmail)) {
        return {
            configured: false,
            provider: "gmail-smtp",
            reason:
                "EMAIL_FROM must be configured with a valid sender email address.",
        };
    }

    const host =
        String(targetEnv.SMTP_HOST || "").trim() || DEFAULT_SMTP_HOST;
    const port = parsePort(targetEnv.SMTP_PORT);
    const secure = parseSecureFlag(targetEnv.SMTP_SECURE, port);

    return {
        configured: true,
        provider: "gmail-smtp",
        host,
        port,
        secure,
        user,
        pass,
        fromEmail,
        fromName,
        fromDomain: getEmailDomain(fromEmail),
    };
};

const getPooledTransporter = (
    config,
    createTransportImpl = nodemailer.createTransport
) => {
    const configKey = crypto
        .createHash("sha256")
        .update(
            JSON.stringify({
                host: config.host,
                port: config.port,
                secure: config.secure,
                user: config.user,
                pass: config.pass,
            })
        )
        .digest("hex");

    if (cachedTransporter && cachedTransportKey === configKey) {
        return cachedTransporter;
    }

    if (cachedTransporter && typeof cachedTransporter.close === "function") {
        try {
            cachedTransporter.close();
        } catch {
        }
    }

    const transporter = createTransportImpl({
        host: config.host,
        port: config.port,
        secure: config.secure,
        requireTLS: !config.secure,
        pool: true,
        maxConnections: 3,
        maxMessages: 100,
        family: 4,
        connectionTimeout: SMTP_CONNECTION_TIMEOUT_MS,
        greetingTimeout: SMTP_GREETING_TIMEOUT_MS,
        socketTimeout: SMTP_SOCKET_TIMEOUT_MS,
        tls: {
            minVersion: "TLSv1.2",
        },
        auth: {
            user: config.user,
            pass: config.pass,
        },
    });

    if (createTransportImpl === nodemailer.createTransport) {
        cachedTransportKey = configKey;
        cachedTransporter = transporter;
    }

    return transporter;
};

export const resetEmailTransporterCache = () => {
    if (cachedTransporter && typeof cachedTransporter.close === "function") {
        try {
            cachedTransporter.close();
        } catch {
        }
    }
    cachedTransportKey = "";
    cachedTransporter = null;
};

export const sendTransactionalEmail = async (
    { to, subject, html, text },
    { transporter = null, createTransportImpl = null, env } = {}
) => {
    const config = getEmailConfiguration(env);

    if (!config.configured) {
        console.error("Gmail SMTP configuration error:", config.reason);
        return {
            ok: false,
            status: 503,
            code: "EMAIL_NOT_CONFIGURED",
            message:
                "Password reset email service is not configured yet. Please contact the administrator.",
        };
    }

    const cleanRecipient = String(to || "").trim();
    if (!cleanRecipient || !validator.isEmail(cleanRecipient)) {
        return {
            ok: false,
            status: 400,
            code: "INVALID_RECIPIENT_EMAIL",
            message: "Please provide a valid recipient email address.",
        };
    }

    const formattedFrom = config.fromName
        ? `"${config.fromName.replace(/"/g, "")}" <${config.fromEmail}>`
        : config.fromEmail;

    try {
        const activeTransporter =
            transporter ||
            getPooledTransporter(
                config,
                createTransportImpl || nodemailer.createTransport
            );

        const info = await activeTransporter.sendMail({
            from: formattedFrom,
            to: cleanRecipient,
            subject,
            text,
            html,
        });

        return {
            ok: true,
            provider: "gmail-smtp",
            messageId: info?.messageId || null,
            accepted: Array.isArray(info?.accepted) ? info.accepted : [],
        };
    } catch (err) {
        logSmtpFailure({ err, config });
        return {
            ok: false,
            status: 502,
            code: "EMAIL_DELIVERY_FAILED",
            message:
                "Unable to deliver verification email right now. Please try again later.",
        };
    }
};

export const buildPasswordResetOtpEmail = ({
    recipientName,
    otp,
    expiresMinutes = 5,
}) => {
    const safeName = escapeHtml(recipientName || "Store Owner");
    const safeOtp = escapeHtml(otp);
    const subject = "Vyapix Password Reset Verification Code";

    const text = [
        `Hi ${recipientName || "Store Owner"},`,
        "",
        "We received a request to reset your Vyapix Store Owner password.",
        `Your 6-digit verification code is: ${otp}`,
        "",
        `This code expires in ${expiresMinutes} minutes and can only be used once.`,
        "If you did not request a password reset, you can safely ignore this email.",
        "",
        "- Vyapix Security",
    ].join("\n");

    const html = `
<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;">
      <tr>
        <td style="padding:24px 28px;border-bottom:3px solid #f97316;">
          <div style="font-size:18px;font-weight:700;color:#0f172a;">Vyapix</div>
          <div style="font-size:12px;color:#64748b;margin-top:2px;">Account Security Verification</div>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
            Hi ${safeName},
          </p>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#334155;">
            Use the 6-digit verification code below to reset your Vyapix Store Owner password:
          </p>
          <div style="margin:0 0 20px;padding:16px;background:#fff7ed;border:1px solid #fed7aa;text-align:center;">
            <span style="font-family:monospace;font-size:28px;font-weight:700;letter-spacing:8px;color:#c2410c;">${safeOtp}</span>
          </div>
          <p style="margin:0 0 10px;font-size:13px;line-height:1.5;color:#475569;">
            This code expires in <strong>${expiresMinutes} minutes</strong> and can be used only once.
          </p>
          <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;">
            If you did not request a password reset, no action is needed and your account remains secure.
          </p>
        </td>
      </tr>
    </table>
  </body>
</html>`.trim();

    return { subject, text, html };
};

const WELCOME_EMAIL_SENT_TTL_MS = 24 * 60 * 60 * 1000;
const WELCOME_EMAIL_MAX_TRACKED = 10000;
const welcomeEmailSentTracker = new Map();

const normalizeBaseOrigin = (rawUrl) => {
    if (typeof rawUrl !== "string") return "";
    const first = rawUrl.split(",")[0]?.trim() || "";
    if (!/^https?:\/\/[^/\s]+/i.test(first)) return "";
    return first.replace(/\/+$/, "");
};

const isLoopbackUrl = (url) =>
    /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(url);

export const resolveFrontendLoginUrl = (req = null, env = process.env) => {
    const envBase = normalizeBaseOrigin(env?.CLIENT_URL);
    const headerOrigin = normalizeBaseOrigin(
        typeof req?.get === "function"
            ? req.get("origin")
            : req?.headers?.origin
    );

    if (
        env?.NODE_ENV === "production" &&
        headerOrigin &&
        !isLoopbackUrl(headerOrigin) &&
        (!envBase || isLoopbackUrl(envBase))
    ) {
        return `${headerOrigin}/login`;
    }

    if (envBase) {
        return `${envBase}/login`;
    }

    if (headerOrigin) {
        return `${headerOrigin}/login`;
    }

    return "";
};

export const buildWelcomeOwnerEmail = ({
    ownerName,
    email,
    shopName,
    loginUrl,
}) => {
    const displayOwner = String(ownerName || "").trim() || "Store Owner";
    const displayEmail = String(email || "").trim();
    const displayShop = String(shopName || "").trim();
    const cleanLoginUrl = String(loginUrl || "").trim();

    const safeOwner = escapeHtml(displayOwner);
    const safeEmail = escapeHtml(displayEmail);
    const safeShop = displayShop ? escapeHtml(displayShop) : "";
    const safeLoginUrl = cleanLoginUrl ? escapeHtml(cleanLoginUrl) : "";

    const subject =
        "Welcome to Vyapix – Your Account Has Been Created Successfully!";

    const textLines = [
        `Hi ${displayOwner},`,
        "",
        "Your Vyapix account has been successfully created.",
        "",
        "You can now manage your billing, inventory, and business operations using Vyapix.",
        "",
        ...(displayShop ? [`Shop Name: ${displayShop}`] : []),
        `Registered Email: ${displayEmail}`,
        ...(cleanLoginUrl ? ["", `Login to Vyapix: ${cleanLoginUrl}`] : []),
        "",
        "Security Notice: If you did not create this account, please contact Vyapix support immediately.",
        "",
        "- Vyapix Team",
    ];
    const text = textLines.join("\n");

    const html = `
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  </head>
  <body style="margin:0;padding:24px 12px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;">
      <tr>
        <td style="padding:24px 28px;border-top:4px solid #f97316;border-bottom:1px solid #e2e8f0;">
          <div style="font-size:20px;font-weight:700;letter-spacing:0.04em;color:#ea580c;">VYAPIX</div>
          <div style="font-size:12px;color:#64748b;margin-top:4px;">Simple billing. Smarter business.</div>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <p style="margin:0 0 14px;font-size:15px;line-height:1.6;font-weight:600;color:#0f172a;">
            Hi ${safeOwner},
          </p>
          <p style="margin:0 0 14px;font-size:14px;line-height:1.6;color:#334155;">
            Your Vyapix account has been successfully created.
          </p>
          <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#475569;">
            Welcome aboard! You can now manage your billing, inventory, and business operations using Vyapix.
          </p>

          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 24px;background:#fff7ed;border:1px solid #fed7aa;">
            <tr>
              <td style="padding:16px 18px;">
                ${
                    safeShop
                        ? `<div style="margin:0 0 10px;">
                    <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#9a3412;">Shop Name</div>
                    <div style="font-size:14px;font-weight:600;color:#0f172a;margin-top:2px;">${safeShop}</div>
                  </div>`
                        : ""
                }
                <div>
                  <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#9a3412;">Registered Email</div>
                  <div style="font-size:14px;font-weight:600;color:#0f172a;margin-top:2px;">${safeEmail}</div>
                </div>
              </td>
            </tr>
          </table>

          ${
              safeLoginUrl
                  ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 0 24px;">
            <tr>
              <td style="background-color:#ea580c;">
                <a href="${safeLoginUrl}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;">
                  Login to Vyapix
                </a>
              </td>
            </tr>
          </table>
          <p style="margin:0 0 20px;font-size:12px;line-height:1.5;color:#64748b;word-break:break-all;">
            Or open this link in your browser: <a href="${safeLoginUrl}" target="_blank" rel="noopener noreferrer" style="color:#ea580c;text-decoration:underline;">${safeLoginUrl}</a>
          </p>`
                  : ""
          }

          <div style="border-top:1px solid #e2e8f0;padding-top:16px;font-size:12px;line-height:1.6;color:#64748b;">
            <strong style="color:#475569;">Security notice:</strong> If you did not create this account, please contact our support team immediately so we can secure your email address.
          </div>
        </td>
      </tr>
    </table>
  </body>
</html>`.trim();

    return { subject, text, html };
};

export const sendOwnerWelcomeEmail = async (
    { ownerId, ownerName, email, shopName, loginUrl, req },
    {
        sendEmailFn = sendTransactionalEmail,
        sentTracker = welcomeEmailSentTracker,
        nowFn = () => Date.now(),
        emailOptions = {},
    } = {}
) => {
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!ownerId || !cleanEmail) {
        return { ok: false, skipped: true, reason: "Missing owner ID or email" };
    }

    const now = nowFn();
    for (const [key, expiresAt] of sentTracker.entries()) {
        if (expiresAt <= now) {
            sentTracker.delete(key);
        }
    }

    const dedupeKey = String(ownerId);
    if (sentTracker.has(dedupeKey)) {
        return {
            ok: false,
            skipped: true,
            reason: "Welcome email already dispatched for this registration",
        };
    }

    if (sentTracker.size >= WELCOME_EMAIL_MAX_TRACKED) {
        const oldestKey = sentTracker.keys().next().value;
        if (oldestKey) sentTracker.delete(oldestKey);
    }
    sentTracker.set(dedupeKey, now + WELCOME_EMAIL_SENT_TTL_MS);

    const resolvedLoginUrl =
        loginUrl !== undefined
            ? String(loginUrl || "").trim()
            : resolveFrontendLoginUrl(req);

    const emailPayload = buildWelcomeOwnerEmail({
        ownerName,
        email: cleanEmail,
        shopName,
        loginUrl: resolvedLoginUrl,
    });

    try {
        return await sendEmailFn(
            {
                to: cleanEmail,
                ...emailPayload,
            },
            emailOptions
        );
    } catch (err) {
        console.error("Account creation welcome email error:", {
            code: err?.code || null,
            message: err?.message || "Unknown email error",
        });
        return {
            ok: false,
            status: 502,
            code: "EMAIL_DELIVERY_FAILED",
            message: "Unable to send confirmation email right now.",
        };
    }
};
