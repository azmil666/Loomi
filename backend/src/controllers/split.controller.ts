import archiver from "archiver";
import { Request, Response } from "express";
import {
    ALLOWED_SPLIT_FORMATS,
    InvalidImageError,
    MAX_GRID_DIMENSION,
    MIN_GRID_DIMENSION,
    SplitFormat,
    SplitValidationError,
    sliceImage,
} from "../services/split.service";

class RequestValidationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "RequestValidationError";
    }
}

function readParam(req: Request, key: string): unknown {
    return req.body?.[key] ?? req.query?.[key];
}

function parseGridDimension(raw: unknown, name: string): number {
    if (raw === undefined || raw === null) {
        throw new RequestValidationError(`${name} is required`);
    }

    if (typeof raw === "string" && raw.trim() === "") {
        throw new RequestValidationError(`${name} is required`);
    }

    const parsed = Number(raw);
    if (
        !Number.isInteger(parsed) ||
        parsed < MIN_GRID_DIMENSION ||
        parsed > MAX_GRID_DIMENSION
    ) {
        throw new RequestValidationError(
            `${name} must be an integer between ${MIN_GRID_DIMENSION} and ${MAX_GRID_DIMENSION}`
        );
    }

    return parsed;
}

function parseFormat(raw: unknown): SplitFormat | undefined {
    if (raw === undefined || raw === null || raw === "") {
        return undefined;
    }

    if (
        typeof raw !== "string" ||
        !(ALLOWED_SPLIT_FORMATS as readonly string[]).includes(raw)
    ) {
        throw new RequestValidationError(
            "Invalid format selected. Allowed formats: png, jpeg, webp"
        );
    }

    return raw as SplitFormat;
}

function parseReverse(raw: unknown): boolean {
    if (raw === undefined || raw === null || raw === "") {
        return false;
    }

    if (raw === true || raw === "true") {
        return true;
    }

    if (raw === false || raw === "false") {
        return false;
    }

    throw new RequestValidationError("reverse must be 'true' or 'false'");
}

export async function splitController(req: Request, res: Response) {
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

        const rows = parseGridDimension(readParam(req, "rows"), "rows");
        const cols = parseGridDimension(readParam(req, "cols"), "cols");

        if (rows * cols < 2) {
            throw new RequestValidationError(
                "Grid must produce at least 2 tiles (rows * cols >= 2)"
            );
        }

        const format = parseFormat(readParam(req, "format"));
        const reverse = parseReverse(readParam(req, "reverse"));

        const tiles = await sliceImage(req.file.buffer, {
            rows,
            cols,
            format,
            reverse,
        });

        if (clientDisconnected || res.writableEnded) {
            return;
        }

        archive = archiver("zip", {
            zlib: { level: 1 },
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
            'attachment; filename="loomi-split.zip"'
        );

        archive.pipe(res);

        for (const tile of tiles) {
            if (clientDisconnected) {
                archive.abort();
                return;
            }
            archive.append(tile.buffer, { name: tile.name });
        }

        await archive.finalize();
    } catch (error) {
        if (
            error instanceof RequestValidationError ||
            error instanceof SplitValidationError ||
            error instanceof InvalidImageError
        ) {
            if (!res.headersSent) {
                return res.status(400).json({ error: error.message });
            }
            return;
        }

        console.error("Image split error:", error);
        if (!res.headersSent) {
            return res.status(500).json({ error: "Image splitting failed" });
        }
    }
}
