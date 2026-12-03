export const CELL_ASPECT = 0.5;

export const ASCII_FONT_STACK =
    '"DejaVu Sans Mono", "Menlo", "Consolas", monospace';

export const MIN_ASCII_WIDTH = 40;
export const MAX_ASCII_WIDTH = 240;
export const DEFAULT_ASCII_WIDTH = 100;

export const MIN_FONT_SIZE = 6;
export const MAX_FONT_SIZE = 14;
export const DEFAULT_FONT_SIZE = 9;

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

export type CharsetOption =
    | "standard"
    | "detailed"
    | "blocks"
    | "minimal"
    | "binary"
    | "custom";

export type DitherMode = "none" | "floyd" | "bayer";
export type AsciiTheme = "dark" | "light";
export type ViewMode = "ascii" | "split" | "original";

export interface AsciiParams {
    width: number;
    charset: CharsetOption;
    customCharset: string;
    contrast: number;
    brightness: number;
    gamma: number;
    sharpen: number;
    autoLevels: boolean;
    dither: DitherMode;
    edge: number;
    color: boolean;
    theme: AsciiTheme;
    invert: boolean;
}

export interface AsciiResponse {
    ascii: string;
    width: number;
    height: number;
    cellAspect: number;
    colors?: string;
}

export interface AsciiPreset {
    label: string;
    params: Partial<AsciiParams>;
}

export const CHARSET_OPTIONS: Array<{ label: string; value: CharsetOption }> = [
    { label: "Standard", value: "standard" },
    { label: "Detailed (70)", value: "detailed" },
    { label: "Minimal", value: "minimal" },
    { label: "Blocks", value: "blocks" },
    { label: "Binary", value: "binary" },
    { label: "Custom", value: "custom" },
];

export const DITHER_OPTIONS: Array<{ label: string; value: DitherMode }> = [
    { label: "None", value: "none" },
    { label: "Floyd-Steinberg", value: "floyd" },
    { label: "Bayer 4x4", value: "bayer" },
];

export const ASCII_PRESETS: AsciiPreset[] = [
    {
        label: "Portrait",
        params: {
            width: 110,
            charset: "detailed",
            autoLevels: true,
            contrast: 1.15,
            brightness: 0,
            gamma: 1.05,
            sharpen: 15,
            dither: "none",
            edge: 0,
        },
    },
    {
        label: "Logo / Line art",
        params: {
            width: 100,
            charset: "minimal",
            autoLevels: true,
            contrast: 1.4,
            brightness: 0,
            gamma: 1.0,
            sharpen: 25,
            dither: "none",
            edge: 45,
        },
    },
    {
        label: "Retro Terminal",
        params: {
            width: 90,
            charset: "standard",
            autoLevels: true,
            contrast: 1.25,
            brightness: 0,
            gamma: 1.0,
            sharpen: 10,
            dither: "bayer",
            edge: 0,
        },
    },
    {
        label: "Blocky",
        params: {
            width: 80,
            charset: "blocks",
            autoLevels: true,
            contrast: 1.1,
            brightness: 0,
            gamma: 1.0,
            sharpen: 0,
            dither: "floyd",
            edge: 0,
        },
    },
    {
        label: "High detail",
        params: {
            width: 180,
            charset: "detailed",
            autoLevels: true,
            contrast: 1.1,
            brightness: 0,
            gamma: 1.0,
            sharpen: 20,
            dither: "none",
            edge: 0,
        },
    },
];

export const DEFAULT_ASCII_PARAMS: AsciiParams = {
    width: DEFAULT_ASCII_WIDTH,
    charset: "standard",
    customCharset: " .:-=+*#%@",
    contrast: 1.0,
    brightness: 0,
    gamma: 1.0,
    sharpen: 0,
    autoLevels: true,
    dither: "none",
    edge: 0,
    color: false,
    theme: "dark",
    invert: false,
};
