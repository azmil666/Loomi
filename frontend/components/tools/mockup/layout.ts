import { getFrameRenderer } from "./frames";
import { MAX_EXPORT_PIXELS, MAX_EXPORT_SIDE } from "./helpers";
import {
    AlignMode,
    CanvasPreset,
    MockupLayout,
    MockupOptions,
    Rect,
} from "./types";

const FIXED_CANVAS_SIZES: Record<
    Exclude<CanvasPreset, "auto">,
    { w: number; h: number }
> = {
    "1:1": { w: 1600, h: 1600 },
    "4:5": { w: 1280, h: 1600 },
    "16:9": { w: 1600, h: 900 },
    "1.91:1": { w: 1600, h: 838 },
    "9:16": { w: 900, h: 1600 },
};

const IPHONE_SCREEN_ASPECT = 9 / 19.5;

function fitAspectIntoBox(
    aspect: number,
    maxW: number,
    maxH: number
): { w: number; h: number } {
    const safeMaxW = Math.max(1, maxW);
    const safeMaxH = Math.max(1, maxH);
    const boxAspect = safeMaxW / safeMaxH;
    if (aspect > boxAspect) {
        return { w: safeMaxW, h: safeMaxW / aspect };
    }
    return { w: safeMaxH * aspect, h: safeMaxH };
}

function alignRectInBox(
    box: Rect,
    itemW: number,
    itemH: number,
    align: AlignMode
): Rect {
    let x = box.x + (box.w - itemW) / 2;
    let y = box.y + (box.h - itemH) / 2;

    if (align === "left" || align === "top-left" || align === "bottom-left") {
        x = box.x;
    } else if (
        align === "right" ||
        align === "top-right" ||
        align === "bottom-right"
    ) {
        x = box.x + (box.w - itemW);
    }

    if (align === "top" || align === "top-left" || align === "top-right") {
        y = box.y;
    } else if (
        align === "bottom" ||
        align === "bottom-left" ||
        align === "bottom-right"
    ) {
        y = box.y + (box.h - itemH);
    }

    return { x, y, w: itemW, h: itemH };
}

export function computeLayout(
    imageW: number,
    imageH: number,
    options: MockupOptions,
    exportScale = 1
): MockupLayout {
    const safeImgW = Math.max(1, imageW);
    const safeImgH = Math.max(1, imageH);
    const safeScale = Math.max(0.1, options.scale);
    const safePadding1x = Math.max(0, options.padding);
    const frameRenderer = getFrameRenderer(options.frame);
    const chrome1x = frameRenderer.getChromeInsets(options, 1);

    let canvasW1x: number;
    let canvasH1x: number;

    if (options.canvasPreset === "auto") {
        const screenW1x = safeImgW * safeScale;
        const screenH1x = safeImgH * safeScale;
        const frameW1x = screenW1x + chrome1x.left + chrome1x.right;
        const frameH1x = screenH1x + chrome1x.top + chrome1x.bottom;
        canvasW1x = Math.max(1, frameW1x + 2 * safePadding1x);
        canvasH1x = Math.max(1, frameH1x + 2 * safePadding1x);
    } else {
        const presetSize = FIXED_CANVAS_SIZES[options.canvasPreset];
        canvasW1x = presetSize.w;
        canvasH1x = presetSize.h;
    }

    const requestedScale = Math.max(0.01, exportScale);
    const reqW = canvasW1x * requestedScale;
    const reqH = canvasH1x * requestedScale;
    const reqPixels = reqW * reqH;

    let effectiveScale = requestedScale;
    let clamped = false;

    if (
        reqW > MAX_EXPORT_SIDE ||
        reqH > MAX_EXPORT_SIDE ||
        reqPixels > MAX_EXPORT_PIXELS
    ) {
        const maxByW = MAX_EXPORT_SIDE / canvasW1x;
        const maxByH = MAX_EXPORT_SIDE / canvasH1x;
        const maxByArea = Math.sqrt(
            MAX_EXPORT_PIXELS / (canvasW1x * canvasH1x)
        );
        effectiveScale = Math.min(requestedScale, maxByW, maxByH, maxByArea);
        clamped = true;
    }

    const canvasW = Math.max(1, Math.round(canvasW1x * effectiveScale));
    const canvasH = Math.max(1, Math.round(canvasH1x * effectiveScale));
    const padding = safePadding1x * effectiveScale;
    const chrome = frameRenderer.getChromeInsets(options, effectiveScale);
    const chromeW = chrome.left + chrome.right;
    const chromeH = chrome.top + chrome.bottom;

    const contentBox: Rect = {
        x: padding,
        y: padding,
        w: Math.max(1, canvasW - 2 * padding),
        h: Math.max(1, canvasH - 2 * padding),
    };

    let screenW: number;
    let screenH: number;

    if (options.canvasPreset === "auto") {
        screenW = safeImgW * safeScale * effectiveScale;
        screenH = safeImgH * safeScale * effectiveScale;
    } else {
        const targetScreenAspect =
            options.frame === "iphone"
                ? IPHONE_SCREEN_ASPECT
                : safeImgW / safeImgH;
        const maxScreenW = Math.max(1, contentBox.w - chromeW) * safeScale;
        const maxScreenH = Math.max(1, contentBox.h - chromeH) * safeScale;
        const fitted = fitAspectIntoBox(
            targetScreenAspect,
            maxScreenW,
            maxScreenH
        );
        screenW = fitted.w;
        screenH = fitted.h;
    }

    const frameW = screenW + chromeW;
    const frameH = screenH + chromeH;

    const frameRect = alignRectInBox(contentBox, frameW, frameH, options.align);

    const screenRect: Rect = {
        x: frameRect.x + chrome.left,
        y: frameRect.y + chrome.top,
        w: screenW,
        h: screenH,
    };

    const imgAspect = safeImgW / safeImgH;
    const scrAspect = screenRect.w / screenRect.h;

    let imgW: number;
    let imgH: number;

    if (options.fit === "cover") {
        if (imgAspect > scrAspect) {
            imgH = screenRect.h;
            imgW = screenRect.h * imgAspect;
        } else {
            imgW = screenRect.w;
            imgH = screenRect.w / imgAspect;
        }
    } else {
        if (imgAspect > scrAspect) {
            imgW = screenRect.w;
            imgH = screenRect.w / imgAspect;
        } else {
            imgH = screenRect.h;
            imgW = screenRect.h * imgAspect;
        }
    }

    const imageRect: Rect = {
        x: screenRect.x + (screenRect.w - imgW) / 2,
        y: screenRect.y + (screenRect.h - imgH) / 2,
        w: imgW,
        h: imgH,
    };

    return {
        canvasW,
        canvasH,
        frameRect,
        screenRect,
        imageRect,
        effectiveScale,
        clamped,
    };
}
