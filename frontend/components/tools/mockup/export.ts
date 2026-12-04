import { resolveOpaqueFallbackColor } from "./backgrounds";
import { DrawableImage, getDrawableSize } from "./helpers";
import { renderMockup } from "./render";
import { ExportFormat, MockupLayout, MockupOptions } from "./types";

const FORMAT_MIME: Record<ExportFormat, string> = {
    png: "image/png",
    jpeg: "image/jpeg",
    webp: "image/webp",
};

export interface ExportResult {
    blob: Blob;
    layout: MockupLayout;
    usedOpaqueFallback: boolean;
}

export async function exportMockupToBlob(
    image: DrawableImage,
    options: MockupOptions,
    exportScale = options.exportScale
): Promise<ExportResult> {
    if (typeof document === "undefined") {
        throw new Error("Canvas export is only available in the browser.");
    }

    if (document.fonts) {
        await document.fonts.ready;
    }

    const usedOpaqueFallback =
        options.exportFormat === "jpeg" &&
        options.background.type === "transparent";

    const renderOpts: MockupOptions = usedOpaqueFallback
        ? {
              ...options,
              background: {
                  type: "solid",
                  color: resolveOpaqueFallbackColor(options.background),
              },
          }
        : options;

    const { w: imgW, h: imgH } = getDrawableSize(image);
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
        throw new Error("Could not acquire 2D canvas context for export.");
    }

    // First compute layout to size canvas before rendering
    const { computeLayout } = await import("./layout");
    const preLayout = computeLayout(imgW, imgH, renderOpts, exportScale);
    canvas.width = preLayout.canvasW;
    canvas.height = preLayout.canvasH;

    const layout = renderMockup(ctx, image, renderOpts, exportScale, {
        isPreview: false,
    });

    const mime = FORMAT_MIME[options.exportFormat];
    const quality =
        options.exportFormat === "png"
            ? undefined
            : Math.max(0.1, Math.min(1, options.exportQuality));

    const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
            (result) => {
                if (!result) {
                    reject(
                        new Error(
                            `Export failed: ${options.exportFormat.toUpperCase()} is not supported by this browser.`
                        )
                    );
                    return;
                }
                if (result.type && result.type !== mime) {
                    reject(
                        new Error(
                            `${options.exportFormat.toUpperCase()} export is not supported by this browser.`
                        )
                    );
                    return;
                }
                resolve(result);
            },
            mime,
            quality
        );
    });

    return { blob, layout, usedOpaqueFallback };
}

export async function downloadMockup(
    image: DrawableImage,
    options: MockupOptions,
    filenameBase = "loomi-mockup"
): Promise<Omit<ExportResult, "blob">> {
    const { blob, layout, usedOpaqueFallback } = await exportMockupToBlob(
        image,
        options,
        options.exportScale
    );

    const ext = options.exportFormat === "jpeg" ? "jpg" : options.exportFormat;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${filenameBase}-${layout.canvasW}x${layout.canvasH}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    return { layout, usedOpaqueFallback };
}

export async function copyMockupToClipboard(
    image: DrawableImage,
    options: MockupOptions
): Promise<MockupLayout> {
    if (
        typeof navigator === "undefined" ||
        !navigator.clipboard ||
        typeof ClipboardItem === "undefined"
    ) {
        throw new Error(
            "Clipboard image copy is not supported in this browser."
        );
    }

    const { blob, layout } = await exportMockupToBlob(
        image,
        { ...options, exportFormat: "png" },
        options.exportScale
    );

    await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob }),
    ]);

    return layout;
}
