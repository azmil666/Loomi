import { roundRectPath } from "../helpers";
import { ChromeInsets, FrameRenderer, MockupOptions, Rect } from "../types";

const BEZEL_SIDE = 18;
const BEZEL_VERTICAL = 20;

export const iphoneFrame: FrameRenderer = {
    getChromeInsets(_opts: MockupOptions, scale: number): ChromeInsets {
        return {
            top: BEZEL_VERTICAL * scale,
            right: BEZEL_SIDE * scale,
            bottom: BEZEL_VERTICAL * scale,
            left: BEZEL_SIDE * scale,
        };
    },

    getScreenRadius(opts: MockupOptions, scale: number): number {
        return Math.max(16 * scale, opts.radius * scale * 0.85);
    },

    getOuterRadius(opts: MockupOptions, scale: number): number {
        const screenR = Math.max(16 * scale, opts.radius * scale * 0.85);
        return screenR + BEZEL_SIDE * scale;
    },

    draw(
        ctx: CanvasRenderingContext2D,
        frameRect: Rect,
        screenRect: Rect,
        opts: MockupOptions,
        scale: number
    ): void {
        const isDark = opts.theme === "dark";
        const outerR = this.getOuterRadius!(opts, scale);
        const screenR = this.getScreenRadius!(opts, scale);

        // Chassis body
        ctx.fillStyle = isDark ? "#18181b" : "#e4e4e7";
        ctx.fillRect(frameRect.x, frameRect.y, frameRect.w, frameRect.h);

        // Inner bezel highlight
        ctx.save();
        roundRectPath(
            ctx,
            frameRect.x + 2 * scale,
            frameRect.y + 2 * scale,
            frameRect.w - 4 * scale,
            frameRect.h - 4 * scale,
            Math.max(0, outerR - 2 * scale)
        );
        ctx.lineWidth = Math.max(1, 2 * scale);
        ctx.strokeStyle = isDark
            ? "rgba(255,255,255,0.12)"
            : "rgba(255,255,255,0.7)";
        ctx.stroke();
        ctx.restore();

        // Screen recess border
        ctx.save();
        roundRectPath(
            ctx,
            screenRect.x - 1 * scale,
            screenRect.y - 1 * scale,
            screenRect.w + 2 * scale,
            screenRect.h + 2 * scale,
            screenR + 1 * scale
        );
        ctx.fillStyle = "#09090b";
        ctx.fill();
        ctx.restore();
    },

    drawOverlay(
        ctx: CanvasRenderingContext2D,
        _frameRect: Rect,
        screenRect: Rect,
        _opts: MockupOptions,
        scale: number
    ): void {
        // Dynamic Island centered near top of screen
        const islandW = Math.min(screenRect.w * 0.3, 126 * scale);
        const islandH = Math.max(12 * scale, islandW * 0.28);
        const islandX = screenRect.x + (screenRect.w - islandW) / 2;
        const islandY =
            screenRect.y + Math.max(10 * scale, screenRect.h * 0.016);

        ctx.save();
        roundRectPath(ctx, islandX, islandY, islandW, islandH, islandH / 2);
        ctx.fillStyle = "#09090b";
        ctx.fill();

        ctx.lineWidth = Math.max(0.75, 1 * scale);
        ctx.strokeStyle = "rgba(255,255,255,0.08)";
        ctx.stroke();

        // Subtle camera lens dot
        const lensR = Math.max(2 * scale, islandH * 0.18);
        ctx.beginPath();
        ctx.arc(
            islandX + islandW - islandH * 0.55,
            islandY + islandH / 2,
            lensR,
            0,
            Math.PI * 2
        );
        ctx.fillStyle = "#1e293b";
        ctx.fill();
        ctx.restore();
    },
};
