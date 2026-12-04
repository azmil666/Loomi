"use client";

import ArrowNarrowLeftIcon from "@/components/ui/arrow-narrow-left-icon";
import { Check, Copy, Download } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import ControlsPanel from "./mockup/ControlsPanel";
import DropZone, { validateMockupFile } from "./mockup/DropZone";
import { copyMockupToClipboard, downloadMockup } from "./mockup/export";
import { computeLayout } from "./mockup/layout";
import { DEFAULT_MOCKUP_OPTIONS } from "./mockup/presets";
import { renderMockup } from "./mockup/render";
import { ExportFormat, ExportScale, MockupOptions } from "./mockup/types";

function createSampleScreenshot(): HTMLCanvasElement {
    const c = document.createElement("canvas");
    c.width = 1280;
    c.height = 800;
    const ctx = c.getContext("2d");
    if (!ctx) return c;

    const grad = ctx.createLinearGradient(0, 0, 1280, 800);
    grad.addColorStop(0, "#18181b");
    grad.addColorStop(1, "#09090b");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1280, 800);

    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fillRect(64, 64, 1152, 672);

    ctx.fillStyle = "#ffffff";
    ctx.font = "600 44px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("Drop or paste a screenshot", 112, 180);

    ctx.fillStyle = "#a1a1aa";
    ctx.font = "400 24px -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillText("PNG, JPEG, WebP, AVIF, or GIF — 100% client-side", 112, 232);

    return c;
}

export default function MockupTool() {
    const router = useRouter();
    const [options, setOptions] = useState<MockupOptions>(DEFAULT_MOCKUP_OPTIONS);
    const [fileName, setFileName] = useState<string | null>(null);
    const [imageSize, setImageSize] = useState<{ w: number; h: number }>({
        w: 1280,
        h: 800,
    });
    const [exporting, setExporting] = useState(false);
    const [copied, setCopied] = useState(false);

    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const imageRef = useRef<HTMLImageElement | HTMLCanvasElement | null>(null);
    const objectUrlRef = useRef<string | null>(null);
    const rafRef = useRef<number | null>(null);

    const estimatedOutput = useMemo(
        () =>
            computeLayout(
                imageSize.w,
                imageSize.h,
                options,
                options.exportScale
            ),
        [imageSize.w, imageSize.h, options]
    );

    const drawPreview = useCallback(() => {
        const canvas = canvasRef.current;
        const container = containerRef.current;
        if (!canvas || !container) return;

        if (!imageRef.current) {
            imageRef.current = createSampleScreenshot();
        }
        const img = imageRef.current;
        const imgW = "naturalWidth" in img ? img.naturalWidth : img.width;
        const imgH = "naturalHeight" in img ? img.naturalHeight : img.height;

        const baseLayout = computeLayout(imgW, imgH, options, 1);
        const maxW = Math.max(240, container.clientWidth - 48);
        const maxH = 540;
        const dpr =
            typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
        const cssScale = Math.min(
            maxW / baseLayout.canvasW,
            maxH / baseLayout.canvasH,
            1
        );
        const previewScale = cssScale * dpr;

        const previewLayout = computeLayout(imgW, imgH, options, previewScale);
        canvas.width = previewLayout.canvasW;
        canvas.height = previewLayout.canvasH;
        canvas.style.width = `${Math.round(previewLayout.canvasW / dpr)}px`;
        canvas.style.height = `${Math.round(previewLayout.canvasH / dpr)}px`;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        renderMockup(ctx, img, options, previewScale, { isPreview: true });
    }, [options]);

    const scheduleDraw = useCallback(() => {
        if (rafRef.current !== null) {
            cancelAnimationFrame(rafRef.current);
        }
        rafRef.current = requestAnimationFrame(() => {
            rafRef.current = null;
            drawPreview();
        });
    }, [drawPreview]);

    const loadImageFile = useCallback(
        (file: File) => {
            const err = validateMockupFile(file);
            if (err) {
                toast.error(err);
                return;
            }

            const nextUrl = URL.createObjectURL(file);
            const img = new Image();
            img.onload = () => {
                if (objectUrlRef.current) {
                    URL.revokeObjectURL(objectUrlRef.current);
                }
                objectUrlRef.current = nextUrl;
                imageRef.current = img;
                setFileName(file.name || "Pasted image");
                setImageSize({ w: img.naturalWidth, h: img.naturalHeight });
                scheduleDraw();
                if (file.type === "image/gif") {
                    toast.info("Using the first frame of the GIF.");
                }
            };
            img.onerror = () => {
                URL.revokeObjectURL(nextUrl);
                toast.error("Failed to decode image. Please try another file.");
            };
            img.src = nextUrl;
        },
        [scheduleDraw]
    );

    useEffect(() => {
        let cancelled = false;
        const ready =
            typeof document !== "undefined" && document.fonts
                ? document.fonts.ready
                : Promise.resolve();
        ready.then(() => {
            if (!cancelled) {
                scheduleDraw();
            }
        });
        const onResize = () => scheduleDraw();
        window.addEventListener("resize", onResize);
        return () => {
            cancelled = true;
            window.removeEventListener("resize", onResize);
            if (rafRef.current !== null) {
                cancelAnimationFrame(rafRef.current);
            }
        };
    }, [scheduleDraw]);

    // Window paste listener for Cmd/Ctrl+V image paste
    useEffect(() => {
        const handlePaste = (e: ClipboardEvent) => {
            const items = e.clipboardData?.items;
            if (!items) return;
            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                if (item.kind === "file" && item.type.startsWith("image/")) {
                    const file = item.getAsFile();
                    if (file) {
                        e.preventDefault();
                        loadImageFile(file);
                        return;
                    }
                }
            }
        };
        window.addEventListener("paste", handlePaste);
        return () => {
            window.removeEventListener("paste", handlePaste);
        };
    }, [loadImageFile]);

    // Revoke any active object URL on unmount
    useEffect(() => {
        return () => {
            if (objectUrlRef.current) {
                URL.revokeObjectURL(objectUrlRef.current);
                objectUrlRef.current = null;
            }
        };
    }, []);

    const handleReset = useCallback(() => {
        setOptions(DEFAULT_MOCKUP_OPTIONS);
    }, []);

    const handleDownload = async () => {
        if (!imageRef.current) return;
        setExporting(true);
        try {
            const base = fileName
                ? fileName.replace(/\.[^/.]+$/, "")
                : "loomi-mockup";
            const { layout, usedOpaqueFallback } = await downloadMockup(
                imageRef.current,
                options,
                base
            );
            if (layout.clamped) {
                toast.info(
                    `Output auto-clamped to ${layout.canvasW} × ${layout.canvasH} px to stay within browser limits.`
                );
            }
            if (usedOpaqueFallback) {
                toast.info(
                    "JPEG does not support transparency — filled with white."
                );
            }
            toast.success(
                `Exported ${options.exportFormat.toUpperCase()} (${layout.canvasW} × ${layout.canvasH} px)`
            );
        } catch (err) {
            toast.error(
                err instanceof Error ? err.message : "Export failed."
            );
        } finally {
            setExporting(false);
        }
    };

    const handleCopy = async () => {
        if (!imageRef.current) return;
        setExporting(true);
        try {
            const layout = await copyMockupToClipboard(
                imageRef.current,
                options
            );
            if (layout.clamped) {
                toast.info(
                    `Clipboard PNG auto-clamped to ${layout.canvasW} × ${layout.canvasH} px.`
                );
            }
            setCopied(true);
            toast.success("Copied PNG to clipboard");
            setTimeout(() => setCopied(false), 1800);
        } catch (err) {
            toast.error(
                err instanceof Error
                    ? err.message
                    : "Failed to copy image to clipboard."
            );
        } finally {
            setExporting(false);
        }
    };

    return (
        <main className="min-h-screen bg-neutral-950 text-neutral-50 py-35 px-6">
            <div className="mx-auto w-full max-w-6xl">
                <header className="mb-10 flex items-start gap-4">
                    <button
                        type="button"
                        onClick={() => router.back()}
                        aria-label="Go back"
                        className="group flex items-center justify-center w-10 h-10 transition-all duration-200"
                    >
                        <ArrowNarrowLeftIcon className="w-5 h-5 text-neutral-400 group-hover:text-white transition-colors duration-200" />
                    </button>

                    <div>
                        <h1 className="text-4xl font-bold tracking-tighter text-white">
                            Mockup Framer
                        </h1>
                        <p className="mt-2 text-neutral-400">
                            Frame screenshots in browser, macOS, or iPhone mockups with custom gradients, shadows, and Retina-sharp export.
                        </p>
                    </div>
                </header>

                <div className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6 items-start">
                    <ControlsPanel
                        options={options}
                        onChange={setOptions}
                        onReset={handleReset}
                    />

                    <div className="flex flex-col gap-4 lg:sticky lg:top-8">
                        <DropZone
                            fileName={fileName}
                            imageSize={fileName ? imageSize : null}
                            onFileSelect={loadImageFile}
                        />

                        <div
                            ref={containerRef}
                            className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-6 shadow-2xl flex flex-col items-center justify-center min-h-[420px]"
                        >
                            <canvas
                                ref={canvasRef}
                                aria-label="Mockup preview canvas"
                                className="rounded-lg max-w-full"
                            />
                            <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-xs text-neutral-400">
                                <span>
                                    Output:{" "}
                                    <strong className="text-neutral-200 font-medium">
                                        {estimatedOutput.canvasW} ×{" "}
                                        {estimatedOutput.canvasH} px
                                    </strong>
                                </span>
                                {estimatedOutput.clamped && (
                                    <span className="text-amber-400">
                                        (Auto-clamped to browser canvas limits)
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Export Bar */}
                        <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-4 flex flex-wrap items-center justify-between gap-4">
                            <div className="flex flex-wrap items-center gap-3">
                                <div
                                    className="flex items-center rounded-lg bg-neutral-950 border border-neutral-800 p-0.5"
                                    role="group"
                                    aria-label="Export format"
                                >
                                    {(["png", "jpeg", "webp"] as ExportFormat[]).map(
                                        (fmt) => (
                                            <button
                                                key={fmt}
                                                type="button"
                                                aria-pressed={
                                                    options.exportFormat === fmt
                                                }
                                                onClick={() =>
                                                    setOptions({
                                                        ...options,
                                                        exportFormat: fmt,
                                                    })
                                                }
                                                className={`px-2.5 py-1 rounded-md text-xs font-medium uppercase transition ${
                                                    options.exportFormat === fmt
                                                        ? "bg-white text-neutral-950"
                                                        : "text-neutral-400 hover:text-white"
                                                }`}
                                            >
                                                {fmt}
                                            </button>
                                        )
                                    )}
                                </div>

                                <div
                                    className="flex items-center rounded-lg bg-neutral-950 border border-neutral-800 p-0.5"
                                    role="group"
                                    aria-label="Export scale"
                                >
                                    {([1, 2, 3] as ExportScale[]).map((s) => (
                                        <button
                                            key={s}
                                            type="button"
                                            aria-pressed={
                                                options.exportScale === s
                                            }
                                            onClick={() =>
                                                setOptions({
                                                    ...options,
                                                    exportScale: s,
                                                })
                                            }
                                            className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                                                options.exportScale === s
                                                    ? "bg-white text-neutral-950"
                                                    : "text-neutral-400 hover:text-white"
                                            }`}
                                        >
                                            {s}x
                                        </button>
                                    ))}
                                </div>

                                {options.exportFormat !== "png" && (
                                    <label className="flex items-center gap-2 text-xs text-neutral-400">
                                        <span>
                                            Quality{" "}
                                            {Math.round(
                                                options.exportQuality * 100
                                            )}
                                            %
                                        </span>
                                        <input
                                            type="range"
                                            min={0.1}
                                            max={1}
                                            step={0.05}
                                            value={options.exportQuality}
                                            onChange={(e) =>
                                                setOptions({
                                                    ...options,
                                                    exportQuality: Number(
                                                        e.target.value
                                                    ),
                                                })
                                            }
                                            className="w-20 accent-white cursor-pointer"
                                        />
                                    </label>
                                )}
                            </div>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={exporting}
                                    onClick={handleCopy}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium bg-neutral-900 border border-neutral-800 text-neutral-200 hover:bg-neutral-800 hover:text-white disabled:opacity-50 transition"
                                >
                                    {copied ? (
                                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                                    ) : (
                                        <Copy className="w-3.5 h-3.5" />
                                    )}
                                    Copy PNG
                                </button>

                                <button
                                    type="button"
                                    disabled={exporting}
                                    onClick={handleDownload}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-white text-neutral-950 hover:bg-neutral-200 disabled:opacity-50 transition"
                                >
                                    <Download className="w-3.5 h-3.5" />
                                    Download
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </main>
    );
}
