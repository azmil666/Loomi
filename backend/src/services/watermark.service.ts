import sharp from "sharp";

export const ALLOWED_WATERMARK_MODES = ["text", "logo"] as const;
export type WatermarkMode = (typeof ALLOWED_WATERMARK_MODES)[number];

export const ALLOWED_WATERMARK_LAYOUTS = ["single", "tile"] as const;
export type WatermarkLayout = (typeof ALLOWED_WATERMARK_LAYOUTS)[number];

export const ALLOWED_WATERMARK_POSITIONS = [
    "top-left",
    "top-center",
    "top-right",
    "middle-left",
    "center",
    "middle-right",
    "bottom-left",
    "bottom-center",
    "bottom-right",
] as const;
export type WatermarkPosition = (typeof ALLOWED_WATERMARK_POSITIONS)[number];

export const ALLOWED_WATERMARK_FORMATS = ["png", "jpeg", "webp"] as const;
export type WatermarkFormat = (typeof ALLOWED_WATERMARK_FORMATS)[number];

const LIMIT_INPUT_PIXELS = 50_000_000;
const MAX_TILE_STAMPS = 400;
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export interface WatermarkOptions {
    mode: WatermarkMode;
    text?: string;
    fontSize?: number;
    color?: string;
    bold?: boolean;
    scale?: number;
    opacity?: number;
    rotation?: number;
    layout?: WatermarkLayout;
    position?: WatermarkPosition;
    margin?: number;
    gap?: number;
    staggered?: boolean;
    format?: WatermarkFormat;
    quality?: number;
}

export interface WatermarkResult {
    buffer: Buffer;
    format: WatermarkFormat;
    mimeType: string;
}

export class ValidationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "ValidationError";
    }
}

export class InvalidImageError extends Error {
    constructor(message = "Unsupported or corrupt image") {
        super(message);
        this.name = "InvalidImageError";
    }
}

function escapeXml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

function isWatermarkFormat(format: string | undefined): format is WatermarkFormat {
    return (
        format !== undefined &&
        (ALLOWED_WATERMARK_FORMATS as readonly string[]).includes(format)
    );
}

function assertFiniteRange(
    value: number,
    min: number,
    max: number,
    name: string
): number {
    if (!Number.isFinite(value) || value < min || value > max) {
        throw new ValidationError(`${name} must be between ${min} and ${max}`);
    }
    return value;
}

async function buildTextStamp(
    text: string,
    baseWidth: number,
    fontSizePct: number,
    color: string,
    bold: boolean,
    opacity: number
): Promise<{ buffer: Buffer; width: number; height: number }> {
    const fontPx = Math.max(8, Math.round((fontSizePct / 100) * baseWidth));
    const estTextWidth = Math.ceil(0.65 * fontPx * text.length);
    const padX = Math.max(10, Math.round(fontPx * 0.45));
    const padY = Math.max(10, Math.round(fontPx * 0.4));
    const svgWidth = Math.max(16, estTextWidth + padX * 2);
    const svgHeight = Math.max(16, Math.ceil(fontPx * 1.35) + padY * 2);

    const escapedText = escapeXml(text);
    const fontWeight = bold ? "700" : "400";

    const svg = [
        `<svg xmlns="http://www.w3.org/2000/svg" width="${svgWidth}" height="${svgHeight}" viewBox="0 0 ${svgWidth} ${svgHeight}">`,
        `<text x="50%" y="50%" dominant-baseline="central" text-anchor="middle" font-family="DejaVu Sans, Arial, Helvetica, sans-serif" font-size="${fontPx}" font-weight="${fontWeight}" fill="${color}" fill-opacity="${opacity}">${escapedText}</text>`,
        `</svg>`,
    ].join("");

    const rendered = await sharp(Buffer.from(svg, "utf8"))
        .png()
        .toBuffer({ resolveWithObject: true });

    if (opacity === 0) {
        return {
            buffer: rendered.data,
            width: rendered.info.width,
            height: rendered.info.height,
        };
    }

    try {
        const trimmed = await sharp(rendered.data)
            .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 } })
            .png()
            .toBuffer({ resolveWithObject: true });

        return {
            buffer: trimmed.data,
            width: trimmed.info.width,
            height: trimmed.info.height,
        };
    } catch {
        return {
            buffer: rendered.data,
            width: rendered.info.width,
            height: rendered.info.height,
        };
    }
}

async function buildLogoStamp(
    logoBuffer: Buffer,
    baseWidth: number,
    scalePct: number,
    opacity: number
): Promise<{ buffer: Buffer; width: number; height: number }> {
    let meta: sharp.Metadata;
    try {
        meta = await sharp(logoBuffer, {
            limitInputPixels: LIMIT_INPUT_PIXELS,
            pages: 1,
        }).metadata();
    } catch {
        throw new ValidationError("Invalid or corrupt logo image");
    }

    if (!isWatermarkFormat(meta.format) || !meta.width || !meta.height) {
        throw new ValidationError("Logo must be a valid PNG, JPEG, or WebP image");
    }

    if (meta.pages && meta.pages > 1) {
        throw new ValidationError("Animated logo images are not supported");
    }

    const targetWidth = Math.max(
        1,
        Math.min(baseWidth, Math.round((scalePct / 100) * baseWidth))
    );

    const resized = await sharp(logoBuffer, {
        limitInputPixels: LIMIT_INPUT_PIXELS,
        pages: 1,
    })
        .rotate()
        .resize({ width: targetWidth })
        .ensureAlpha()
        .linear([1, 1, 1, opacity], [0, 0, 0, 0])
        .png()
        .toBuffer({ resolveWithObject: true });

    return {
        buffer: resized.data,
        width: resized.info.width,
        height: resized.info.height,
    };
}

function computeSinglePlacement(
    baseWidth: number,
    baseHeight: number,
    stampWidth: number,
    stampHeight: number,
    position: WatermarkPosition,
    marginPct: number
): { left: number; top: number } {
    const marginPx = Math.round((marginPct / 100) * baseWidth);

    let left = 0;
    if (position.endsWith("left")) {
        left = marginPx;
    } else if (position.endsWith("right")) {
        left = baseWidth - stampWidth - marginPx;
    } else {
        left = Math.round((baseWidth - stampWidth) / 2);
    }

    let top = 0;
    if (position.startsWith("top")) {
        top = marginPx;
    } else if (position.startsWith("bottom")) {
        top = baseHeight - stampHeight - marginPx;
    } else {
        top = Math.round((baseHeight - stampHeight) / 2);
    }

    const maxLeft = Math.max(0, baseWidth - stampWidth);
    const maxTop = Math.max(0, baseHeight - stampHeight);

    return {
        left: Math.max(0, Math.min(maxLeft, left)),
        top: Math.max(0, Math.min(maxTop, top)),
    };
}

async function buildTiledPatternLayer(
    baseWidth: number,
    baseHeight: number,
    stampBuffer: Buffer,
    stampWidth: number,
    stampHeight: number,
    gapPct: number,
    staggered: boolean
): Promise<Buffer> {
    const gapPx = Math.round((gapPct / 100) * baseWidth);
    const stepX = Math.max(1, stampWidth + gapPx);
    const stepY = Math.max(1, stampHeight + gapPx);

    const composites: sharp.OverlayOptions[] = [];
    const cropCache = new Map<string, Buffer>();

    let rowIndex = 0;
    for (let y = 0; y < baseHeight; y += stepY) {
        const xOffset = staggered && rowIndex % 2 === 1 ? Math.floor(stepX / 2) : 0;
        const startX = xOffset > 0 ? xOffset - stepX : 0;

        for (let x = startX; x < baseWidth; x += stepX) {
            const clipLeft = Math.max(0, x);
            const clipTop = Math.max(0, y);
            const clipRight = Math.min(baseWidth, x + stampWidth);
            const clipBottom = Math.min(baseHeight, y + stampHeight);

            const visibleW = clipRight - clipLeft;
            const visibleH = clipBottom - clipTop;

            if (visibleW <= 0 || visibleH <= 0) {
                continue;
            }

            if (composites.length >= MAX_TILE_STAMPS) {
                throw new ValidationError(
                    `Too many watermark tiles (max ${MAX_TILE_STAMPS}). Increase watermark size or gap.`
                );
            }

            const srcLeft = clipLeft - x;
            const srcTop = clipTop - y;

            let tileBuf: Buffer;
            if (
                srcLeft === 0 &&
                srcTop === 0 &&
                visibleW === stampWidth &&
                visibleH === stampHeight
            ) {
                tileBuf = stampBuffer;
            } else {
                const key = `${srcLeft}:${srcTop}:${visibleW}:${visibleH}`;
                const cached = cropCache.get(key);
                if (cached) {
                    tileBuf = cached;
                } else {
                    tileBuf = await sharp(stampBuffer)
                        .extract({
                            left: srcLeft,
                            top: srcTop,
                            width: visibleW,
                            height: visibleH,
                        })
                        .png()
                        .toBuffer();
                    cropCache.set(key, tileBuf);
                }
            }

            composites.push({
                input: tileBuf,
                left: clipLeft,
                top: clipTop,
                blend: "over",
            });
        }

        rowIndex++;
    }

    return sharp({
        create: {
            width: baseWidth,
            height: baseHeight,
            channels: 4,
            background: { r: 0, g: 0, b: 0, alpha: 0 },
        },
    })
        .composite(composites)
        .png()
        .toBuffer();
}

function encodeOutput(
    pipeline: sharp.Sharp,
    format: WatermarkFormat,
    quality: number
): sharp.Sharp {
    switch (format) {
        case "png":
            return pipeline.png();
        case "jpeg":
            return pipeline.jpeg({ quality });
        case "webp":
            return pipeline.webp({ quality });
    }
}

/**
 * Applies a text or logo watermark to an image buffer.
 */
export async function applyWatermark(
    imageBuffer: Buffer,
    logoBuffer: Buffer | undefined,
    options: WatermarkOptions
): Promise<WatermarkResult> {
    const mode = options.mode;
    if (!(ALLOWED_WATERMARK_MODES as readonly string[]).includes(mode)) {
        throw new ValidationError("Invalid watermark mode");
    }

    const fontSize = assertFiniteRange(options.fontSize ?? 5, 1, 30, "fontSize");
    const color = options.color ?? "#ffffff";
    if (!HEX_COLOR_REGEX.test(color)) {
        throw new ValidationError("color must be a valid #RRGGBB hex string");
    }
    const bold = options.bold ?? false;
    const scale = assertFiniteRange(options.scale ?? 20, 2, 100, "scale");
    const opacity = assertFiniteRange(options.opacity ?? 0.5, 0, 1, "opacity");
    const rotation = assertFiniteRange(
        options.rotation ?? 0,
        -180,
        180,
        "rotation"
    );
    const layout: WatermarkLayout = options.layout ?? "single";
    if (!(ALLOWED_WATERMARK_LAYOUTS as readonly string[]).includes(layout)) {
        throw new ValidationError("Invalid layout");
    }
    const position: WatermarkPosition = options.position ?? "bottom-right";
    if (!(ALLOWED_WATERMARK_POSITIONS as readonly string[]).includes(position)) {
        throw new ValidationError("Invalid position");
    }
    const margin = assertFiniteRange(options.margin ?? 4, 0, 20, "margin");
    const gap = assertFiniteRange(options.gap ?? 10, 0, 50, "gap");
    const staggered = options.staggered ?? false;
    const quality = assertFiniteRange(options.quality ?? 90, 1, 100, "quality");

    if (mode === "text") {
        if (
            typeof options.text !== "string" ||
            options.text.trim().length === 0 ||
            options.text.length > 100
        ) {
            throw new ValidationError(
                "text is required for text mode and must be 1-100 characters"
            );
        }
    } else if (!logoBuffer) {
        throw new ValidationError("logo image is required for logo mode");
    }

    let inputFormat: string | undefined;
    try {
        const meta = await sharp(imageBuffer, {
            limitInputPixels: LIMIT_INPUT_PIXELS,
            pages: 1,
        }).metadata();
        inputFormat = meta.format;
        if (!meta.format || !meta.width || !meta.height) {
            throw new InvalidImageError("Unsupported or corrupt image");
        }
    } catch (err) {
        if (err instanceof InvalidImageError) throw err;
        throw new InvalidImageError("Unsupported or corrupt image");
    }

    let baseBuffer: Buffer;
    let baseWidth: number;
    let baseHeight: number;
    try {
        const oriented = await sharp(imageBuffer, {
            limitInputPixels: LIMIT_INPUT_PIXELS,
            pages: 1,
        })
            .rotate()
            .ensureAlpha()
            .toBuffer({ resolveWithObject: true });

        baseBuffer = oriented.data;
        baseWidth = oriented.info.width;
        baseHeight = oriented.info.height;
    } catch {
        throw new InvalidImageError("Unsupported or corrupt image");
    }

    const targetFormat: WatermarkFormat = options.format
        ? options.format
        : isWatermarkFormat(inputFormat)
          ? inputFormat
          : "png";

    let stamp =
        mode === "text"
            ? await buildTextStamp(
                  options.text!,
                  baseWidth,
                  fontSize,
                  color,
                  bold,
                  opacity
              )
            : await buildLogoStamp(logoBuffer!, baseWidth, scale, opacity);

    if (rotation !== 0) {
        const rotated = await sharp(stamp.buffer)
            .rotate(rotation, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
            .png()
            .toBuffer({ resolveWithObject: true });

        stamp = {
            buffer: rotated.data,
            width: rotated.info.width,
            height: rotated.info.height,
        };
    }

    if (stamp.width > baseWidth || stamp.height > baseHeight) {
        const fitted = await sharp(stamp.buffer)
            .resize({
                width: baseWidth,
                height: baseHeight,
                fit: "inside",
            })
            .png()
            .toBuffer({ resolveWithObject: true });

        stamp = {
            buffer: fitted.data,
            width: fitted.info.width,
            height: fitted.info.height,
        };
    }

    let compositedPipeline: sharp.Sharp;

    if (layout === "single") {
        const { left, top } = computeSinglePlacement(
            baseWidth,
            baseHeight,
            stamp.width,
            stamp.height,
            position,
            margin
        );
        compositedPipeline = sharp(baseBuffer, {
            limitInputPixels: LIMIT_INPUT_PIXELS,
        }).composite([{ input: stamp.buffer, left, top, blend: "over" }]);
    } else {
        const patternLayer = await buildTiledPatternLayer(
            baseWidth,
            baseHeight,
            stamp.buffer,
            stamp.width,
            stamp.height,
            gap,
            staggered
        );
        compositedPipeline = sharp(baseBuffer, {
            limitInputPixels: LIMIT_INPUT_PIXELS,
        }).composite([{ input: patternLayer, left: 0, top: 0, blend: "over" }]);
    }

    if (targetFormat === "jpeg") {
        compositedPipeline = compositedPipeline.flatten({
            background: { r: 255, g: 255, b: 255 },
        });
    }

    const outBuffer = await encodeOutput(
        compositedPipeline,
        targetFormat,
        Math.round(quality)
    ).toBuffer();

    return {
        buffer: outBuffer,
        format: targetFormat,
        mimeType: `image/${targetFormat}`,
    };
}
