import validator from "validator";
import { AD_PLACEMENTS } from "../../models/admin/advertisement.model.js";

const IST_OFFSET_MS = 330 * 60 * 1000;

export const getIstDateKey = (date = new Date()) => {
    const shifted = new Date(new Date(date).getTime() + IST_OFFSET_MS);
    return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}-${String(shifted.getUTCDate()).padStart(2, "0")}`;
};

export const sanitizePlainText = (value = "", maxLen = 500) => {
    if (typeof value !== "string") return "";
    return value
        .replace(/[\u0000-\u001F\u007F]/g, " ")
        .replace(/[<>]/g, "")
        .trim()
        .slice(0, maxLen);
};

export const validateHttpUrl = (value) => {
    if (typeof value !== "string") return "";
    const trimmed = value.trim();
    if (!trimmed) return "";
    const valid = validator.isURL(trimmed, {
        protocols: ["http", "https"],
        require_protocol: true,
        require_valid_protocol: true,
        allow_underscores: true,
    });
    return valid ? trimmed : "";
};

export const parseBooleanInput = (value, fallback = false) => {
    if (typeof value === "boolean") return value;
    if (typeof value === "string") {
        const lower = value.trim().toLowerCase();
        if (lower === "true" || lower === "1") return true;
        if (lower === "false" || lower === "0") return false;
    }
    return fallback;
};

export const normalizePlacementsInput = (rawPlacements) => {
    let list = rawPlacements;
    if (typeof rawPlacements === "string") {
        try {
            const parsed = JSON.parse(rawPlacements);
            list = Array.isArray(parsed) ? parsed : rawPlacements.split(",");
        } catch {
            list = rawPlacements.split(",");
        }
    }
    if (!Array.isArray(list)) return [];
    const unique = new Set();
    for (const item of list) {
        const clean = String(item || "").trim();
        if (AD_PLACEMENTS.includes(clean)) {
            unique.add(clean);
        }
    }
    return Array.from(unique);
};

export const parseStartDate = (rawDate) => {
    if (!rawDate) return null;
    const str = String(rawDate).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
        const [y, m, d] = str.split("-").map(Number);
        return new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0) - IST_OFFSET_MS);
    }
    const parsed = new Date(str);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const parseExpiryDate = (rawDate) => {
    if (!rawDate) return null;
    const str = String(rawDate).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
        const [y, m, d] = str.split("-").map(Number);
        return new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999) - IST_OFFSET_MS);
    }
    const parsed = new Date(str);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const validatePublisherId = (value = "") => {
    const trimmed = String(value || "").trim();
    if (!trimmed) return "";
    return /^ca-pub-\d{16}$/.test(trimmed) ? trimmed : null;
};

export const validateAdSlotId = (value = "") => {
    const trimmed = String(value || "").trim();
    if (!trimmed) return "";
    return /^\d{8,14}$/.test(trimmed) ? trimmed : null;
};
