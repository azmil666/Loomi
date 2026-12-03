import { ASCII_FONT_STACK, AsciiTheme, CELL_ASPECT } from "./constants";

export interface CellMetrics {
    fontSize: number;
    cellW: number;
    cellH: number;
    lineHeight: number;
}

export interface PngDimensionEstimate {
    width: number;
    height: number;
    pixelRatio: number;
}

const MAX_CANVAS_DIM = 16000;
const MAX_CANVAS_PIXELS = 100_000_000;

let sharedMeasureCtx: CanvasRenderingContext2D | null = null;

function getMeasureCtx(): CanvasRenderingContext2D | null {
    if (typeof document === "undefined") return null;
    if (!sharedMeasureCtx) {
        const canvas = document.createElement("canvas");
        sharedMeasureCtx = canvas.getContext("2d");
    }
    return sharedMeasureCtx;
}

export function measureCellMetrics(fontSize: number): CellMetrics {
    const ctx = getMeasureCtx();
    let advance = fontSize * 0.6;

    if (ctx) {
        ctx.font = `${fontSize}px ${ASCII_FONT_STACK}`;
        const measured = ctx.measureText("M").width;
        if (measured > 0) {
            advance = measured;
        }
    }

    const cellW = advance;
    const cellH = cellW / CELL_ASPECT;
    return {
        fontSize,
        cellW,
        cellH,
        lineHeight: cellH,
    };
}

export function computeRenderedAspectRatio(
    cols: number,
    rows: number,
    metrics: CellMetrics
): number {
    if (rows <= 0 || metrics.cellH <= 0) return 1;
    return (cols * metrics.cellW) / (rows * metrics.cellH);
}

export function decodeColorsBase64(base64: string): Uint8Array {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

export function estimatePngDimensions(
    cols: number,
    rows: number,
    scale: 1 | 2,
    baseFontSize = 14,
    padding = 24
): PngDimensionEstimate {
    const metrics = measureCellMetrics(baseFontSize);
    const rawW = (cols * metrics.cellW + padding * 2) * scale;
    const rawH = (rows * metrics.cellH + padding * 2) * scale;

    let ratio = 1;
    if (rawW > MAX_CANVAS_DIM) {
        ratio = Math.min(ratio, MAX_CANVAS_DIM / rawW);
    }
    if (rawH > MAX_CANVAS_DIM) {
        ratio = Math.min(ratio, MAX_CANVAS_DIM / rawH);
    }
    if (rawW * rawH > MAX_CANVAS_PIXELS) {
        ratio = Math.min(ratio, Math.sqrt(MAX_CANVAS_PIXELS / (rawW * rawH)));
    }

    return {
        width: Math.max(1, Math.floor(rawW * ratio)),
        height: Math.max(1, Math.floor(rawH * ratio)),
        pixelRatio: scale * ratio,
    };
}

export function renderAsciiToCanvas(
    canvas: HTMLCanvasElement,
    ascii: string,
    cols: number,
    rows: number,
    theme: AsciiTheme,
    colorBytes: Uint8Array | null,
    fontSize: number,
    scale = 1,
    padding = 0
): boolean {
    const lines = ascii.split("\n");
    const baseMetrics = measureCellMetrics(fontSize);

    const rawW = (cols * baseMetrics.cellW + padding * 2) * scale;
    const rawH = (rows * baseMetrics.cellH + padding * 2) * scale;

    let clampRatio = 1;
    if (rawW > MAX_CANVAS_DIM) {
        clampRatio = Math.min(clampRatio, MAX_CANVAS_DIM / rawW);
    }
    if (rawH > MAX_CANVAS_DIM) {
        clampRatio = Math.min(clampRatio, MAX_CANVAS_DIM / rawH);
    }
    if (rawW * rawH > MAX_CANVAS_PIXELS) {
        clampRatio = Math.min(clampRatio, Math.sqrt(MAX_CANVAS_PIXELS / (rawW * rawH)));
    }

    const effScale = scale * clampRatio;
    const drawFontSize = fontSize * effScale;
    const drawCellW = baseMetrics.cellW * effScale;
    const drawCellH = baseMetrics.cellH * effScale;
    const drawPad = padding * effScale;

    canvas.width = Math.max(1, Math.ceil(cols * drawCellW + drawPad * 2));
    canvas.height = Math.max(1, Math.ceil(rows * drawCellH + drawPad * 2));

    const ctx = canvas.getContext("2d");
    if (!ctx) return false;

    const bg = theme === "light" ? "#ffffff" : "#0a0a0a";
    const fg = theme === "light" ? "#111111" : "#f5f5f5";

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.font = `${drawFontSize}px ${ASCII_FONT_STACK}`;
    ctx.textBaseline = "top";
    ctx.fillStyle = fg;

    for (let y = 0; y < lines.length && y < rows; y++) {
        const line = lines[y];
        const py = drawPad + y * drawCellH;
        const rowBase = y * cols;
        for (let x = 0; x < line.length && x < cols; x++) {
            const ch = line[x];
            if (ch === " ") continue;
            if (colorBytes) {
                const cOff = (rowBase + x) * 3;
                ctx.fillStyle = `rgb(${colorBytes[cOff]},${colorBytes[cOff + 1]},${colorBytes[cOff + 2]})`;
            }
            ctx.fillText(ch, drawPad + x * drawCellW, py);
        }
    }

    return true;
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

export function buildAsciiHtml(
    ascii: string,
    cols: number,
    rows: number,
    theme: AsciiTheme,
    colorBytes: Uint8Array | null,
    fontSize: number
): string {
    const metrics = measureCellMetrics(fontSize);
    const bg = theme === "light" ? "#ffffff" : "#0a0a0a";
    const fg = theme === "light" ? "#111111" : "#f5f5f5";

    let bodyContent: string;
    if (!colorBytes) {
        bodyContent = escapeHtml(ascii);
    } else {
        const lines = ascii.split("\n");
        const htmlLines: string[] = [];
        for (let y = 0; y < lines.length && y < rows; y++) {
            const line = lines[y];
            const rowBase = y * cols;
            let rowHtml = "";
            let runText = "";
            let runColor = "";

            for (let x = 0; x < line.length && x < cols; x++) {
                const cOff = (rowBase + x) * 3;
                const cellColor = `rgb(${colorBytes[cOff]},${colorBytes[cOff + 1]},${colorBytes[cOff + 2]})`;
                if (cellColor !== runColor) {
                    if (runText.length > 0) {
                        rowHtml += `<span style="color:${runColor}">${escapeHtml(runText)}</span>`;
                    }
                    runColor = cellColor;
                    runText = line[x];
                } else {
                    runText += line[x];
                }
            }
            if (runText.length > 0) {
                rowHtml += `<span style="color:${runColor}">${escapeHtml(runText)}</span>`;
            }
            htmlLines.push(rowHtml);
        }
        bodyContent = htmlLines.join("\n");
    }

    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Loomi ASCII Art</title>
<style>
  body {
    margin: 0;
    padding: 24px;
    background: ${bg};
    color: ${fg};
  }
  pre {
    margin: 0;
    font-family: ${ASCII_FONT_STACK};
    font-size: ${fontSize}px;
    line-height: ${metrics.lineHeight.toFixed(3)}px;
    letter-spacing: 0;
    font-variant-ligatures: none;
    font-kerning: none;
    white-space: pre;
    overflow-x: auto;
  }
</style>
</head>
<body>
<pre>${bodyContent}</pre>
</body>
</html>`;
}
