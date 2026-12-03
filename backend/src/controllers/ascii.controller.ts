import { Request, Response } from "express";
import {
    ALLOWED_CHARSETS,
    ALLOWED_DITHER_MODES,
    ALLOWED_THEMES,
    AsciiCharset,
    AsciiTheme,
    DEFAULT_ASCII_WIDTH,
    DEFAULT_BRIGHTNESS,
    DEFAULT_CONTRAST,
    DEFAULT_EDGE,
    DEFAULT_GAMMA,
    DEFAULT_SHARPEN,
    DitherMode,
    InvalidImageError,
    MAX_ASCII_WIDTH,
    MAX_BRIGHTNESS,
    MAX_CONTRAST,
    MAX_EDGE,
    MAX_GAMMA,
    MAX_SHARPEN,
    MIN_ASCII_WIDTH,
    MIN_BRIGHTNESS,
    MIN_CONTRAST,
    MIN_EDGE,
    MIN_GAMMA,
    MIN_SHARPEN,
    generateAsciiFromBuffer,
} from "../services/ascii.service";

function readParam(req: Request, key: string): unknown {
    return req.body?.[key] ?? req.query?.[key];
}

function parseNumberParam(
    raw: unknown,
    defaultValue: number,
    min: number,
    max: number,
    name: string,
    round = false
): number {
    if (raw === undefined || raw === "") {
        return defaultValue;
    }
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
        throw new ValidationError(`Invalid ${name} value`);
    }
    const clamped = Math.max(min, Math.min(max, parsed));
    return round ? Math.round(clamped) : clamped;
}

function parseBooleanParam(
    raw: unknown,
    defaultValue: boolean,
    name: string
): boolean {
    if (raw === undefined || raw === "") {
        return defaultValue;
    }
    if (raw === true || raw === "true" || raw === "1") {
        return true;
    }
    if (raw === false || raw === "false" || raw === "0") {
        return false;
    }
    throw new ValidationError(`Invalid ${name} value`);
}

class ValidationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "ValidationError";
    }
}

export async function asciiController(req: Request, res: Response) {
    try {
        if (!req.file) {
            return res.status(400).json({ error: "No image uploaded" });
        }

        const width = parseNumberParam(
            readParam(req, "width"),
            DEFAULT_ASCII_WIDTH,
            MIN_ASCII_WIDTH,
            MAX_ASCII_WIDTH,
            "width",
            true
        );

        const rawCharset = readParam(req, "charset");
        let charset: AsciiCharset = "standard";
        if (rawCharset !== undefined && rawCharset !== "") {
            if (
                typeof rawCharset !== "string" ||
                !ALLOWED_CHARSETS.includes(rawCharset as AsciiCharset)
            ) {
                return res.status(400).json({ error: "Invalid charset selected" });
            }
            charset = rawCharset as AsciiCharset;
        }

        const rawCustom = readParam(req, "customCharset");
        let customCharset: string | undefined;
        if (charset === "custom") {
            if (typeof rawCustom !== "string" || rawCustom.length < 2 || rawCustom.length > 64) {
                return res.status(400).json({
                    error: "Custom charset must be between 2 and 64 characters",
                });
            }
            customCharset = rawCustom;
        }

        const contrast = parseNumberParam(
            readParam(req, "contrast"),
            DEFAULT_CONTRAST,
            MIN_CONTRAST,
            MAX_CONTRAST,
            "contrast"
        );

        const brightness = parseNumberParam(
            readParam(req, "brightness"),
            DEFAULT_BRIGHTNESS,
            MIN_BRIGHTNESS,
            MAX_BRIGHTNESS,
            "brightness"
        );

        const gamma = parseNumberParam(
            readParam(req, "gamma"),
            DEFAULT_GAMMA,
            MIN_GAMMA,
            MAX_GAMMA,
            "gamma"
        );

        const sharpen = parseNumberParam(
            readParam(req, "sharpen"),
            DEFAULT_SHARPEN,
            MIN_SHARPEN,
            MAX_SHARPEN,
            "sharpen"
        );

        const edge = parseNumberParam(
            readParam(req, "edge"),
            DEFAULT_EDGE,
            MIN_EDGE,
            MAX_EDGE,
            "edge"
        );

        const autoLevels = parseBooleanParam(
            readParam(req, "autoLevels"),
            true,
            "autoLevels"
        );

        const rawDither = readParam(req, "dither");
        let dither: DitherMode = "none";
        if (rawDither !== undefined && rawDither !== "") {
            if (
                typeof rawDither !== "string" ||
                !ALLOWED_DITHER_MODES.includes(rawDither as DitherMode)
            ) {
                return res.status(400).json({ error: "Invalid dither mode selected" });
            }
            dither = rawDither as DitherMode;
        }

        const color = parseBooleanParam(readParam(req, "color"), false, "color");

        const rawTheme = readParam(req, "theme");
        let theme: AsciiTheme = "dark";
        if (rawTheme !== undefined && rawTheme !== "") {
            if (
                typeof rawTheme !== "string" ||
                !ALLOWED_THEMES.includes(rawTheme as AsciiTheme)
            ) {
                return res.status(400).json({ error: "Invalid theme selected" });
            }
            theme = rawTheme as AsciiTheme;
        }

        const invert = parseBooleanParam(readParam(req, "invert"), false, "invert");

        const result = await generateAsciiFromBuffer(req.file.buffer, {
            width,
            charset,
            customCharset,
            contrast,
            brightness,
            gamma,
            sharpen,
            autoLevels,
            dither,
            edge,
            color,
            theme,
            invert,
        });

        return res.json(result);
    } catch (error) {
        if (error instanceof ValidationError) {
            return res.status(400).json({ error: error.message });
        }

        if (error instanceof InvalidImageError) {
            return res.status(400).json({ error: error.message });
        }

        console.error(error);
        return res.status(500).json({ error: "ASCII conversion failed" });
    }
}
