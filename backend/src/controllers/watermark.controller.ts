import { Request, Response } from "express";
import {
    ALLOWED_WATERMARK_FORMATS,
    ALLOWED_WATERMARK_LAYOUTS,
    ALLOWED_WATERMARK_MODES,
    ALLOWED_WATERMARK_POSITIONS,
    InvalidImageError,
    ValidationError,
    WatermarkFormat,
    WatermarkLayout,
    WatermarkMode,
    WatermarkPosition,
    applyWatermark,
} from "../services/watermark.service";

function readParam(req: Request, key: string): unknown {
    return req.body?.[key] ?? req.query?.[key];
}

function parseOptionalNumber(
    raw: unknown,
    defaultValue: number,
    min: number,
    max: number,
    name: string,
    integerOnly = false
): number {
    if (raw === undefined || raw === null) {
        return defaultValue;
    }
    if (typeof raw === "string" && raw.trim() === "") {
        return defaultValue;
    }

    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) {
        throw new ValidationError(`Invalid ${name} value`);
    }
    if (integerOnly && !Number.isInteger(parsed)) {
        throw new ValidationError(`${name} must be an integer`);
    }
    if (parsed < min || parsed > max) {
        throw new ValidationError(`${name} must be between ${min} and ${max}`);
    }

    return parsed;
}

function parseOptionalBoolean(
    raw: unknown,
    defaultValue: boolean,
    name: string
): boolean {
    if (raw === undefined || raw === null || raw === "") {
        return defaultValue;
    }
    if (raw === true || raw === "true") {
        return true;
    }
    if (raw === false || raw === "false") {
        return false;
    }
    throw new ValidationError(`${name} must be 'true' or 'false'`);
}

function parseEnum<T extends string>(
    raw: unknown,
    allowed: readonly T[],
    defaultValue: T | undefined,
    name: string
): T | undefined {
    if (raw === undefined || raw === null || raw === "") {
        return defaultValue;
    }
    if (typeof raw !== "string" || !allowed.includes(raw as T)) {
        throw new ValidationError(
            `Invalid ${name}. Allowed values: ${allowed.join(", ")}`
        );
    }
    return raw as T;
}

export async function watermarkController(req: Request, res: Response) {
    try {
        const files = req.files as
            | {
                  image?: Express.Multer.File[];
                  logo?: Express.Multer.File[];
              }
            | undefined;

        const imageFile = files?.image?.[0];
        const logoFile = files?.logo?.[0];

        if (!imageFile) {
            return res.status(400).json({ error: "No image uploaded" });
        }

        const mode = parseEnum<WatermarkMode>(
            readParam(req, "mode"),
            ALLOWED_WATERMARK_MODES,
            "text",
            "mode"
        )!;

        const rawText = readParam(req, "text");
        let text: string | undefined;
        if (rawText !== undefined && rawText !== null) {
            if (typeof rawText !== "string") {
                throw new ValidationError("text must be a string");
            }
            text = rawText;
        }

        if (mode === "text" && (!text || text.trim().length === 0)) {
            throw new ValidationError("text is required for text mode");
        }
        if (mode === "logo" && !logoFile) {
            throw new ValidationError("logo image is required for logo mode");
        }

        const fontSize = parseOptionalNumber(
            readParam(req, "fontSize"),
            5,
            1,
            30,
            "fontSize"
        );

        const rawColor = readParam(req, "color");
        let color = "#ffffff";
        if (rawColor !== undefined && rawColor !== null && rawColor !== "") {
            if (typeof rawColor !== "string") {
                throw new ValidationError("color must be a hex string");
            }
            color = rawColor;
        }

        const bold = parseOptionalBoolean(readParam(req, "bold"), false, "bold");
        const scale = parseOptionalNumber(
            readParam(req, "scale"),
            20,
            2,
            100,
            "scale"
        );
        const opacity = parseOptionalNumber(
            readParam(req, "opacity"),
            0.5,
            0,
            1,
            "opacity"
        );
        const rotation = parseOptionalNumber(
            readParam(req, "rotation"),
            0,
            -180,
            180,
            "rotation"
        );
        const layout = parseEnum<WatermarkLayout>(
            readParam(req, "layout"),
            ALLOWED_WATERMARK_LAYOUTS,
            "single",
            "layout"
        )!;
        const position = parseEnum<WatermarkPosition>(
            readParam(req, "position"),
            ALLOWED_WATERMARK_POSITIONS,
            "bottom-right",
            "position"
        )!;
        const margin = parseOptionalNumber(
            readParam(req, "margin"),
            4,
            0,
            20,
            "margin"
        );
        const gap = parseOptionalNumber(readParam(req, "gap"), 10, 0, 50, "gap");
        const staggered = parseOptionalBoolean(
            readParam(req, "staggered"),
            false,
            "staggered"
        );
        const format = parseEnum<WatermarkFormat>(
            readParam(req, "format"),
            ALLOWED_WATERMARK_FORMATS,
            undefined,
            "format"
        );
        const quality = parseOptionalNumber(
            readParam(req, "quality"),
            90,
            1,
            100,
            "quality",
            true
        );

        const result = await applyWatermark(imageFile.buffer, logoFile?.buffer, {
            mode,
            text,
            fontSize,
            color,
            bold,
            scale,
            opacity,
            rotation,
            layout,
            position,
            margin,
            gap,
            staggered,
            format,
            quality,
        });

        res.set({
            "Content-Type": result.mimeType,
            "Content-Disposition": `attachment; filename="loomi-watermarked.${result.format}"`,
            "Cache-Control": "no-store",
        });

        return res.send(result.buffer);
    } catch (error) {
        if (error instanceof ValidationError || error instanceof InvalidImageError) {
            return res.status(400).json({ error: error.message });
        }

        console.error("Watermark error:", error);
        return res.status(500).json({ error: "Watermark processing failed" });
    }
}
