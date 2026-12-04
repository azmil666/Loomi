import { BackgroundConfig } from "./types";

export interface GradientPreset {
    id: string;
    name: string;
    from: string;
    to: string;
    angle: number;
}

export const GRADIENT_PRESETS: GradientPreset[] = [
    { id: "sunset", name: "Sunset", from: "#ff6b6b", to: "#5f27cd", angle: 135 },
    { id: "ocean", name: "Ocean", from: "#0ea5e9", to: "#1e3a8a", angle: 135 },
    { id: "midnight", name: "Midnight", from: "#18181b", to: "#09090b", angle: 160 },
    { id: "aurora", name: "Aurora", from: "#10b981", to: "#3b82f6", angle: 120 },
    { id: "candy", name: "Candy", from: "#ec4899", to: "#8b5cf6", angle: 135 },
    { id: "ember", name: "Ember", from: "#f97316", to: "#be123c", angle: 135 },
    { id: "sand", name: "Warm Sand", from: "#fde68a", to: "#fca5a5", angle: 145 },
    { id: "slate", name: "Slate", from: "#475569", to: "#0f172a", angle: 135 },
];

export function getGradientPreset(presetId: string): GradientPreset {
    return (
        GRADIENT_PRESETS.find((p) => p.id === presetId) ?? GRADIENT_PRESETS[0]
    );
}

export function resolveOpaqueFallbackColor(bg: BackgroundConfig): string {
    if (bg.type === "solid") return bg.color;
    if (bg.type === "gradient") return bg.from;
    if (bg.type === "preset") return getGradientPreset(bg.presetId).from;
    return "#ffffff";
}

function drawLinearGradient(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    from: string,
    to: string,
    angleDeg: number
): void {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    const cx = w / 2;
    const cy = h / 2;
    const halfLen =
        (Math.abs(w * Math.cos(rad)) + Math.abs(h * Math.sin(rad))) / 2;
    const dx = Math.cos(rad) * halfLen;
    const dy = Math.sin(rad) * halfLen;

    const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
    grad.addColorStop(0, from);
    grad.addColorStop(1, to);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
}

export function drawCheckerboard(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    scale: number
): void {
    const cell = Math.max(8, Math.round(12 * scale));
    ctx.fillStyle = "#171717";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#262626";
    for (let y = 0; y < h; y += cell) {
        const rowOffset = Math.floor(y / cell) % 2;
        for (let x = rowOffset * cell; x < w; x += cell * 2) {
            ctx.fillRect(x, y, cell, cell);
        }
    }
}

export function drawBackground(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    bg: BackgroundConfig,
    scale: number,
    isPreview: boolean
): void {
    if (bg.type === "transparent") {
        ctx.clearRect(0, 0, w, h);
        if (isPreview) {
            drawCheckerboard(ctx, w, h, scale);
        }
        return;
    }

    if (bg.type === "solid") {
        ctx.fillStyle = bg.color;
        ctx.fillRect(0, 0, w, h);
        return;
    }

    if (bg.type === "preset") {
        const preset = getGradientPreset(bg.presetId);
        drawLinearGradient(ctx, w, h, preset.from, preset.to, preset.angle);
        return;
    }

    drawLinearGradient(ctx, w, h, bg.from, bg.to, bg.angle);
}

/**
 * Deterministic PRNG (Mulberry32) so grain is identical across renders.
 */
function mulberry32(seed: number): () => number {
    let a = seed >>> 0;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

let cachedGrainTile: HTMLCanvasElement | null = null;

function getGrainTile(): HTMLCanvasElement | null {
    if (typeof document === "undefined") return null;
    if (cachedGrainTile) return cachedGrainTile;

    const size = 128;
    const tile = document.createElement("canvas");
    tile.width = size;
    tile.height = size;
    const tCtx = tile.getContext("2d");
    if (!tCtx) return null;

    const imgData = tCtx.createImageData(size, size);
    const data = imgData.data;
    const rand = mulberry32(0x9e3779b9);

    for (let i = 0; i < data.length; i += 4) {
        const v = Math.floor(rand() * 256);
        data[i] = v;
        data[i + 1] = v;
        data[i + 2] = v;
        data[i + 3] = 255;
    }
    tCtx.putImageData(imgData, 0, 0);
    cachedGrainTile = tile;
    return tile;
}

export function drawGrain(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    grain: number
): void {
    const clamped = Math.max(0, Math.min(100, grain));
    if (clamped <= 0) return;

    const tile = getGrainTile();
    if (!tile) return;

    const pattern = ctx.createPattern(tile, "repeat");
    if (!pattern) return;

    ctx.save();
    ctx.globalAlpha = (clamped / 100) * 0.14;
    ctx.globalCompositeOperation = "overlay";
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
}
