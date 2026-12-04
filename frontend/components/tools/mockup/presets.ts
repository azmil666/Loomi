import { MockupOptions } from "./types";

export const DEFAULT_MOCKUP_OPTIONS: MockupOptions = {
    frame: "browser",
    theme: "dark",
    background: { type: "preset", presetId: "ocean" },
    padding: 80,
    scale: 1,
    radius: 14,
    shadow: {
        blur: 48,
        offsetY: 24,
        opacity: 0.45,
        color: "#000000",
    },
    align: "center",
    fit: "contain",
    canvasPreset: "auto",
    urlText: "loomi.app/tools/mockup",
    hideUrlBar: false,
    titleText: "Loomi Preview",
    grain: 8,
    exportFormat: "png",
    exportQuality: 0.92,
    exportScale: 2,
};

export interface StylePreset {
    id: string;
    label: string;
    options: Partial<MockupOptions>;
}

export const STYLE_PRESETS: StylePreset[] = [
    {
        id: "launch-hero",
        label: "Launch Hero",
        options: {
            frame: "browser",
            theme: "dark",
            background: { type: "preset", presetId: "sunset" },
            padding: 96,
            scale: 1,
            radius: 16,
            shadow: { blur: 64, offsetY: 28, opacity: 0.5, color: "#000000" },
            align: "center",
            fit: "contain",
            canvasPreset: "16:9",
            hideUrlBar: false,
            grain: 12,
        },
    },
    {
        id: "dark-terminal",
        label: "Dark Terminal",
        options: {
            frame: "macos",
            theme: "dark",
            background: { type: "preset", presetId: "midnight" },
            padding: 80,
            scale: 1,
            radius: 14,
            shadow: { blur: 52, offsetY: 24, opacity: 0.6, color: "#000000" },
            align: "center",
            fit: "contain",
            canvasPreset: "auto",
            grain: 15,
        },
    },
    {
        id: "minimal",
        label: "Minimal",
        options: {
            frame: "none",
            theme: "light",
            background: { type: "solid", color: "#f4f4f5" },
            padding: 64,
            scale: 1,
            radius: 16,
            shadow: { blur: 36, offsetY: 16, opacity: 0.18, color: "#000000" },
            align: "center",
            fit: "contain",
            canvasPreset: "auto",
            grain: 0,
        },
    },
    {
        id: "twitter-card",
        label: "Twitter Card",
        options: {
            frame: "browser",
            theme: "light",
            background: { type: "preset", presetId: "aurora" },
            padding: 72,
            scale: 1,
            radius: 14,
            shadow: { blur: 48, offsetY: 20, opacity: 0.35, color: "#0f172a" },
            align: "center",
            fit: "contain",
            canvasPreset: "1.91:1",
            hideUrlBar: false,
            grain: 5,
        },
    },
    {
        id: "phone-showcase",
        label: "Phone Showcase",
        options: {
            frame: "iphone",
            theme: "dark",
            background: { type: "preset", presetId: "candy" },
            padding: 72,
            scale: 0.95,
            radius: 44,
            shadow: { blur: 56, offsetY: 26, opacity: 0.5, color: "#000000" },
            align: "center",
            fit: "cover",
            canvasPreset: "4:5",
            grain: 8,
        },
    },
];
