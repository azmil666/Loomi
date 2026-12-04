import { roundRectPath, SYSTEM_FONT_STACK } from "../helpers";
import { ChromeInsets, FrameRenderer, MockupOptions, Rect } from "../types";

const TRAFFIC_LIGHTS = ["#ff5f57", "#febc2e", "#28c840"];

export const macosFrame: FrameRenderer = {
    getChromeInsets(_opts: MockupOptions, scale: number): ChromeInsets {
        return { top: 38 * scale, right: 0, bottom: 0, left: 0 };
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

        ctx.fillStyle = isDark ? "#262629" : "#ececef";
        ctx.fillRect(frameRect.x, frameRect.y, frameRect.w, barH);

        ctx.fillStyle = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)";
        ctx.fillRect(
            frameRect.x,
            frameRect.y + barH - Math.max(1, scale),
            frameRect.w,
            Math.max(1, scale)
        );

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

        const title = opts.titleText.trim();
        if (title && frameRect.w > 160 * scale) {
            ctx.save();
            ctx.fillStyle = isDark ? "#a1a1aa" : "#52525b";
            ctx.font = `500 ${13 * scale}px ${SYSTEM_FONT_STACK}`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(
                title,
                frameRect.x + frameRect.w / 2,
                frameRect.y + barH / 2 + 0.5 * scale,
                Math.max(40, frameRect.w - 160 * scale)
            );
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
