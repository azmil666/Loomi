import { Rect } from "./types";

export const SYSTEM_FONT_STACK =
    '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

export const MONO_FONT_STACK =
    'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", monospace';

export const MAX_EXPORT_SIDE = 16000;
export const MAX_EXPORT_PIXELS = 100_000_000;

export type CornerRadii = number | [number, number, number, number];

/**
 * Draws a rounded rectangle path without relying on ctx.roundRect.
 */
export function roundRectPath(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    radii: CornerRadii
): void {
    const [tlRaw, trRaw, brRaw, blRaw] = Array.isArray(radii)
        ? radii
        : [radii, radii, radii, radii];

    const maxR = Math.max(0, Math.min(w, h) / 2);
    const tl = Math.min(Math.max(0, tlRaw), maxR);
    const tr = Math.min(Math.max(0, trRaw), maxR);
    const br = Math.min(Math.max(0, brRaw), maxR);
    const bl = Math.min(Math.max(0, blRaw), maxR);

    ctx.beginPath();
    ctx.moveTo(x + tl, y);
    ctx.lineTo(x + w - tr, y);
    if (tr > 0) {
        ctx.quadraticCurveTo(x + w, y, x + w, y + tr);
    } else {
        ctx.lineTo(x + w, y);
    }
    ctx.lineTo(x + w, y + h - br);
    if (br > 0) {
        ctx.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
    } else {
        ctx.lineTo(x + w, y + h);
    }
    ctx.lineTo(x + bl, y + h);
    if (bl > 0) {
        ctx.quadraticCurveTo(x, y + h, x, y + h - bl);
    } else {
        ctx.lineTo(x, y + h);
    }
    ctx.lineTo(x, y + tl);
    if (tl > 0) {
        ctx.quadraticCurveTo(x, y, x + tl, y);
    } else {
        ctx.lineTo(x, y);
    }
    ctx.closePath();
}

export function hexToRgba(hex: string, alpha: number): string {
    const clean = hex.replace("#", "").trim();
    const clampedAlpha = Math.max(0, Math.min(1, alpha));
    if (clean.length === 3) {
        const r = parseInt(clean[0] + clean[0], 16);
        const g = parseInt(clean[1] + clean[1], 16);
        const b = parseInt(clean[2] + clean[2], 16);
        if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
            return `rgba(${r}, ${g}, ${b}, ${clampedAlpha})`;
        }
    }
    if (clean.length === 6) {
        const r = parseInt(clean.slice(0, 2), 16);
        const g = parseInt(clean.slice(2, 4), 16);
        const b = parseInt(clean.slice(4, 6), 16);
        if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
            return `rgba(${r}, ${g}, ${b}, ${clampedAlpha})`;
        }
    }
    return `rgba(0, 0, 0, ${clampedAlpha})`;
}

export type DrawableImage = HTMLImageElement | ImageBitmap | HTMLCanvasElement;

export function getDrawableSize(image: DrawableImage): { w: number; h: number } {
    if ("naturalWidth" in image) {
        return { w: image.naturalWidth || image.width, h: image.naturalHeight || image.height };
    }
    return { w: image.width, h: image.height };
}

/**
 * Draws an image into targetRect with high-quality smoothing and stepped
 * halving when downscaling by more than 2x to prevent aliasing.
 */
export function drawImageStepped(
    ctx: CanvasRenderingContext2D,
    image: DrawableImage,
    targetRect: Rect
): void {
    const { w: srcW, h: srcH } = getDrawableSize(image);
    if (srcW <= 0 || srcH <= 0 || targetRect.w <= 0 || targetRect.h <= 0) {
        return;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";

    const needsStep =
        typeof document !== "undefined" &&
        (srcW / targetRect.w > 2 || srcH / targetRect.h > 2);

    if (!needsStep) {
        ctx.drawImage(image, targetRect.x, targetRect.y, targetRect.w, targetRect.h);
        return;
    }

    let currentSource: DrawableImage = image;
    let curW = srcW;
    let curH = srcH;

    while (curW * 0.5 > targetRect.w && curH * 0.5 > targetRect.h) {
        const nextW = Math.max(1, Math.floor(curW * 0.5));
        const nextH = Math.max(1, Math.floor(curH * 0.5));
        const stepCanvas = document.createElement("canvas");
        stepCanvas.width = nextW;
        stepCanvas.height = nextH;
        const stepCtx = stepCanvas.getContext("2d");
        if (!stepCtx) {
            break;
        }
        stepCtx.imageSmoothingEnabled = true;
        stepCtx.imageSmoothingQuality = "high";
        stepCtx.drawImage(currentSource, 0, 0, nextW, nextH);
        currentSource = stepCanvas;
        curW = nextW;
        curH = nextH;
    }

    ctx.drawImage(currentSource, targetRect.x, targetRect.y, targetRect.w, targetRect.h);
}
