import { drawBackground, drawGrain } from "./backgrounds";
import { getFrameRenderer } from "./frames";
import {
    DrawableImage,
    drawImageStepped,
    getDrawableSize,
    hexToRgba,
    roundRectPath,
} from "./helpers";
import { computeLayout } from "./layout";
import { MockupLayout, MockupOptions, Rect } from "./types";

export interface RenderOptions {
    isPreview?: boolean;
}

function drawShadow(
    ctx: CanvasRenderingContext2D,
    frameRect: Rect,
    outerRadius: number,
    options: MockupOptions,
    scale: number
): void {
    const { blur, offsetY, opacity, color } = options.shadow;
    if (opacity <= 0 || (blur <= 0 && offsetY === 0)) {
        return;
    }

    const offscreenOffset = 100_000;

    ctx.save();
    ctx.shadowColor = hexToRgba(color, opacity);
    ctx.shadowBlur = Math.max(0, blur * scale);
    ctx.shadowOffsetX = offscreenOffset;
    ctx.shadowOffsetY = offsetY * scale;
    ctx.fillStyle = "#000000";

    roundRectPath(
        ctx,
        frameRect.x - offscreenOffset,
        frameRect.y,
        frameRect.w,
        frameRect.h,
        outerRadius
    );
    ctx.fill();
    ctx.restore();
}

export function renderMockup(
    ctx: CanvasRenderingContext2D,
    image: DrawableImage,
    options: MockupOptions,
    exportScale = 1,
    renderOpts: RenderOptions = {}
): MockupLayout {
    const { w: imgW, h: imgH } = getDrawableSize(image);
    const layout = computeLayout(imgW, imgH, options, exportScale);
    const { canvasW, canvasH, frameRect, screenRect, imageRect, effectiveScale } =
        layout;

    const frameRenderer = getFrameRenderer(options.frame);
    const outerRadius = frameRenderer.getOuterRadius
        ? frameRenderer.getOuterRadius(options, effectiveScale)
        : Math.max(0, options.radius * effectiveScale);
    const screenRadius = frameRenderer.getScreenRadius
        ? frameRenderer.getScreenRadius(options, effectiveScale)
        : 0;

    // 1. Background
    drawBackground(
        ctx,
        canvasW,
        canvasH,
        options.background,
        effectiveScale,
        Boolean(renderOpts.isPreview)
    );

    // 2. Shadow
    drawShadow(ctx, frameRect, outerRadius, options, effectiveScale);

    // 3. Clip frame shape -> 4. Frame chrome -> 5. Draw image into screenRect
    ctx.save();
    roundRectPath(
        ctx,
        frameRect.x,
        frameRect.y,
        frameRect.w,
        frameRect.h,
        outerRadius
    );
    ctx.clip();

    frameRenderer.draw(ctx, frameRect, screenRect, options, effectiveScale);

    ctx.save();
    if (screenRadius > 0) {
        roundRectPath(
            ctx,
            screenRect.x,
            screenRect.y,
            screenRect.w,
            screenRect.h,
            screenRadius
        );
    } else {
        ctx.beginPath();
        ctx.rect(screenRect.x, screenRect.y, screenRect.w, screenRect.h);
    }
    ctx.clip();

    // Fill screen backdrop for contain mode letterboxing if needed
    if (options.frame !== "none") {
        ctx.fillStyle = options.theme === "dark" ? "#0a0a0a" : "#ffffff";
        ctx.fillRect(screenRect.x, screenRect.y, screenRect.w, screenRect.h);
    }

    drawImageStepped(ctx, image, imageRect);
    ctx.restore();

    if (frameRenderer.drawOverlay) {
        frameRenderer.drawOverlay(
            ctx,
            frameRect,
            screenRect,
            options,
            effectiveScale
        );
    }

    ctx.restore();

    // 6. Optional deterministic grain
    if (options.grain > 0) {
        drawGrain(ctx, canvasW, canvasH, options.grain);
    }

    return layout;
}
