import sharp from "sharp";

export const CHARSETS = {
    standard: "@%#*+=-:. ",
    detailed:
        "$@B%8&WM#*oahkbdpqwmZO0QLCJUYXzcvunxrjft/\\|()1{}[]?-_+~<>i!lI;:,\"^`'. ",
    blocks: "█▓▒░ ",
    binary: "10 ",
} as const;

export type AsciiCharset = keyof typeof CHARSETS;

export const allowedCharsets = Object.keys(CHARSETS) as AsciiCharset[];

export interface AsciiOptions {
    width: number;
    charset: AsciiCharset;
    invert: boolean;
    contrast: number;
}

export interface AsciiResult {
    ascii: string;
    width: number;
    height: number;
}

export async function generateAsciiFromBuffer(
    buffer: Buffer,
    options: AsciiOptions
): Promise<AsciiResult> {
    const meta = await sharp(buffer).metadata();
    if (!meta.width || !meta.height) {
        throw new Error("Invalid image");
    }

    const isRotated =
        typeof meta.orientation === "number" &&
        meta.orientation >= 5 &&
        meta.orientation <= 8;
    const srcWidth = isRotated ? meta.height : meta.width;
    const srcHeight = isRotated ? meta.width : meta.height;

    const cols = Math.max(40, Math.min(240, Math.round(options.width)));
    const rows = Math.max(1, Math.round((srcHeight / srcWidth) * cols * 0.5));
    const contrast = Math.max(0.5, Math.min(2.0, options.contrast));

    let pipeline = sharp(buffer).rotate();

    if (meta.hasAlpha) {
        pipeline = pipeline.flatten({
            background: options.invert
                ? { r: 255, g: 255, b: 255 }
                : { r: 0, g: 0, b: 0 },
        });
    }

    if (Math.abs(contrast - 1.0) > 1e-6) {
        pipeline = pipeline.linear(contrast, -(128 * contrast) + 128);
    }

    const raw = await pipeline
        .resize({ width: cols, height: rows, fit: "fill" })
        .grayscale()
        .raw()
        .toBuffer();

    const ramp = CHARSETS[options.charset];
    const maxIndex = ramp.length - 1;
    const lines: string[] = [];

    for (let y = 0; y < rows; y++) {
        let line = "";
        const rowOffset = y * cols;
        for (let x = 0; x < cols; x++) {
            const pixel = raw[rowOffset + x];
            const normalized = options.invert ? pixel / 255 : (255 - pixel) / 255;
            const charIndex = Math.round(normalized * maxIndex);
            line += ramp[charIndex];
        }
        lines.push(line);
    }

    return {
        ascii: lines.join("\n"),
        width: cols,
        height: rows,
    };
}
