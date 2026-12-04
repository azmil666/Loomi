export type FrameType = "browser" | "macos" | "iphone" | "none";

export type FrameTheme = "light" | "dark";

export type AlignMode =
    | "top-left"
    | "top"
    | "top-right"
    | "left"
    | "center"
    | "right"
    | "bottom-left"
    | "bottom"
    | "bottom-right";

export type FitMode = "contain" | "cover";

export type CanvasPreset =
    | "auto"
    | "1:1"
    | "4:5"
    | "16:9"
    | "1.91:1"
    | "9:16";

export type ExportFormat = "png" | "jpeg" | "webp";

export type ExportScale = 1 | 2 | 3;

export type BackgroundConfig =
    | { type: "preset"; presetId: string }
    | { type: "solid"; color: string }
    | { type: "transparent" }
    | { type: "gradient"; from: string; to: string; angle: number };

export interface ShadowConfig {
    blur: number;
    offsetY: number;
    opacity: number;
    color: string;
}

export interface MockupOptions {
    frame: FrameType;
    theme: FrameTheme;
    background: BackgroundConfig;
    padding: number;
    scale: number;
    radius: number;
    shadow: ShadowConfig;
    align: AlignMode;
    fit: FitMode;
    canvasPreset: CanvasPreset;
    urlText: string;
    hideUrlBar: boolean;
    titleText: string;
    grain: number;
    exportFormat: ExportFormat;
    exportQuality: number;
    exportScale: ExportScale;
}

export interface Rect {
    x: number;
    y: number;
    w: number;
    h: number;
}

export interface ChromeInsets {
    top: number;
    right: number;
    bottom: number;
    left: number;
}

export interface MockupLayout {
    canvasW: number;
    canvasH: number;
    frameRect: Rect;
    screenRect: Rect;
    imageRect: Rect;
    effectiveScale: number;
    clamped: boolean;
}

export interface FrameRenderer {
    getChromeInsets: (opts: MockupOptions, scale: number) => ChromeInsets;
    getOuterRadius?: (opts: MockupOptions, scale: number) => number;
    getScreenRadius?: (opts: MockupOptions, scale: number) => number;
    draw: (
        ctx: CanvasRenderingContext2D,
        frameRect: Rect,
        screenRect: Rect,
        opts: MockupOptions,
        scale: number
    ) => void;
    drawOverlay?: (
        ctx: CanvasRenderingContext2D,
        frameRect: Rect,
        screenRect: Rect,
        opts: MockupOptions,
        scale: number
    ) => void;
}
