import { ChromeInsets, FrameRenderer, MockupOptions } from "../types";

export const noneFrame: FrameRenderer = {
    getChromeInsets(): ChromeInsets {
        return { top: 0, right: 0, bottom: 0, left: 0 };
    },
    getOuterRadius(opts: MockupOptions, scale: number): number {
        return Math.max(0, opts.radius * scale);
    },
    getScreenRadius(opts: MockupOptions, scale: number): number {
        return Math.max(0, opts.radius * scale);
    },
    draw(): void {
        // No chrome for "none" frame; outer rounded clip + shadow handle presentation.
    },
};
