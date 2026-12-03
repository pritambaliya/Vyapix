import crypto from "node:crypto";
import zlib from "node:zlib";

export const CAPTCHA_CHARSET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const IMAGE_WIDTH = 220;
const IMAGE_HEIGHT = 72;

const sampleArc = (cx, cy, rx, ry, startDeg, endDeg, steps = 10) => {
    const segs = [];
    let prevX = cx + rx * Math.cos((startDeg * Math.PI) / 180);
    let prevY = cy + ry * Math.sin((startDeg * Math.PI) / 180);
    for (let i = 1; i <= steps; i += 1) {
        const t = i / steps;
        const rad = ((startDeg + (endDeg - startDeg) * t) * Math.PI) / 180;
        const nx = cx + rx * Math.cos(rad);
        const ny = cy + ry * Math.sin(rad);
        segs.push([prevX, prevY, nx, ny]);
        prevX = nx;
        prevY = ny;
    }
    return segs;
};

const GLYPHS = {
    A: [
        [0.08, 0.95, 0.5, 0.05],
        [0.5, 0.05, 0.92, 0.95],
        [0.24, 0.64, 0.76, 0.64],
    ],
    B: [
        [0.14, 0.06, 0.14, 0.94],
        [0.14, 0.06, 0.54, 0.06],
        ...sampleArc(0.54, 0.27, 0.3, 0.21, -90, 90, 8),
        [0.14, 0.48, 0.56, 0.48],
        ...sampleArc(0.56, 0.71, 0.32, 0.23, -90, 90, 8),
        [0.14, 0.94, 0.56, 0.94],
    ],
    C: [
        ...sampleArc(0.56, 0.5, 0.42, 0.44, -40, -180, 7),
        ...sampleArc(0.56, 0.5, 0.42, 0.44, 180, 42, 7),
    ],
    D: [
        [0.14, 0.06, 0.14, 0.94],
        [0.14, 0.06, 0.48, 0.06],
        ...sampleArc(0.48, 0.5, 0.38, 0.44, -90, 90, 12),
        [0.14, 0.94, 0.48, 0.94],
    ],
    E: [
        [0.16, 0.06, 0.16, 0.94],
        [0.16, 0.06, 0.84, 0.06],
        [0.16, 0.49, 0.72, 0.49],
        [0.16, 0.94, 0.86, 0.94],
    ],
    F: [
        [0.18, 0.06, 0.18, 0.94],
        [0.18, 0.06, 0.84, 0.06],
        [0.18, 0.49, 0.72, 0.49],
    ],
    G: [
        ...sampleArc(0.54, 0.5, 0.42, 0.44, -35, -180, 7),
        ...sampleArc(0.54, 0.5, 0.42, 0.44, 180, 15, 9),
        [0.95, 0.54, 0.56, 0.54],
        [0.95, 0.54, 0.95, 0.92],
    ],
    H: [
        [0.15, 0.06, 0.15, 0.94],
        [0.85, 0.06, 0.85, 0.94],
        [0.15, 0.49, 0.85, 0.49],
    ],
    J: [
        [0.78, 0.06, 0.78, 0.66],
        ...sampleArc(0.46, 0.66, 0.32, 0.28, 0, 175, 10),
        [0.34, 0.06, 0.88, 0.06],
    ],
    K: [
        [0.16, 0.06, 0.16, 0.94],
        [0.84, 0.06, 0.18, 0.54],
        [0.36, 0.41, 0.86, 0.94],
    ],
    L: [
        [0.18, 0.06, 0.18, 0.94],
        [0.18, 0.94, 0.86, 0.94],
    ],
    M: [
        [0.1, 0.94, 0.1, 0.06],
        [0.1, 0.06, 0.5, 0.6],
        [0.5, 0.6, 0.9, 0.06],
        [0.9, 0.06, 0.9, 0.94],
    ],
    N: [
        [0.14, 0.94, 0.14, 0.06],
        [0.14, 0.06, 0.86, 0.94],
        [0.86, 0.94, 0.86, 0.06],
    ],
    P: [
        [0.16, 0.06, 0.16, 0.94],
        [0.16, 0.06, 0.56, 0.06],
        ...sampleArc(0.56, 0.3, 0.3, 0.24, -90, 90, 10),
        [0.16, 0.54, 0.56, 0.54],
    ],
    Q: [
        ...sampleArc(0.5, 0.48, 0.38, 0.42, 0, 360, 16),
        [0.58, 0.66, 0.92, 0.96],
    ],
    R: [
        [0.16, 0.06, 0.16, 0.94],
        [0.16, 0.06, 0.56, 0.06],
        ...sampleArc(0.56, 0.29, 0.3, 0.23, -90, 90, 10),
        [0.16, 0.52, 0.56, 0.52],
        [0.52, 0.52, 0.86, 0.94],
    ],
    S: [
        ...sampleArc(0.52, 0.27, 0.33, 0.21, -20, -245, 10),
        [0.38, 0.46, 0.69, 0.55],
        ...sampleArc(0.5, 0.73, 0.35, 0.21, -55, 155, 10),
    ],
    T: [
        [0.08, 0.06, 0.92, 0.06],
        [0.5, 0.06, 0.5, 0.94],
    ],
    U: [
        [0.14, 0.06, 0.14, 0.64],
        ...sampleArc(0.5, 0.64, 0.36, 0.3, 180, 0, 10),
        [0.86, 0.64, 0.86, 0.06],
    ],
    V: [
        [0.1, 0.06, 0.5, 0.94],
        [0.5, 0.94, 0.9, 0.06],
    ],
    W: [
        [0.06, 0.06, 0.28, 0.94],
        [0.28, 0.94, 0.5, 0.36],
        [0.5, 0.36, 0.72, 0.94],
        [0.72, 0.94, 0.94, 0.06],
    ],
    X: [
        [0.12, 0.06, 0.88, 0.94],
        [0.88, 0.06, 0.12, 0.94],
    ],
    Y: [
        [0.12, 0.06, 0.5, 0.5],
        [0.88, 0.06, 0.5, 0.5],
        [0.5, 0.5, 0.5, 0.94],
    ],
    Z: [
        [0.12, 0.06, 0.88, 0.06],
        [0.88, 0.06, 0.12, 0.94],
        [0.12, 0.94, 0.88, 0.94],
    ],
    2: [
        ...sampleArc(0.5, 0.28, 0.34, 0.22, -165, 25, 10),
        [0.82, 0.38, 0.14, 0.94],
        [0.14, 0.94, 0.88, 0.94],
    ],
    3: [
        ...sampleArc(0.48, 0.27, 0.32, 0.21, -155, 85, 10),
        ...sampleArc(0.48, 0.71, 0.34, 0.23, -85, 160, 10),
    ],
    4: [
        [0.7, 0.94, 0.7, 0.06],
        [0.7, 0.06, 0.12, 0.66],
        [0.12, 0.66, 0.88, 0.66],
    ],
    5: [
        [0.82, 0.06, 0.2, 0.06],
        [0.2, 0.06, 0.18, 0.44],
        ...sampleArc(0.5, 0.67, 0.35, 0.27, -130, 150, 12),
    ],
    6: [
        ...sampleArc(0.54, 0.34, 0.34, 0.28, -35, -180, 8),
        [0.2, 0.34, 0.18, 0.68],
        ...sampleArc(0.51, 0.68, 0.33, 0.26, 0, 360, 14),
    ],
    7: [
        [0.14, 0.06, 0.88, 0.06],
        [0.88, 0.06, 0.36, 0.94],
        [0.34, 0.5, 0.74, 0.5],
    ],
    8: [
        ...sampleArc(0.5, 0.27, 0.28, 0.21, 0, 360, 12),
        ...sampleArc(0.5, 0.71, 0.32, 0.23, 0, 360, 14),
    ],
    9: [
        ...sampleArc(0.48, 0.31, 0.32, 0.25, 0, 360, 14),
        [0.8, 0.31, 0.78, 0.68],
        ...sampleArc(0.46, 0.68, 0.32, 0.26, 0, 150, 8),
    ],
};

const INK_PALETTE = [
    [15, 23, 42],
    [30, 41, 59],
    [194, 65, 12],
    [154, 52, 18],
    [51, 65, 85],
];

const CRC32_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
        let c = n;
        for (let k = 0; k < 8; k += 1) {
            c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        }
        table[n] = c >>> 0;
    }
    return table;
})();

const crc32 = (buffer) => {
    let crc = 0xffffffff;
    for (let i = 0; i < buffer.length; i += 1) {
        crc = CRC32_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
};

const makePngChunk = (type, data) => {
    const typeBuf = Buffer.from(type, "ascii");
    const lenBuf = Buffer.allocUnsafe(4);
    lenBuf.writeUInt32BE(data.length, 0);

    const crcInput = Buffer.concat([typeBuf, data]);
    const crcBuf = Buffer.allocUnsafe(4);
    crcBuf.writeUInt32BE(crc32(crcInput), 0);

    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
};

const encodeRgbaToPng = (rgba, width, height) => {
    const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

    const ihdr = Buffer.allocUnsafe(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8;
    ihdr[9] = 6;
    ihdr[10] = 0;
    ihdr[11] = 0;
    ihdr[12] = 0;

    const stride = width * 4;
    const raw = Buffer.allocUnsafe((stride + 1) * height);
    for (let y = 0; y < height; y += 1) {
        const rowStart = y * (stride + 1);
        raw[rowStart] = 0;
        rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
    }

    const compressed = zlib.deflateSync(raw, { level: 6 });

    return Buffer.concat([
        signature,
        makePngChunk("IHDR", ihdr),
        makePngChunk("IDAT", compressed),
        makePngChunk("IEND", Buffer.alloc(0)),
    ]);
};

const blendPixel = (buf, width, height, x, y, r, g, b, alpha) => {
    if (x < 0 || x >= width || y < 0 || y >= height || alpha <= 0) return;
    const a = Math.min(1, alpha);
    const idx = (y * width + x) * 4;
    const inv = 1 - a;
    buf[idx] = Math.round(buf[idx] * inv + r * a);
    buf[idx + 1] = Math.round(buf[idx + 1] * inv + g * a);
    buf[idx + 2] = Math.round(buf[idx + 2] * inv + b * a);
    buf[idx + 3] = 255;
};

const setForegroundPixel = (buf, width, height, x, y, r, g, b, alpha) => {
    if (x < 0 || x >= width || y < 0 || y >= height || alpha <= 0) return;
    const a255 = Math.min(255, Math.round(alpha * 255));
    const idx = (y * width + x) * 4;
    if (a255 >= buf[idx + 3]) {
        buf[idx] = r;
        buf[idx + 1] = g;
        buf[idx + 2] = b;
        buf[idx + 3] = a255;
    }
};

const drawSegment = (
    buf,
    width,
    height,
    x1,
    y1,
    x2,
    y2,
    radius,
    color,
    opacity = 1,
    unpremultiplied = false
) => {
    const minX = Math.max(0, Math.floor(Math.min(x1, x2) - radius - 2));
    const maxX = Math.min(width - 1, Math.ceil(Math.max(x1, x2) + radius + 2));
    const minY = Math.max(0, Math.floor(Math.min(y1, y2) - radius - 2));
    const maxY = Math.min(
        height - 1,
        Math.ceil(Math.max(y1, y2) + radius + 2)
    );

    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    const paint = unpremultiplied ? setForegroundPixel : blendPixel;

    for (let py = minY; py <= maxY; py += 1) {
        for (let px = minX; px <= maxX; px += 1) {
            let t = 0;
            if (lenSq > 0.0001) {
                t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
            }
            const projX = x1 + t * dx;
            const projY = y1 + t * dy;
            const dist = Math.hypot(px - projX, py - projY);

            if (dist < radius + 0.9) {
                const edge = Math.max(0, Math.min(1, (radius + 0.9 - dist) / 1.35));
                paint(
                    buf,
                    width,
                    height,
                    px,
                    py,
                    color[0],
                    color[1],
                    color[2],
                    edge * opacity
                );
            }
        }
    }
};

const randomFloat = (min, max) =>
    min + (crypto.randomInt(0, 10000) / 10000) * (max - min);

export const generateRandomCaptchaText = (length = crypto.randomInt(5, 7)) => {
    let result = "";
    for (let i = 0; i < length; i += 1) {
        result += CAPTCHA_CHARSET[crypto.randomInt(0, CAPTCHA_CHARSET.length)];
    }
    return result;
};

export const renderCaptchaPng = (text) => {
    const chars = String(text).toUpperCase().split("");
    const rgba = Buffer.allocUnsafe(IMAGE_WIDTH * IMAGE_HEIGHT * 4);

    for (let y = 0; y < IMAGE_HEIGHT; y += 1) {
        const grad = y / (IMAGE_HEIGHT - 1);
        const r = Math.round(252 - grad * 7);
        const g = Math.round(250 - grad * 5);
        const b = Math.round(248 - grad * 2);
        for (let x = 0; x < IMAGE_WIDTH; x += 1) {
            const idx = (y * IMAGE_WIDTH + x) * 4;
            rgba[idx] = r;
            rgba[idx + 1] = g;
            rgba[idx + 2] = b;
            rgba[idx + 3] = 255;
        }
    }

    const bgLineColors = [
        [203, 213, 225],
        [254, 215, 170],
    ];
    for (let i = 0; i < 4; i += 1) {
        const y1 = randomFloat(8, IMAGE_HEIGHT - 8);
        const y2 = randomFloat(8, IMAGE_HEIGHT - 8);
        const col = bgLineColors[i % bgLineColors.length];
        drawSegment(
            rgba,
            IMAGE_WIDTH,
            IMAGE_HEIGHT,
            0,
            y1,
            IMAGE_WIDTH,
            y2,
            0.8,
            col,
            0.55
        );
    }

    const fgLayer = Buffer.alloc(IMAGE_WIDTH * IMAGE_HEIGHT * 4);
    const padX = 16;
    const slotW = (IMAGE_WIDTH - padX * 2) / chars.length;

    chars.forEach((ch, idx) => {
        const strokes = GLYPHS[ch];
        if (!strokes) return;

        const charW = Math.min(24, slotW * 0.68);
        const charH = randomFloat(32, 37);
        const centerX = padX + idx * slotW + slotW / 2 + randomFloat(-2, 2);
        const centerY = IMAGE_HEIGHT / 2 + randomFloat(-4, 4);
        const angle = randomFloat(-0.26, 0.26);
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const color = INK_PALETTE[crypto.randomInt(0, INK_PALETTE.length)];

        for (const [nx1, ny1, nx2, ny2] of strokes) {
            const lx1 = (nx1 - 0.5) * charW;
            const ly1 = (ny1 - 0.5) * charH;
            const lx2 = (nx2 - 0.5) * charW;
            const ly2 = (ny2 - 0.5) * charH;

            const rx1 = centerX + lx1 * cosA - ly1 * sinA;
            const ry1 = centerY + lx1 * sinA + ly1 * cosA;
            const rx2 = centerX + lx2 * cosA - ly2 * sinA;
            const ry2 = centerY + lx2 * sinA + ly2 * cosA;

            drawSegment(
                fgLayer,
                IMAGE_WIDTH,
                IMAGE_HEIGHT,
                rx1,
                ry1,
                rx2,
                ry2,
                2.0,
                color,
                1,
                true
            );
        }
    });

    const wavePhase = randomFloat(0, Math.PI * 2);
    const waveFreq = randomFloat(0.045, 0.065);
    const waveAmp = 2.0;

    for (let y = 0; y < IMAGE_HEIGHT; y += 1) {
        for (let x = 0; x < IMAGE_WIDTH; x += 1) {
            const srcY = Math.round(y + Math.sin(x * waveFreq + wavePhase) * waveAmp);
            if (srcY < 0 || srcY >= IMAGE_HEIGHT) continue;
            const sIdx = (srcY * IMAGE_WIDTH + x) * 4;
            const fgAlpha = fgLayer[sIdx + 3] / 255;
            if (fgAlpha > 0) {
                blendPixel(
                    rgba,
                    IMAGE_WIDTH,
                    IMAGE_HEIGHT,
                    x,
                    y,
                    fgLayer[sIdx],
                    fgLayer[sIdx + 1],
                    fgLayer[sIdx + 2],
                    fgAlpha
                );
            }
        }
    }

    for (let i = 0; i < 3; i += 1) {
        const sx = randomFloat(0, IMAGE_WIDTH * 0.35);
        const sy = randomFloat(10, IMAGE_HEIGHT - 10);
        const ex = randomFloat(IMAGE_WIDTH * 0.65, IMAGE_WIDTH);
        const ey = randomFloat(10, IMAGE_HEIGHT - 10);
        const col = i === 1 ? [249, 115, 22] : [148, 163, 184];
        drawSegment(
            rgba,
            IMAGE_WIDTH,
            IMAGE_HEIGHT,
            sx,
            sy,
            ex,
            ey,
            0.7,
            col,
            0.42
        );
    }

    for (let i = 0; i < 110; i += 1) {
        const nx = crypto.randomInt(2, IMAGE_WIDTH - 2);
        const ny = crypto.randomInt(2, IMAGE_HEIGHT - 2);
        const col = i % 5 === 0 ? [249, 115, 22] : [148, 163, 184];
        blendPixel(rgba, IMAGE_WIDTH, IMAGE_HEIGHT, nx, ny, col[0], col[1], col[2], 0.55);
    }

    return encodeRgbaToPng(rgba, IMAGE_WIDTH, IMAGE_HEIGHT);
};
