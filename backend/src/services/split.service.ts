import sharp from "sharp";

export const ALLOWED_SPLIT_FORMATS = ["png", "jpeg", "webp"] as const;
export type SplitFormat = (typeof ALLOWED_SPLIT_FORMATS)[number];

export const MAX_GRID_DIMENSION = 10;
export const MIN_GRID_DIMENSION = 1;
const LIMIT_INPUT_PIXELS = 50_000_000;

export interface GridCell {
    row: number;
    col: number;
    left: number;
    top: number;
    width: number;
    height: number;
}

export interface SliceOptions {
    rows: number;
    cols: number;
    format?: SplitFormat;
    reverse?: boolean;
}

export interface SplitTile {
    name: string;
    buffer: Buffer;
}

export class SplitValidationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "SplitValidationError";
    }
}

export class InvalidImageError extends Error {
    constructor(message = "Unsupported or corrupt image") {
        super(message);
        this.name = "InvalidImageError";
    }
}

/**
 * Computes a grid of pixel-exact crop rectangles for an image.
 * Uses floor division and assigns any remainder pixels to the last row/column.
 */
export function computeGrid(
    width: number,
    height: number,
    rows: number,
    cols: number
): GridCell[] {
    if (
        !Number.isInteger(width) ||
        !Number.isInteger(height) ||
        width < 1 ||
        height < 1
    ) {
        throw new SplitValidationError("Image dimensions must be positive integers");
    }

    if (
        !Number.isInteger(rows) ||
        !Number.isInteger(cols) ||
        rows < MIN_GRID_DIMENSION ||
        cols < MIN_GRID_DIMENSION ||
        rows > MAX_GRID_DIMENSION ||
        cols > MAX_GRID_DIMENSION
    ) {
        throw new SplitValidationError(
            `Rows and cols must be integers between ${MIN_GRID_DIMENSION} and ${MAX_GRID_DIMENSION}`
        );
    }

    if (rows * cols < 2) {
        throw new SplitValidationError("Grid must produce at least 2 tiles (rows * cols >= 2)");
    }

    const baseWidth = Math.floor(width / cols);
    const baseHeight = Math.floor(height / rows);

    if (baseWidth < 1 || baseHeight < 1) {
        throw new SplitValidationError(
            "Image is too small to split into the requested grid (each tile must be at least 1x1 px)"
        );
    }

    const cells: GridCell[] = [];

    for (let row = 1; row <= rows; row++) {
        const top = (row - 1) * baseHeight;
        const tileHeight =
            row === rows ? height - baseHeight * (rows - 1) : baseHeight;

        for (let col = 1; col <= cols; col++) {
            const left = (col - 1) * baseWidth;
            const tileWidth =
                col === cols ? width - baseWidth * (cols - 1) : baseWidth;

            cells.push({
                row,
                col,
                left,
                top,
                width: tileWidth,
                height: tileHeight,
            });
        }
    }

    return cells;
}

function encodeTile(pipeline: sharp.Sharp, format: SplitFormat): sharp.Sharp {
    switch (format) {
        case "png":
            return pipeline.png();
        case "jpeg":
            return pipeline.jpeg();
        case "webp":
            return pipeline.webp();
    }
}

function isSplitFormat(format: string | undefined): format is SplitFormat {
    return (
        format !== undefined &&
        (ALLOWED_SPLIT_FORMATS as readonly string[]).includes(format)
    );
}

/**
 * Slices an image buffer into a grid of tiles, respecting EXIF orientation.
 */
export async function sliceImage(
    buffer: Buffer,
    options: SliceOptions
): Promise<SplitTile[]> {
    const { rows, cols, format, reverse = false } = options;

    let inputFormat: string | undefined;
    try {
        const meta = await sharp(buffer, {
            limitInputPixels: LIMIT_INPUT_PIXELS,
        }).metadata();
        inputFormat = meta.format;
    } catch {
        throw new InvalidImageError("Unsupported or corrupt image");
    }

    let rotatedBuffer: Buffer;
    let orientedWidth: number;
    let orientedHeight: number;
    try {
        const oriented = await sharp(buffer, {
            limitInputPixels: LIMIT_INPUT_PIXELS,
        })
            .rotate()
            .toBuffer({ resolveWithObject: true });

        rotatedBuffer = oriented.data;
        orientedWidth = oriented.info.width;
        orientedHeight = oriented.info.height;
    } catch {
        throw new InvalidImageError("Unsupported or corrupt image");
    }

    const targetFormat: SplitFormat = format
        ? format
        : isSplitFormat(inputFormat)
          ? inputFormat
          : "png";

    const cells = computeGrid(orientedWidth, orientedHeight, rows, cols);
    const totalTiles = cells.length;
    const padLength = Math.max(2, String(totalTiles).length);

    const tiles: SplitTile[] = [];

    for (let i = 0; i < totalTiles; i++) {
        const cell = cells[i];
        const seqNumber = reverse ? totalTiles - i : i + 1;
        const paddedNumber = String(seqNumber).padStart(padLength, "0");
        const name = `tile_${paddedNumber}_r${cell.row}_c${cell.col}.${targetFormat}`;

        const extracted = sharp(rotatedBuffer, {
            limitInputPixels: LIMIT_INPUT_PIXELS,
        }).extract({
            left: cell.left,
            top: cell.top,
            width: cell.width,
            height: cell.height,
        });

        const tileBuffer = await encodeTile(extracted, targetFormat).toBuffer();
        tiles.push({ name, buffer: tileBuffer });
    }

    return tiles;
}
