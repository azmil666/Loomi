import sharp from "sharp";
import {
    AsciiOptions,
    AsciiResult,
    CHARSETS,
    DEFAULT_ASCII_WIDTH,
    DEFAULT_BRIGHTNESS,
    DEFAULT_CONTRAST,
    DEFAULT_EDGE,
    DEFAULT_GAMMA,
    DEFAULT_SHARPEN,
    MAX_BRIGHTNESS,
    MAX_CONTRAST,
    MAX_EDGE,
    MAX_GAMMA,
    MAX_SHARPEN,
    MIN_BRIGHTNESS,
    MIN_CONTRAST,
    MIN_EDGE,
    MIN_GAMMA,
    MIN_SHARPEN,
} from "./ascii/constants";
import {
    applyAutoLevels,
    applySobelEdges,
    applyToneControls,
    applyUnsharpMask,
    clamp,
    computeGridDimensions,
    quantizeToAscii,
    rgbBufferToLuminance,
} from "./ascii/pipeline";

export * from "./ascii/constants";

const SUPPORTED_FORMATS = new Set([
    "jpeg",
    "png",
    "webp",
    "avif",
    "gif",
    "tiff",
    "svg",
    "heif",
]);

export class InvalidImageError extends Error {
    constructor(message = "Unsupported or corrupt image") {
        super(message);
        this.name = "InvalidImageError";
    }
}

function resolveRamp(options: AsciiOptions): string {
    if (options.charset === "custom") {
        const custom = options.customCharset ?? "";
        if (custom.length < 2 || custom.length > 64) {
            throw new Error("Custom charset must be between 2 and 64 characters");
        }
        return custom;
    }
    return CHARSETS[options.charset];
}

function supersampleRgbaToGrid(
    rgba2x: Buffer,
    cols: number,
    rows: number,
    bgVal: number
): { rgb: Uint8Array; alphaMask: Uint8Array } {
    const rgb = new Uint8Array(cols * rows * 3);
    const alphaMask = new Uint8Array(cols * rows);
    const stride = cols * 2 * 4;

    for (let y = 0; y < rows; y++) {
        const y2 = y * 2;
        const r0 = y2 * stride;
        const r1 = (y2 + 1) * stride;
        for (let x = 0; x < cols; x++) {
            const xOff = x * 2 * 4;
            const i00 = r0 + xOff;
            const i01 = i00 + 4;
            const i10 = r1 + xOff;
            const i11 = i10 + 4;

            const aSum =
                rgba2x[i00 + 3] +
                rgba2x[i01 + 3] +
                rgba2x[i10 + 3] +
                rgba2x[i11 + 3];
            const aNorm = aSum / (4 * 255);

            const rAvg =
                (rgba2x[i00] * rgba2x[i00 + 3] +
                    rgba2x[i01] * rgba2x[i01 + 3] +
                    rgba2x[i10] * rgba2x[i10 + 3] +
                    rgba2x[i11] * rgba2x[i11 + 3]) /
                (4 * 255);
            const gAvg =
                (rgba2x[i00 + 1] * rgba2x[i00 + 3] +
                    rgba2x[i01 + 1] * rgba2x[i01 + 3] +
                    rgba2x[i10 + 1] * rgba2x[i10 + 3] +
                    rgba2x[i11 + 1] * rgba2x[i11 + 3]) /
                (4 * 255);
            const bAvg =
                (rgba2x[i00 + 2] * rgba2x[i00 + 3] +
                    rgba2x[i01 + 2] * rgba2x[i01 + 3] +
                    rgba2x[i10 + 2] * rgba2x[i10 + 3] +
                    rgba2x[i11 + 2] * rgba2x[i11 + 3]) /
                (4 * 255);

            const bgContrib = bgVal * (1 - aNorm);
            const cellIdx = y * cols + x;
            const outOff = cellIdx * 3;

            rgb[outOff] = Math.round(clamp(rAvg + bgContrib, 0, 255));
            rgb[outOff + 1] = Math.round(clamp(gAvg + bgContrib, 0, 255));
            rgb[outOff + 2] = Math.round(clamp(bAvg + bgContrib, 0, 255));
            alphaMask[cellIdx] = aNorm < 0.05 ? 0 : 1;
        }
    }

    return { rgb, alphaMask };
}

export async function generateAsciiFromBuffer(
    buffer: Buffer,
    options: Partial<AsciiOptions> = {}
): Promise<AsciiResult> {
    const opts: AsciiOptions = {
        width: options.width ?? DEFAULT_ASCII_WIDTH,
        charset: options.charset ?? "standard",
        customCharset: options.customCharset,
        contrast: clamp(options.contrast ?? DEFAULT_CONTRAST, MIN_CONTRAST, MAX_CONTRAST),
        brightness: clamp(
            options.brightness ?? DEFAULT_BRIGHTNESS,
            MIN_BRIGHTNESS,
            MAX_BRIGHTNESS
        ),
        gamma: clamp(options.gamma ?? DEFAULT_GAMMA, MIN_GAMMA, MAX_GAMMA),
        sharpen: clamp(options.sharpen ?? DEFAULT_SHARPEN, MIN_SHARPEN, MAX_SHARPEN),
        autoLevels: options.autoLevels ?? true,
        dither: options.dither ?? "none",
        edge: clamp(options.edge ?? DEFAULT_EDGE, MIN_EDGE, MAX_EDGE),
        color: options.color ?? false,
        theme: options.theme ?? "dark",
        invert: options.invert ?? false,
    };

    const ramp = resolveRamp(opts);

    let meta: sharp.Metadata;
    try {
        meta = await sharp(buffer, {
            failOn: "none",
            limitInputPixels: 50_000_000,
            pages: 1,
        }).metadata();
    } catch {
        throw new InvalidImageError("Unsupported or corrupt image");
    }

    if (
        !meta.format ||
        !SUPPORTED_FORMATS.has(meta.format) ||
        !meta.width ||
        !meta.height
    ) {
        throw new InvalidImageError("Unsupported or corrupt image");
    }

    const isRotated =
        typeof meta.orientation === "number" &&
        meta.orientation >= 5 &&
        meta.orientation <= 8;
    const srcWidth = isRotated ? meta.height : meta.width;
    const srcHeight = isRotated ? meta.width : meta.height;

    const { cols, rows, cellAspect } = computeGridDimensions(
        srcWidth,
        srcHeight,
        opts.width
    );

    let rgba2x: Buffer;
    try {
        rgba2x = await sharp(buffer, {
            failOn: "none",
            limitInputPixels: 50_000_000,
            pages: 1,
        })
            .rotate()
            .ensureAlpha()
            .resize({
                width: cols * 2,
                height: rows * 2,
                fit: "fill",
                kernel: sharp.kernel.lanczos3,
            })
            .raw()
            .toBuffer();
    } catch {
        throw new InvalidImageError("Unsupported or corrupt image");
    }

    const bgVal = opts.theme === "light" ? 255 : 0;
    const { rgb, alphaMask } = supersampleRgbaToGrid(rgba2x, cols, rows, bgVal);

    let lum = rgbBufferToLuminance(rgb, cols * rows);
    if (opts.autoLevels) {
        lum = applyAutoLevels(lum, 0.01, 0.99);
    }
    lum = applyToneControls(lum, opts.contrast, opts.brightness, opts.gamma);
    lum = applyUnsharpMask(lum, cols, rows, opts.sharpen);
    lum = applySobelEdges(lum, cols, rows, opts.edge);

    const flipMapping = (opts.theme === "light") !== opts.invert;
    const rawAscii = quantizeToAscii(lum, cols, rows, ramp, opts.dither, flipMapping);

    const asciiLines = rawAscii.split("\n");
    for (let y = 0; y < rows; y++) {
        let rowChars = "";
        let modified = false;
        const rowOffset = y * cols;
        for (let x = 0; x < cols; x++) {
            if (alphaMask[rowOffset + x] === 0) {
                rowChars += " ";
                modified = true;
            } else {
                rowChars += asciiLines[y][x];
            }
        }
        if (modified) {
            asciiLines[y] = rowChars;
        }
    }

    const result: AsciiResult = {
        ascii: asciiLines.join("\n"),
        width: cols,
        height: rows,
        cellAspect,
    };

    if (opts.color) {
        result.colors = Buffer.from(rgb).toString("base64");
    }

    return result;
}
