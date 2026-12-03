export const CELL_ASPECT = 0.5;

export const MIN_ASCII_WIDTH = 40;
export const MAX_ASCII_WIDTH = 240;
export const DEFAULT_ASCII_WIDTH = 100;

export const MIN_CONTRAST = 0.5;
export const MAX_CONTRAST = 2.0;
export const DEFAULT_CONTRAST = 1.0;

export const MIN_BRIGHTNESS = -0.5;
export const MAX_BRIGHTNESS = 0.5;
export const DEFAULT_BRIGHTNESS = 0;

export const MIN_GAMMA = 0.5;
export const MAX_GAMMA = 2.5;
export const DEFAULT_GAMMA = 1.0;

export const MIN_SHARPEN = 0;
export const MAX_SHARPEN = 100;
export const DEFAULT_SHARPEN = 0;

export const MIN_EDGE = 0;
export const MAX_EDGE = 100;
export const DEFAULT_EDGE = 0;

export const CHARSETS = {
    standard: " .-:~=*o%#Q8W@",
    detailed:
        " `.'-,_:~^!\";r/\\+()><|l?ic][v{z}Lxj*tfYJ1unCIowk%hZXam$bdpqU&O#Q8W@MB0",
    blocks: " ░▒▓█",
    minimal: " .:-=+*#%@",
    binary: " 01",
} as const;

export type BuiltinCharset = keyof typeof CHARSETS;
export type AsciiCharset = BuiltinCharset | "custom";
export type DitherMode = "none" | "floyd" | "bayer";
export type AsciiTheme = "dark" | "light";

export const ALLOWED_CHARSETS: AsciiCharset[] = [
    "standard",
    "detailed",
    "blocks",
    "minimal",
    "binary",
    "custom",
];

export const ALLOWED_DITHER_MODES: DitherMode[] = ["none", "floyd", "bayer"];
export const ALLOWED_THEMES: AsciiTheme[] = ["dark", "light"];

export interface AsciiOptions {
    width: number;
    charset: AsciiCharset;
    customCharset?: string;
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

export interface AsciiResult {
    ascii: string;
    width: number;
    height: number;
    cellAspect: number;
    colors?: string;
}
