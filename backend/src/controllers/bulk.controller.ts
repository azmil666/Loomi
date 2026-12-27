import path from "node:path";
import archiver from "archiver";
import { Request, Response } from "express";
import sharp from "sharp";
import { compressImage } from "../services/compress.service";
import { convertImage } from "../services/convert.service";
import { resizeImage } from "../services/resize.service";
import { stripMetadata } from "../services/stripMetadata.service";

export const ALLOWED_BULK_OPERATIONS = [
    "compress",
    "convert",
    "resize",
    "stripMetadata",
] as const;
export type BulkOperation = (typeof ALLOWED_BULK_OPERATIONS)[number];

export const ALLOWED_BULK_FORMATS = [
    "png",
    "jpeg",
    "webp",
    "avif",
    "gif",
    "tiff",
] as const;
export type BulkFormat = (typeof ALLOWED_BULK_FORMATS)[number];

export const DEFAULT_RESIZE_WIDTH = 800;
export const DEFAULT_RESIZE_HEIGHT = 600;
export const MAX_RESIZE_DIMENSION = 10_000;
const LIMIT_INPUT_PIXELS = 50_000_000;

export class BulkValidationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "BulkValidationError";
    }
}

function formatToExtension(format: BulkFormat): string {
    return format === "jpeg" ? "jpg" : format;
}

function sanitizeOriginalFilename(originalname: string): string {
    const normalized = originalname.replace(/\\/g, "/");
    const base = path.posix.basename(normalized).replace(/[\x00-\x1f\x7f]/g, "");
    if (!base || base === "." || base === "..") {
        return "image";
    }
    return base;
}

/**
 * Generates a unique, sanitized ZIP entry name preserving multi-dot stems.
 */
export function buildUniqueZipFilename(
    originalname: string,
    targetFormat: BulkFormat | undefined,
    usedLowerNames: Set<string>
): string {
    const safeBase = sanitizeOriginalFilename(originalname);
    const lastDot = safeBase.lastIndexOf(".");
    const hasExt = lastDot > 0 && lastDot < safeBase.length - 1;

    const stem = hasExt ? safeBase.slice(0, lastDot) : safeBase;
    const origExt = hasExt ? safeBase.slice(lastDot + 1).toLowerCase() : "png";
    const ext = targetFormat ? formatToExtension(targetFormat) : origExt;

    let candidate = `${stem}.${ext}`;
    let counter = 1;
    while (usedLowerNames.has(candidate.toLowerCase())) {
        candidate = `${stem} (${counter}).${ext}`;
        counter++;
    }

    usedLowerNames.add(candidate.toLowerCase());
    return candidate;
}

function parseOperation(raw: unknown): BulkOperation {
    if (raw === undefined || raw === null || raw === "") {
        return "compress";
    }
    if (
        typeof raw !== "string" ||
        !(ALLOWED_BULK_OPERATIONS as readonly string[]).includes(raw)
    ) {
        throw new BulkValidationError(
            `Invalid operation. Allowed: ${ALLOWED_BULK_OPERATIONS.join(", ")}`
        );
    }
    return raw as BulkOperation;
}

function parseFormat(raw: unknown, defaultFormat: BulkFormat): BulkFormat {
    if (raw === undefined || raw === null || raw === "") {
        return defaultFormat;
    }
    if (
        typeof raw !== "string" ||
        !(ALLOWED_BULK_FORMATS as readonly string[]).includes(raw)
    ) {
        throw new BulkValidationError(
            `Invalid format selected. Allowed: ${ALLOWED_BULK_FORMATS.join(", ")}`
        );
    }
    return raw as BulkFormat;
}

function parsePositiveInt(
    raw: unknown,
    min: number,
    max: number,
    name: string
): number | undefined {
    if (raw === undefined || raw === null || raw === "") {
        return undefined;
    }
    if (typeof raw === "string" && raw.trim() === "") {
        return undefined;
    }
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
        throw new BulkValidationError(
            `${name} must be an integer between ${min} and ${max}`
        );
    }
    return parsed;
}

export type ArchiveFactory = () => archiver.Archiver;

export function createBulkProcessor(
    archiveFactory: ArchiveFactory = () =>
        archiver("zip", { zlib: { level: 1 } })
) {
    return async function bulkProcess(req: Request, res: Response) {
        let clientDisconnected = false;
        let archive: archiver.Archiver | null = null;

        res.on("close", () => {
            if (!res.writableEnded) {
                clientDisconnected = true;
                archive?.abort();
            }
        });

        try {
            const files = req.files as Express.Multer.File[] | undefined;
            if (!files || files.length === 0) {
                return res.status(400).json({ error: "No images uploaded" });
            }

            const operation = parseOperation(req.query.operation);
            const format =
                operation === "compress" || operation === "convert"
                    ? parseFormat(req.query.format, "jpeg")
                    : undefined;

            const quality =
                operation === "compress"
                    ? (parsePositiveInt(req.query.quality, 1, 100, "quality") ?? 80)
                    : 80;

            let width: number | undefined;
            let height: number | undefined;
            if (operation === "resize") {
                width = parsePositiveInt(
                    req.query.width,
                    1,
                    MAX_RESIZE_DIMENSION,
                    "width"
                );
                height = parsePositiveInt(
                    req.query.height,
                    1,
                    MAX_RESIZE_DIMENSION,
                    "height"
                );
                if (width === undefined && height === undefined) {
                    width = DEFAULT_RESIZE_WIDTH;
                    height = DEFAULT_RESIZE_HEIGHT;
                }
            }

            const processedEntries: Array<{ name: string; buffer: Buffer }> = [];
            const usedLowerNames = new Set<string>();

            for (const file of files) {
                if (clientDisconnected || res.writableEnded) {
                    return;
                }

                const safeDisplayName = sanitizeOriginalFilename(file.originalname);

                try {
                    const meta = await sharp(file.buffer, {
                        limitInputPixels: LIMIT_INPUT_PIXELS,
                        pages: 1,
                    }).metadata();

                    if (!meta.format || !meta.width || !meta.height) {
                        throw new BulkValidationError(
                            `Invalid or corrupt image: "${safeDisplayName}"`
                        );
                    }
                } catch (err) {
                    if (err instanceof BulkValidationError) {
                        throw err;
                    }
                    throw new BulkValidationError(
                        `Invalid or corrupt image: "${safeDisplayName}"`
                    );
                }

                let processedBuffer: Buffer;
                try {
                    switch (operation) {
                        case "compress":
                            processedBuffer = await compressImage(
                                file.buffer,
                                format!,
                                quality
                            );
                            break;
                        case "resize":
                            processedBuffer = await resizeImage(file.buffer, {
                                width,
                                height,
                            });
                            break;
                        case "convert":
                            processedBuffer = await convertImage(
                                file.buffer,
                                format!
                            );
                            break;
                        case "stripMetadata":
                            processedBuffer = await stripMetadata(file.buffer);
                            break;
                    }
                } catch {
                    throw new BulkValidationError(
                        `Failed to process "${safeDisplayName}"`
                    );
                }

                const entryName = buildUniqueZipFilename(
                    file.originalname,
                    format,
                    usedLowerNames
                );
                processedEntries.push({ name: entryName, buffer: processedBuffer });
            }

            if (clientDisconnected || res.writableEnded) {
                return;
            }

            archive = archiveFactory();

            await new Promise<void>((resolve, reject) => {
                let settled = false;
                const fail = (err: unknown) => {
                    if (settled) return;
                    settled = true;
                    reject(err);
                };

                archive!.on("warning", (err) => {
                    if (err.code === "ENOENT") {
                        console.warn("Archiver warning:", err);
                        return;
                    }
                    fail(err);
                });

                archive!.on("error", (err) => {
                    fail(err);
                });

                res.on("error", (err) => {
                    fail(err);
                });

                res.on("finish", () => {
                    if (!settled) {
                        settled = true;
                        resolve();
                    }
                });

                res.setHeader("Content-Type", "application/zip");
                res.setHeader(
                    "Content-Disposition",
                    'attachment; filename="loomi-bulk-output.zip"'
                );

                archive!.pipe(res);

                for (const entry of processedEntries) {
                    if (clientDisconnected) {
                        archive!.abort();
                        fail(new Error("Client disconnected"));
                        return;
                    }
                    archive!.append(entry.buffer, { name: entry.name });
                }

                archive!.finalize().catch(fail);
            });
        } catch (error) {
            if (error instanceof BulkValidationError) {
                if (!res.headersSent) {
                    return res.status(400).json({ error: error.message });
                }
                return;
            }

            console.error("Bulk processing error:", error);
            if (!res.headersSent) {
                return res.status(500).json({ error: "Bulk processing failed" });
            }
            if (!res.destroyed) {
                res.destroy();
            }
        }
    };
}

export const bulkProcess = createBulkProcessor();
