import { CELL_ASPECT, DitherMode, MAX_ASCII_WIDTH, MIN_ASCII_WIDTH } from "./constants";

const BAYER_4X4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
];

export function clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
}

export function clamp01(value: number): number {
    return value < 0 ? 0 : value > 1 ? 1 : value;
}

export function computeGridDimensions(
    srcWidth: number,
    srcHeight: number,
    requestedWidth: number
): { cols: number; rows: number; cellAspect: number } {
    const cols = clamp(Math.round(requestedWidth), MIN_ASCII_WIDTH, MAX_ASCII_WIDTH);
    const rows = Math.max(1, Math.round((srcHeight / srcWidth) * cols * CELL_ASPECT));
    return { cols, rows, cellAspect: CELL_ASPECT };
}

export function supersampleAverage2x(
    rgb2x: Uint8Array | Buffer,
    cols: number,
    rows: number
): Uint8Array {
    const out = new Uint8Array(cols * rows * 3);
    const srcStride = cols * 2 * 3;

    for (let y = 0; y < rows; y++) {
        const y2 = y * 2;
        const row0 = y2 * srcStride;
        const row1 = (y2 + 1) * srcStride;
        for (let x = 0; x < cols; x++) {
            const xOff = x * 2 * 3;
            const i00 = row0 + xOff;
            const i01 = i00 + 3;
            const i10 = row1 + xOff;
            const i11 = i10 + 3;
            const outIdx = (y * cols + x) * 3;

            out[outIdx] = Math.round((rgb2x[i00] + rgb2x[i01] + rgb2x[i10] + rgb2x[i11]) / 4);
            out[outIdx + 1] = Math.round(
                (rgb2x[i00 + 1] + rgb2x[i01 + 1] + rgb2x[i10 + 1] + rgb2x[i11 + 1]) / 4
            );
            out[outIdx + 2] = Math.round(
                (rgb2x[i00 + 2] + rgb2x[i01 + 2] + rgb2x[i10 + 2] + rgb2x[i11 + 2]) / 4
            );
        }
    }

    return out;
}

export function srgbToLinear(byteVal: number): number {
    const u = byteVal / 255;
    return u <= 0.04045 ? u / 12.92 : Math.pow((u + 0.055) / 1.055, 2.4);
}

export function linearToSrgb(linearVal: number): number {
    const c = clamp01(linearVal);
    return c <= 0.0031308
        ? 12.92 * c
        : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

export function rgbBufferToLuminance(rgb: Uint8Array, cellCount: number): Float32Array {
    const lum = new Float32Array(cellCount);
    for (let i = 0; i < cellCount; i++) {
        const off = i * 3;
        const rLin = srgbToLinear(rgb[off]);
        const gLin = srgbToLinear(rgb[off + 1]);
        const bLin = srgbToLinear(rgb[off + 2]);
        const yLin = 0.2126 * rLin + 0.7152 * gLin + 0.0722 * bLin;
        lum[i] = linearToSrgb(yLin);
    }
    return lum;
}

export function applyAutoLevels(
    lum: Float32Array,
    lowPct = 0.01,
    highPct = 0.99
): Float32Array {
    if (lum.length === 0) return lum;
    const sorted = Float32Array.from(lum).sort();
    const lowIdx = Math.floor((sorted.length - 1) * lowPct);
    const highIdx = Math.ceil((sorted.length - 1) * highPct);
    const low = sorted[lowIdx];
    const high = sorted[highIdx];
    const span = high - low;
    if (span <= 1e-5) {
        return Float32Array.from(lum);
    }

    const out = new Float32Array(lum.length);
    for (let i = 0; i < lum.length; i++) {
        out[i] = clamp01((lum[i] - low) / span);
    }
    return out;
}

export function applyToneControls(
    lum: Float32Array,
    contrast: number,
    brightness: number,
    gamma: number
): Float32Array {
    const out = new Float32Array(lum.length);
    const invGamma = 1 / gamma;
    for (let i = 0; i < lum.length; i++) {
        let v = lum[i];
        if (Math.abs(contrast - 1.0) > 1e-6) {
            v = 0.5 + (v - 0.5) * contrast;
        }
        if (Math.abs(brightness) > 1e-6) {
            v = v + brightness;
        }
        v = clamp01(v);
        if (Math.abs(gamma - 1.0) > 1e-6) {
            v = Math.pow(v, invGamma);
        }
        out[i] = clamp01(v);
    }
    return out;
}

export function applyUnsharpMask(
    lum: Float32Array,
    cols: number,
    rows: number,
    sharpen: number
): Float32Array {
    if (sharpen <= 0) return lum;
    const amount = (sharpen / 100) * 1.5;
    const out = new Float32Array(lum.length);

    for (let y = 0; y < rows; y++) {
        const ym = Math.max(0, y - 1);
        const yp = Math.min(rows - 1, y + 1);
        for (let x = 0; x < cols; x++) {
            const xm = Math.max(0, x - 1);
            const xp = Math.min(cols - 1, x + 1);
            const blur =
                (lum[ym * cols + xm] +
                    2 * lum[ym * cols + x] +
                    lum[ym * cols + xp] +
                    2 * lum[y * cols + xm] +
                    4 * lum[y * cols + x] +
                    2 * lum[y * cols + xp] +
                    lum[yp * cols + xm] +
                    2 * lum[yp * cols + x] +
                    lum[yp * cols + xp]) /
                16;
            const center = lum[y * cols + x];
            out[y * cols + x] = clamp01(center + amount * (center - blur));
        }
    }

    return out;
}

export function applySobelEdges(
    lum: Float32Array,
    cols: number,
    rows: number,
    edgeStrength: number
): Float32Array {
    if (edgeStrength <= 0) return lum;
    const weight = clamp(edgeStrength, 0, 100) / 100;
    const out = new Float32Array(lum.length);

    for (let y = 0; y < rows; y++) {
        const ym = Math.max(0, y - 1);
        const yp = Math.min(rows - 1, y + 1);
        for (let x = 0; x < cols; x++) {
            const xm = Math.max(0, x - 1);
            const xp = Math.min(cols - 1, x + 1);

            const a = lum[ym * cols + xm];
            const b = lum[ym * cols + x];
            const c = lum[ym * cols + xp];
            const d = lum[y * cols + xm];
            const f = lum[y * cols + xp];
            const g = lum[yp * cols + xm];
            const h = lum[yp * cols + x];
            const k = lum[yp * cols + xp];

            const gx = -a + c - 2 * d + 2 * f - g + k;
            const gy = -a - 2 * b - c + g + 2 * h + k;
            const mag = clamp01(Math.sqrt(gx * gx + gy * gy) * 0.5);

            const base = lum[y * cols + x];
            out[y * cols + x] = clamp01(base * (1 - weight) + mag * weight);
        }
    }

    return out;
}

export function quantizeToAscii(
    lum: Float32Array,
    cols: number,
    rows: number,
    ramp: string,
    dither: DitherMode,
    flipMapping: boolean
): string {
    const levels = ramp.length;
    const maxIdx = levels - 1;
    const work = new Float32Array(lum.length);

    for (let i = 0; i < lum.length; i++) {
        work[i] = flipMapping ? 1 - lum[i] : lum[i];
    }

    const lines: string[] = new Array(rows);

    if (dither === "floyd") {
        for (let y = 0; y < rows; y++) {
            let line = "";
            for (let x = 0; x < cols; x++) {
                const idx = y * cols + x;
                const oldVal = clamp01(work[idx]);
                const qIdx = Math.round(oldVal * maxIdx);
                const newVal = qIdx / maxIdx;
                const err = oldVal - newVal;
                line += ramp[qIdx];

                if (x + 1 < cols) work[idx + 1] += err * (7 / 16);
                if (y + 1 < rows) {
                    const nextRow = (y + 1) * cols;
                    if (x - 1 >= 0) work[nextRow + x - 1] += err * (3 / 16);
                    work[nextRow + x] += err * (5 / 16);
                    if (x + 1 < cols) work[nextRow + x + 1] += err * (1 / 16);
                }
            }
            lines[y] = line;
        }
        return lines.join("\n");
    }

    if (dither === "bayer") {
        for (let y = 0; y < rows; y++) {
            let line = "";
            const bRow = BAYER_4X4[y & 3];
            for (let x = 0; x < cols; x++) {
                const threshold = (bRow[x & 3] / 16 - 0.5) / maxIdx;
                const val = clamp01(work[y * cols + x] + threshold);
                const qIdx = Math.round(val * maxIdx);
                line += ramp[qIdx];
            }
            lines[y] = line;
        }
        return lines.join("\n");
    }

    for (let y = 0; y < rows; y++) {
        let line = "";
        const rowOffset = y * cols;
        for (let x = 0; x < cols; x++) {
            const val = clamp01(work[rowOffset + x]);
            const qIdx = Math.round(val * maxIdx);
            line += ramp[qIdx];
        }
        lines[y] = line;
    }

    return lines.join("\n");
}
