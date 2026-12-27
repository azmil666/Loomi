import path from "node:path";
import sharp from "sharp";

export const ALLOWED_FAVICON_INPUT_FORMATS = ["png", "jpeg", "webp"] as const;
export const LIMIT_INPUT_PIXELS = 50_000_000;
export const MAX_IMAGE_DIMENSION = 10_000;
export const MIN_PADDING = 0;
export const MAX_PADDING = 30;
export const MAX_APP_NAME_LENGTH = 80;
export const MAX_SHORT_NAME_LENGTH = 30;
export const MAX_FILENAME_LENGTH = 64;

export const FAVICON_PNG_SPECS = [
    { filename: "favicon-16x16.png", size: 16 },
    { filename: "favicon-32x32.png", size: 32 },
    { filename: "favicon-48x48.png", size: 48 },
    { filename: "favicon-64x64.png", size: 64 },
    { filename: "favicon-96x96.png", size: 96 },
    { filename: "favicon-128x128.png", size: 128 },
    { filename: "favicon-192x192.png", size: 192 },
    { filename: "favicon-256x256.png", size: 256 },
    { filename: "favicon-512x512.png", size: 512 },
    { filename: "apple-touch-icon.png", size: 180 },
] as const;

export class FaviconValidationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "FaviconValidationError";
    }
}

export class InvalidImageError extends Error {
    constructor(message = "Unsupported or corrupt image") {
        super(message);
        this.name = "InvalidImageError";
    }
}

export interface FaviconOptions {
    background: string; // "transparent" or normalized "#rrggbb"
    padding: number; // integer 0..30
    appName: string;
    shortName: string;
    themeColor: string; // normalized "#rrggbb"
    backgroundColor: string; // normalized "#rrggbb"
    includeManifest: boolean;
    includeReadme: boolean;
}

export interface GeneratedAsset {
    /** Safe ZIP-relative path inside `favicon-pack/` */
    entryPath: string;
    buffer: Buffer;
}

interface RgbaColor {
    r: number;
    g: number;
    b: number;
    alpha: number;
}

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

/**
 * Validates and normalizes a HEX color string to lowercase `#rrggbb`.
 */
export function normalizeHexColor(raw: string, fieldName: string): string {
    const trimmed = raw.trim();
    const match = HEX_COLOR_RE.exec(trimmed);
    if (!match) {
        throw new FaviconValidationError(
            `${fieldName} must be a valid HEX color (e.g. #ffffff or #fff)`
        );
    }

    const hex = match[1].toLowerCase();
    if (hex.length === 3) {
        return `#${hex[0]}${hex[0]}${hex[1]}${hex[1]}${hex[2]}${hex[2]}`;
    }
    return `#${hex}`;
}

export function hexToRgba(hex: string): RgbaColor {
    const normalized = normalizeHexColor(hex, "color");
    const r = parseInt(normalized.slice(1, 3), 16);
    const g = parseInt(normalized.slice(3, 5), 16);
    const b = parseInt(normalized.slice(5, 7), 16);
    return { r, g, b, alpha: 1 };
}

/**
 * Sanitizes a user-supplied output ZIP filename stem (no path segments or unsafe characters).
 */
export function sanitizeOutputFilename(raw: unknown): string {
    if (raw === undefined || raw === null || String(raw).trim() === "") {
        return "favicon-pack";
    }

    const str = String(raw).trim();
    const base = path.posix.basename(str.replace(/\\/g, "/"));
    const withoutZipExt = base.toLowerCase().endsWith(".zip")
        ? base.slice(0, -4)
        : base;

    const cleaned = withoutZipExt
        .replace(/[\x00-\x1f\x7f<>:"/\\|?*]+/g, "-")
        .replace(/\.+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, MAX_FILENAME_LENGTH);

    if (!cleaned || cleaned === "." || cleaned === "..") {
        return "favicon-pack";
    }

    return cleaned;
}

/**
 * Sanitizes plain text metadata (appName, shortName) by stripping control chars.
 */
export function sanitizeTextField(
    raw: unknown,
    fallback: string,
    maxLength: number,
    fieldName: string
): string {
    if (raw === undefined || raw === null) {
        return fallback;
    }
    if (typeof raw !== "string") {
        throw new FaviconValidationError(`${fieldName} must be a string`);
    }
    const cleaned = raw.replace(/[\x00-\x1f\x7f]/g, "").trim();
    if (!cleaned) {
        return fallback;
    }
    if (cleaned.length > maxLength) {
        throw new FaviconValidationError(
            `${fieldName} must be at most ${maxLength} characters`
        );
    }
    return cleaned;
}

/**
 * Encodes one or more PNG buffers into a valid multi-resolution ICO file buffer.
 * Uses PNG-compressed ICO entries per the Windows ICO specification.
 */
export function encodeIco(
    entries: Array<{ size: number; pngBuffer: Buffer }>
): Buffer {
    if (entries.length === 0) {
        throw new Error("At least one PNG entry is required to build an ICO file");
    }

    const headerSize = 6;
    const dirEntrySize = 16;
    const dirSize = headerSize + dirEntrySize * entries.length;

    const totalPngBytes = entries.reduce(
        (sum, entry) => sum + entry.pngBuffer.length,
        0
    );
    const icoBuffer = Buffer.alloc(dirSize + totalPngBytes);

    // ICONDIR header
    icoBuffer.writeUInt16LE(0, 0); // Reserved
    icoBuffer.writeUInt16LE(1, 2); // Type: 1 = ICO
    icoBuffer.writeUInt16LE(entries.length, 4); // Image count

    let currentOffset = dirSize;

    for (let i = 0; i < entries.length; i++) {
        const { size, pngBuffer } = entries[i];
        const entryOffset = headerSize + i * dirEntrySize;
        const dimByte = size >= 256 ? 0 : size;

        icoBuffer.writeUInt8(dimByte, entryOffset + 0); // Width
        icoBuffer.writeUInt8(dimByte, entryOffset + 1); // Height
        icoBuffer.writeUInt8(0, entryOffset + 2); // ColorCount (0 for >=8bpp)
        icoBuffer.writeUInt8(0, entryOffset + 3); // Reserved
        icoBuffer.writeUInt16LE(1, entryOffset + 4); // Planes
        icoBuffer.writeUInt16LE(32, entryOffset + 6); // BitCount
        icoBuffer.writeUInt32LE(pngBuffer.length, entryOffset + 8); // BytesInRes
        icoBuffer.writeUInt32LE(currentOffset, entryOffset + 12); // ImageOffset

        pngBuffer.copy(icoBuffer, currentOffset);
        currentOffset += pngBuffer.length;
    }

    return icoBuffer;
}

export function buildWebManifest(options: FaviconOptions): string {
    const manifest = {
        name: options.appName,
        short_name: options.shortName,
        icons: [
            {
                src: "/favicon-192x192.png",
                sizes: "192x192",
                type: "image/png",
                purpose: "any",
            },
            {
                src: "/favicon-512x512.png",
                sizes: "512x512",
                type: "image/png",
                purpose: "any",
            },
        ],
        theme_color: options.themeColor,
        background_color: options.backgroundColor,
        display: "standalone",
    };

    return JSON.stringify(manifest, null, 2) + "\n";
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export function buildHtmlSnippet(
    includeManifest: boolean,
    themeColor = "#ffffff"
): string {
    const lines = [
        '<link rel="icon" type="image/x-icon" href="/favicon.ico">',
        '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
        '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
        '<link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png">',
        '<link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png">',
        '<link rel="icon" type="image/png" sizes="192x192" href="/favicon-192x192.png">',
        '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">',
    ];

    if (includeManifest) {
        lines.push('<link rel="manifest" href="/site.webmanifest">');
    }

    lines.push(`<meta name="theme-color" content="${escapeHtml(themeColor)}">`);

    return lines.join("\n") + "\n";
}

export function buildHtmlDocument(options: FaviconOptions): string {
    const headLinks = buildHtmlSnippet(
        options.includeManifest,
        options.themeColor
    )
        .trim()
        .split("\n")
        .map((line) => `  ${line}`)
        .join("\n");

    return [
        "<!DOCTYPE html>",
        '<html lang="en">',
        "<head>",
        '  <meta charset="UTF-8">',
        '  <meta name="viewport" content="width=device-width, initial-scale=1.0">',
        `  <title>${escapeHtml(options.appName)}</title>`,
        "",
        headLinks,
        "</head>",
        "<body>",
        "</body>",
        "</html>",
        "",
    ].join("\n");
}

export function buildReadme(
    options: FaviconOptions,
    generatedFiles: string[]
): string {
    const fileList = generatedFiles.map((f) => `  - ${f}`).join("\n");
    const htmlSnippet = buildHtmlSnippet(
        options.includeManifest,
        options.themeColor
    ).trim();

    return [
        "Loomi Favicon & App Icon Pack",
        "==============================",
        "",
        "1. Copy all icon files (and site.webmanifest, if included) to the root",
        "   of your website's public/ directory (e.g. `public/` in Next.js, Vite,",
        "   or your web server document root).",
        "",
        "2. Paste the following tags into the <head> of your HTML document:",
        "",
        htmlSnippet
            .split("\n")
            .map((line) => `   ${line}`)
            .join("\n"),
        "",
        "Included files:",
        fileList,
        "",
    ].join("\n");
}

/**
 * Renders a single square PNG icon of `targetSize × targetSize` from an oriented square source buffer.
 */
async function renderIconPng(
    orientedBuffer: Buffer,
    targetSize: number,
    paddingPercent: number,
    background: string
): Promise<Buffer> {
    const padPx = Math.round((targetSize * paddingPercent) / 100);
    const innerSize = Math.max(1, targetSize - padPx * 2);
    const isTransparent = background === "transparent";
    const bgRgba: RgbaColor = isTransparent
        ? { r: 0, g: 0, b: 0, alpha: 0 }
        : hexToRgba(background);

    let pipeline = sharp(orientedBuffer, {
        limitInputPixels: LIMIT_INPUT_PIXELS,
    })
        .ensureAlpha()
        .resize(innerSize, innerSize, {
            fit: "contain",
            kernel: sharp.kernel.lanczos3,
            background: bgRgba,
        });

    if (padPx > 0) {
        const remainingWidth = targetSize - innerSize;
        const left = Math.floor(remainingWidth / 2);
        const right = remainingWidth - left;
        const top = left;
        const bottom = right;

        pipeline = pipeline.extend({
            top,
            bottom,
            left,
            right,
            background: bgRgba,
        });
    }

    if (!isTransparent) {
        pipeline = pipeline.flatten({ background: bgRgba });
    }

    return pipeline.png().toBuffer();
}

/**
 * Validates the uploaded image and generates the complete favicon & app icon pack in memory.
 */
export async function generateFaviconPack(
    inputBuffer: Buffer,
    options: FaviconOptions
): Promise<GeneratedAsset[]> {
    let meta: sharp.Metadata;
    try {
        meta = await sharp(inputBuffer, {
            limitInputPixels: LIMIT_INPUT_PIXELS,
        }).metadata();
    } catch {
        throw new InvalidImageError("Unsupported or corrupt image");
    }

    if (
        !meta.format ||
        !(ALLOWED_FAVICON_INPUT_FORMATS as readonly string[]).includes(meta.format)
    ) {
        throw new InvalidImageError(
            "Unsupported image format. Please upload a PNG, JPEG, or WebP image."
        );
    }

    if ((meta.pages ?? 1) > 1) {
        throw new InvalidImageError(
            "Animated images are not supported. Please upload a static image."
        );
    }

    let orientedBuffer: Buffer;
    let width: number;
    let height: number;
    try {
        const oriented = await sharp(inputBuffer, {
            limitInputPixels: LIMIT_INPUT_PIXELS,
        })
            .rotate()
            .toBuffer({ resolveWithObject: true });

        orientedBuffer = oriented.data;
        width = oriented.info.width;
        height = oriented.info.height;
    } catch {
        throw new InvalidImageError("Unsupported or corrupt image");
    }

    if (
        !Number.isInteger(width) ||
        !Number.isInteger(height) ||
        width < 1 ||
        height < 1
    ) {
        throw new InvalidImageError("Invalid image dimensions");
    }

    if (width > MAX_IMAGE_DIMENSION || height > MAX_IMAGE_DIMENSION) {
        throw new InvalidImageError(
            `Image dimensions must not exceed ${MAX_IMAGE_DIMENSION}×${MAX_IMAGE_DIMENSION}px`
        );
    }

    if (width !== height) {
        throw new FaviconValidationError(
            `Image must be square (1:1 aspect ratio). Received ${width}×${height}px — please crop your image to a square first.`
        );
    }

    const pngResults = await Promise.all(
        FAVICON_PNG_SPECS.map(async (spec) => ({
            filename: spec.filename,
            size: spec.size,
            buffer: await renderIconPng(
                orientedBuffer,
                spec.size,
                options.padding,
                options.background
            ),
        }))
    );

    const png16 = pngResults.find((item) => item.size === 16)!;
    const png32 = pngResults.find((item) => item.size === 32)!;
    const icoBuffer = encodeIco([
        { size: 16, pngBuffer: png16.buffer },
        { size: 32, pngBuffer: png32.buffer },
    ]);

    const assets: GeneratedAsset[] = [
        { entryPath: "favicon-pack/favicon.ico", buffer: icoBuffer },
        ...pngResults.map((item) => ({
            entryPath: `favicon-pack/${item.filename}`,
            buffer: item.buffer,
        })),
    ];

    if (options.includeManifest) {
        assets.push({
            entryPath: "favicon-pack/site.webmanifest",
            buffer: Buffer.from(buildWebManifest(options), "utf8"),
        });
    }

    const htmlDocument = buildHtmlDocument(options);
    assets.push({
        entryPath: "favicon-pack/favicon-integration.html",
        buffer: Buffer.from(htmlDocument, "utf8"),
    });

    if (options.includeReadme) {
        const includedNames = assets.map((a) =>
            a.entryPath.replace(/^favicon-pack\//, "")
        );
        includedNames.push("README.txt");
        assets.push({
            entryPath: "favicon-pack/README.txt",
            buffer: Buffer.from(buildReadme(options, includedNames), "utf8"),
        });
    }

    return assets;
}
