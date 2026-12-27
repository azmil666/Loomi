import archiver from "archiver";
import { Request, Response } from "express";
import {
    FaviconOptions,
    FaviconValidationError,
    InvalidImageError,
    MAX_APP_NAME_LENGTH,
    MAX_PADDING,
    MAX_SHORT_NAME_LENGTH,
    MIN_PADDING,
    generateFaviconPack,
    normalizeHexColor,
    sanitizeOutputFilename,
    sanitizeTextField,
} from "../services/favicon.service";

class RequestValidationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "RequestValidationError";
    }
}

function readParam(req: Request, key: string): unknown {
    return req.body?.[key] ?? req.query?.[key];
}

function parseBackground(raw: unknown): string {
    if (raw === undefined || raw === null || raw === "") {
        return "transparent";
    }
    if (typeof raw !== "string") {
        throw new RequestValidationError("background must be a string");
    }
    const trimmed = raw.trim().toLowerCase();
    if (trimmed === "transparent") {
        return "transparent";
    }
    return normalizeHexColor(trimmed, "background");
}

function parsePadding(raw: unknown): number {
    if (raw === undefined || raw === null || raw === "") {
        return 0;
    }
    const parsed = Number(raw);
    if (
        !Number.isInteger(parsed) ||
        parsed < MIN_PADDING ||
        parsed > MAX_PADDING
    ) {
        throw new RequestValidationError(
            `padding must be an integer between ${MIN_PADDING} and ${MAX_PADDING}`
        );
    }
    return parsed;
}

function parseBoolean(
    raw: unknown,
    defaultValue: boolean,
    fieldName: string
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
    throw new RequestValidationError(`${fieldName} must be 'true' or 'false'`);
}

function parseHexOption(
    raw: unknown,
    defaultHex: string,
    fieldName: string
): string {
    if (raw === undefined || raw === null || raw === "") {
        return defaultHex;
    }
    if (typeof raw !== "string") {
        throw new RequestValidationError(`${fieldName} must be a valid HEX color`);
    }
    return normalizeHexColor(raw, fieldName);
}

export async function faviconController(req: Request, res: Response) {
    let clientDisconnected = false;
    let archive: archiver.Archiver | null = null;

    res.on("close", () => {
        if (!res.writableEnded) {
            clientDisconnected = true;
            archive?.abort();
        }
    });

    try {
        if (!req.file) {
            return res.status(400).json({ error: "No image uploaded" });
        }

        const background = parseBackground(readParam(req, "background"));
        const padding = parsePadding(readParam(req, "padding"));
        const includeManifest = parseBoolean(
            readParam(req, "includeManifest"),
            true,
            "includeManifest"
        );
        const includeReadme = parseBoolean(
            readParam(req, "includeReadme"),
            true,
            "includeReadme"
        );
        const outputFilename = sanitizeOutputFilename(
            readParam(req, "filename")
        );

        const appName = sanitizeTextField(
            readParam(req, "appName"),
            "My App",
            MAX_APP_NAME_LENGTH,
            "appName"
        );
        const shortName = sanitizeTextField(
            readParam(req, "shortName"),
            appName.slice(0, MAX_SHORT_NAME_LENGTH),
            MAX_SHORT_NAME_LENGTH,
            "shortName"
        );
        const themeColor = parseHexOption(
            readParam(req, "themeColor"),
            "#ffffff",
            "themeColor"
        );
        const backgroundColor = parseHexOption(
            readParam(req, "backgroundColor"),
            "#ffffff",
            "backgroundColor"
        );

        const options: FaviconOptions = {
            background,
            padding,
            appName,
            shortName,
            themeColor,
            backgroundColor,
            includeManifest,
            includeReadme,
        };

        const assets = await generateFaviconPack(req.file.buffer, options);

        if (clientDisconnected || res.writableEnded) {
            return;
        }

        archive = archiver("zip", {
            zlib: { level: 6 },
        });

        archive.on("warning", (err) => {
            if (err.code === "ENOENT") {
                console.warn("Archiver warning:", err);
                return;
            }
            console.error("Archiver warning error:", err);
        });

        archive.on("error", (err) => {
            console.error("Archiver error:", err);
            if (!res.headersSent) {
                res.status(500).json({ error: "Failed to create ZIP archive" });
            } else if (!res.destroyed) {
                res.destroy(err);
            }
        });

        res.setHeader("Content-Type", "application/zip");
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="${outputFilename}.zip"`
        );

        archive.pipe(res);

        for (const asset of assets) {
            if (clientDisconnected) {
                archive.abort();
                return;
            }
            archive.append(asset.buffer, { name: asset.entryPath });
        }

        await archive.finalize();
    } catch (error) {
        if (
            error instanceof RequestValidationError ||
            error instanceof FaviconValidationError ||
            error instanceof InvalidImageError
        ) {
            if (!res.headersSent) {
                return res.status(400).json({ error: error.message });
            }
            return;
        }

        console.error("Favicon generation error:", error);
        if (!res.headersSent) {
            return res.status(500).json({ error: "Favicon generation failed" });
        }
    }
}
