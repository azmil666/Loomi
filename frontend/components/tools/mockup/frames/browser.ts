import { roundRectPath, SYSTEM_FONT_STACK } from "../helpers";
import { ChromeInsets, FrameRenderer, MockupOptions, Rect } from "../types";

const TRAFFIC_LIGHTS = ["#ff5f57", "#febc2e", "#28c840"];

export const browserFrame: FrameRenderer = {
    getChromeInsets(opts: MockupOptions, scale: number): ChromeInsets {
        const top = (opts.hideUrlBar ? 38 : 48) * scale;
        return { top, right: 0, bottom: 0, left: 0 };
    },

    getOuterRadius(opts: MockupOptions, scale: number): number {
        return Math.max(0, opts.radius * scale);
    },

    getScreenRadius(): number {
        return 0;
    },

    draw(
        ctx: CanvasRenderingContext2D,
        frameRect: Rect,
        screenRect: Rect,
        opts: MockupOptions,
        scale: number
    ): void {
        const isDark = opts.theme === "dark";
        const barH = screenRect.y - frameRect.y;

        ctx.fillStyle = isDark ? "#1c1c1e" : "#f4f4f5";
        ctx.fillRect(frameRect.x, frameRect.y, frameRect.w, barH);

        // Subtle bottom divider
        ctx.fillStyle = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
        ctx.fillRect(
            frameRect.x,
            frameRect.y + barH - Math.max(1, scale),
            frameRect.w,
            Math.max(1, scale)
        );

        // Traffic lights
        const dotR = 6 * scale;
        const dotY = frameRect.y + barH / 2;
        const startX = frameRect.x + 18 * scale;
        const gap = 20 * scale;

        for (let i = 0; i < TRAFFIC_LIGHTS.length; i++) {
            ctx.beginPath();
            ctx.arc(startX + i * gap, dotY, dotR, 0, Math.PI * 2);
            ctx.fillStyle = TRAFFIC_LIGHTS[i];
            ctx.fill();
        }

        // Optional URL bar
        if (!opts.hideUrlBar && frameRect.w > 180 * scale) {
            const pillW = Math.min(frameRect.w * 0.52, 460 * scale);
            const pillH = 26 * scale;
            const pillX = frameRect.x + (frameRect.w - pillW) / 2;
            const pillY = frameRect.y + (barH - pillH) / 2;

            ctx.save();
            roundRectPath(ctx, pillX, pillY, pillW, pillH, 7 * scale);
            ctx.fillStyle = isDark ? "#2c2c2e" : "#e4e4e7";
            ctx.fill();
            ctx.clip();

            const url = opts.urlText.trim() || "loomi.app";
            ctx.fillStyle = isDark ? "#d4d4d8" : "#52525b";
            ctx.font = `500 ${12 * scale}px ${SYSTEM_FONT_STACK}`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(url, pillX + pillW / 2, pillY + pillH / 2 + 0.5 * scale);
            ctx.restore();
        }
    },

    drawOverlay(
        ctx: CanvasRenderingContext2D,
        frameRect: Rect,
        _screenRect: Rect,
        opts: MockupOptions,
        scale: number
    ): void {
        const isDark = opts.theme === "dark";
        const outerR = Math.max(0, opts.radius * scale);
        ctx.save();
        roundRectPath(
            ctx,
            frameRect.x,
            frameRect.y,
            frameRect.w,
            frameRect.h,
            outerR
        );
        ctx.lineWidth = Math.max(1, 1.5 * scale);
        ctx.strokeStyle = isDark
            ? "rgba(255,255,255,0.12)"
            : "rgba(0,0,0,0.08)";
        ctx.stroke();
        ctx.restore();
    },
};
