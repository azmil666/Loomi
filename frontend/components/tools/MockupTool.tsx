"use client";

import ArrowNarrowLeftIcon from "@/components/ui/arrow-narrow-left-icon";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ControlsPanel from "./mockup/ControlsPanel";
import { computeLayout } from "./mockup/layout";
import { DEFAULT_MOCKUP_OPTIONS } from "./mockup/presets";
import { renderMockup } from "./mockup/render";
import { MockupOptions } from "./mockup/types";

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
    const [imageSize, setImageSize] = useState<{ w: number; h: number }>({
        w: 1280,
        h: 800,
    });
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const containerRef = useRef<HTMLDivElement | null>(null);
    const imageRef = useRef<HTMLImageElement | HTMLCanvasElement | null>(null);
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
        const maxH = 560;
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

    const handleReset = useCallback(() => {
        setOptions(DEFAULT_MOCKUP_OPTIONS);
        setImageSize((prev) => ({ ...prev }));
    }, []);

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
                    </div>
                </div>
            </div>
        </main>
    );
}
