"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FileUpload } from "@/components/ui/file-upload";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { MorphingSquare } from "@/components/ui/morphing-square";
import {
    ArrowLeft,
    Code2,
    Copy,
    Download,
    Image as ImageIcon,
    RefreshCw,
} from "lucide-react";
import Link from "next/link";
import {
    ASCII_FONT_STACK,
    ASCII_PRESETS,
    AsciiParams,
    AsciiResponse,
    CHARSET_OPTIONS,
    CharsetOption,
    DEFAULT_ASCII_PARAMS,
    DEFAULT_FONT_SIZE,
    DITHER_OPTIONS,
    DitherMode,
    MAX_ASCII_WIDTH,
    MAX_FILE_SIZE_BYTES,
    MAX_FONT_SIZE,
    MIN_ASCII_WIDTH,
    MIN_FONT_SIZE,
    ViewMode,
} from "./ascii/constants";
import {
    CellMetrics,
    buildAsciiHtml,
    decodeColorsBase64,
    estimatePngDimensions,
    measureCellMetrics,
    renderAsciiToCanvas,
} from "./ascii/metrics";

const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

const ALLOWED_TYPES = [
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/avif",
    "image/gif",
    "image/tiff",
];

interface ColorRun {
    text: string;
    color: string;
}

function buildColoredLines(
    ascii: string,
    cols: number,
    rows: number,
    colorBytes: Uint8Array
): ColorRun[][] {
    const lines = ascii.split("\n");
    const result: ColorRun[][] = [];

    for (let y = 0; y < lines.length && y < rows; y++) {
        const line = lines[y];
        const rowBase = y * cols;
        const runs: ColorRun[] = [];
        let runText = "";
        let runColor = "";

        for (let x = 0; x < line.length && x < cols; x++) {
            const cOff = (rowBase + x) * 3;
            const cellColor = `rgb(${colorBytes[cOff]},${colorBytes[cOff + 1]},${colorBytes[cOff + 2]})`;
            if (cellColor !== runColor) {
                if (runText.length > 0) {
                    runs.push({ text: runText, color: runColor });
                }
                runColor = cellColor;
                runText = line[x];
            } else {
                runText += line[x];
            }
        }
        if (runText.length > 0) {
            runs.push({ text: runText, color: runColor });
        }
        result.push(runs);
    }

    return result;
}

export default function AsciiTool() {
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [result, setResult] = useState<AsciiResponse | null>(null);
    const [params, setParams] = useState<AsciiParams>(DEFAULT_ASCII_PARAMS);
    const [fontSize, setFontSize] = useState(DEFAULT_FONT_SIZE);
    const [exportScale, setExportScale] = useState<1 | 2>(1);
    const [viewMode, setViewMode] = useState<ViewMode>("ascii");
    const [loading, setLoading] = useState(false);
    const [metrics, setMetrics] = useState<CellMetrics>(() =>
        measureCellMetrics(DEFAULT_FONT_SIZE)
    );

    const abortRef = useRef<AbortController | null>(null);
    const requestSeqRef = useRef(0);
    const colorCanvasRef = useRef<HTMLCanvasElement | null>(null);

    useEffect(() => {
        setMetrics(measureCellMetrics(fontSize));
    }, [fontSize]);

    useEffect(() => {
        return () => {
            if (preview) {
                URL.revokeObjectURL(preview);
            }
        };
    }, [preview]);

    useEffect(() => {
        return () => {
            abortRef.current?.abort();
        };
    }, []);

    const decodedColors = useMemo(() => {
        if (!result?.colors) return null;
        try {
            return decodeColorsBase64(result.colors);
        } catch {
            return null;
        }
    }, [result]);

    const useCanvasColorPreview = Boolean(
        decodedColors && result && result.width * result.height > 12000
    );

    const coloredRuns = useMemo(() => {
        if (!result || !decodedColors || useCanvasColorPreview) return null;
        return buildColoredLines(
            result.ascii,
            result.width,
            result.height,
            decodedColors
        );
    }, [result, decodedColors, useCanvasColorPreview]);

    useEffect(() => {
        if (
            !useCanvasColorPreview ||
            !result ||
            !decodedColors ||
            !colorCanvasRef.current ||
            viewMode === "original"
        ) {
            return;
        }
        renderAsciiToCanvas(
            colorCanvasRef.current,
            result.ascii,
            result.width,
            result.height,
            params.theme,
            decodedColors,
            fontSize,
            1,
            0
        );
    }, [
        useCanvasColorPreview,
        result,
        decodedColors,
        params.theme,
        fontSize,
        viewMode,
    ]);

    const pngEstimate = useMemo(() => {
        if (!result) return null;
        return estimatePngDimensions(result.width, result.height, exportScale);
    }, [result, exportScale]);

    const runConversion = useCallback(
        async (targetFile: File, currentParams: AsciiParams, showSuccessToast: boolean) => {
            if (
                currentParams.charset === "custom" &&
                (currentParams.customCharset.length < 2 ||
                    currentParams.customCharset.length > 64)
            ) {
                toast.error("Custom charset must be between 2 and 64 characters");
                return;
            }

            abortRef.current?.abort();
            const controller = new AbortController();
            abortRef.current = controller;
            const seq = ++requestSeqRef.current;

            const formData = new FormData();
            formData.append("image", targetFile);
            formData.append("width", String(currentParams.width));
            formData.append("charset", currentParams.charset);
            if (currentParams.charset === "custom") {
                formData.append("customCharset", currentParams.customCharset);
            }
            formData.append("contrast", String(currentParams.contrast));
            formData.append("brightness", String(currentParams.brightness));
            formData.append("gamma", String(currentParams.gamma));
            formData.append("sharpen", String(currentParams.sharpen));
            formData.append("autoLevels", String(currentParams.autoLevels));
            formData.append("dither", currentParams.dither);
            formData.append("edge", String(currentParams.edge));
            formData.append("color", String(currentParams.color));
            formData.append("theme", currentParams.theme);
            formData.append("invert", String(currentParams.invert));

            setLoading(true);

            try {
                const res = await fetch(`${API_URL}/api/ascii`, {
                    method: "POST",
                    body: formData,
                    signal: controller.signal,
                });

                if (controller.signal.aborted || seq !== requestSeqRef.current) {
                    return;
                }

                const data = await res.json().catch(() => null);

                if (!res.ok) {
                    toast.error(data?.error || "ASCII conversion failed");
                    return;
                }

                if (!data || typeof data.ascii !== "string") {
                    toast.error("Invalid response from server");
                    return;
                }

                setResult(data as AsciiResponse);
                if (showSuccessToast) {
                    toast.success("ASCII generated successfully");
                }
            } catch (err) {
                if (err instanceof DOMException && err.name === "AbortError") {
                    return;
                }
                if (seq === requestSeqRef.current) {
                    toast.error("Server unavailable", {
                        description: "Check if backend service is running.",
                    });
                }
            } finally {
                if (seq === requestSeqRef.current) {
                    setLoading(false);
                }
            }
        },
        []
    );

    useEffect(() => {
        if (!file) return;
        if (
            params.charset === "custom" &&
            (params.customCharset.length < 2 || params.customCharset.length > 64)
        ) {
            return;
        }

        const timer = setTimeout(() => {
            runConversion(file, params, false);
        }, 350);

        return () => {
            clearTimeout(timer);
        };
    }, [file, params, runConversion]);

    const handleFileChange = (files: File[]) => {
        abortRef.current?.abort();
        requestSeqRef.current += 1;
        setLoading(false);

        if (!files.length) {
            setFile(null);
            setPreview(null);
            setResult(null);
            return;
        }

        const selected = files[0];

        if (!ALLOWED_TYPES.includes(selected.type)) {
            toast.error("Unsupported file type", {
                description:
                    "Only PNG, JPEG, WEBP, AVIF, GIF and TIFF files are allowed.",
            });
            return;
        }

        if (selected.size > MAX_FILE_SIZE_BYTES) {
            toast.error("Image must be under 5 MB", {
                description: "Please upload a smaller image.",
            });
            return;
        }

        setFile(selected);
        setPreview(URL.createObjectURL(selected));
        setResult(null);
    };

    const updateParam = <K extends keyof AsciiParams>(
        key: K,
        value: AsciiParams[K]
    ) => {
        setParams((prev) => ({ ...prev, [key]: value }));
    };

    const applyPreset = (presetParams: Partial<AsciiParams>) => {
        setParams((prev) => ({ ...prev, ...presetParams }));
    };

    const copyAscii = async () => {
        if (!result?.ascii) return;
        try {
            await navigator.clipboard.writeText(result.ascii);
            toast.success("ASCII copied to clipboard");
        } catch {
            toast.error("Failed to copy ASCII");
        }
    };

    const downloadTxt = () => {
        if (!result?.ascii) return;
        const blob = new Blob([result.ascii], {
            type: "text/plain;charset=utf-8",
        });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "loomi-ascii.txt";
        a.click();
        setTimeout(() => {
            window.URL.revokeObjectURL(url);
        }, 1000);
        toast.success("TXT downloaded");
    };

    const downloadHtml = () => {
        if (!result) return;
        const html = buildAsciiHtml(
            result.ascii,
            result.width,
            result.height,
            params.theme,
            decodedColors,
            fontSize
        );
        const blob = new Blob([html], { type: "text/html;charset=utf-8" });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "loomi-ascii.html";
        a.click();
        setTimeout(() => {
            window.URL.revokeObjectURL(url);
        }, 1000);
        toast.success("HTML downloaded");
    };

    const exportPng = () => {
        if (!result) return;
        const canvas = document.createElement("canvas");
        const rendered = renderAsciiToCanvas(
            canvas,
            result.ascii,
            result.width,
            result.height,
            params.theme,
            decodedColors,
            14,
            exportScale,
            24
        );

        if (!rendered) {
            toast.error("Canvas export unavailable");
            return;
        }

        canvas.toBlob((blob) => {
            if (!blob) {
                toast.error("PNG export failed", {
                    description: "Canvas size exceeded browser limits.",
                });
                return;
            }

            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `loomi-ascii-${exportScale}x.png`;
            a.click();

            setTimeout(() => {
                window.URL.revokeObjectURL(url);
            }, 1000);

            toast.success("PNG exported successfully");
        }, "image/png");
    };

    const isAnimatedOrMultiPage =
        file?.type === "image/gif" || file?.type === "image/tiff";

    const isLightTheme = params.theme === "light";

    return (
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-10 sm:py-14">
            <div>
                <header className="mb-8">
                    <Link
                        href="/tools"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0F172A] transition-colors mb-4"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Back to Tools
                    </Link>

                    <div>
                        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#0F172A]">
                            Image → ASCII
                        </h1>
                        <p className="mt-2 text-base text-[#475569]">
                            High-precision ASCII generator with calibrated cell metrics, dithering, tone controls, and color export.
                        </p>
                    </div>
                </header>

                <div className="rounded-[20px] border border-transparent bg-white p-2 shadow-[var(--shadow-surface)]">
                    <div className="w-full rounded-xl border border-slate-200/70 overflow-hidden">
                        <FileUpload onChange={handleFileChange} />
                    </div>

                    {file && (
                        <motion.div
                            initial={{ opacity: 0, y: 6, scale: 0.985 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                            className="flex flex-col gap-6 p-6 sm:p-8 border-t border-slate-100 mt-2"
                        >
                            {isAnimatedOrMultiPage && (
                                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2">
                                    Only the first frame/page of GIF or TIFF files is converted.
                                </p>
                            )}

                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mr-2">
                                    Presets
                                </span>
                                {ASCII_PRESETS.map((preset) => (
                                    <button
                                        key={preset.label}
                                        type="button"
                                        onClick={() => applyPreset(preset.params)}
                                        className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-50 border border-slate-200 text-[#475569] hover:bg-slate-100 hover:text-[#0F172A] transition"
                                    >
                                        {preset.label}
                                    </button>
                                ))}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-end">
                                <div className="flex flex-col">
                                    <label className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2">
                                        Width: {params.width} cols
                                    </label>
                                    <input
                                        type="range"
                                        min={MIN_ASCII_WIDTH}
                                        max={MAX_ASCII_WIDTH}
                                        step="5"
                                        value={params.width}
                                        onChange={(e) =>
                                            updateParam("width", Number(e.target.value))
                                        }
                                        className="w-full accent-[#111111] cursor-pointer"
                                    />
                                </div>

                                <div className="flex flex-col">
                                    <label className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2">
                                        Character Set
                                    </label>
                                    <select
                                        value={params.charset}
                                        onChange={(e) =>
                                            updateParam(
                                                "charset",
                                                e.target.value as CharsetOption
                                            )
                                        }
                                        className="bg-slate-50 border border-slate-200 text-sm rounded-lg px-4 py-2.5 text-[#0F172A] focus:border-slate-400 outline-none transition-all duration-200"
                                    >
                                        {CHARSET_OPTIONS.map((option) => (
                                            <option key={option.value} value={option.value}>
                                                {option.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="flex flex-col">
                                    <label className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2">
                                        Dither Mode
                                    </label>
                                    <select
                                        value={params.dither}
                                        onChange={(e) =>
                                            updateParam(
                                                "dither",
                                                e.target.value as DitherMode
                                            )
                                        }
                                        className="bg-slate-50 border border-slate-200 text-sm rounded-lg px-4 py-2.5 text-[#0F172A] focus:border-slate-400 outline-none transition-all duration-200"
                                    >
                                        {DITHER_OPTIONS.map((option) => (
                                            <option key={option.value} value={option.value}>
                                                {option.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="flex flex-col">
                                    <label className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2">
                                        Contrast: {params.contrast.toFixed(2)}x
                                    </label>
                                    <input
                                        type="range"
                                        min="0.5"
                                        max="2.0"
                                        step="0.05"
                                        value={params.contrast}
                                        onChange={(e) =>
                                            updateParam("contrast", Number(e.target.value))
                                        }
                                        className="w-full accent-[#111111] cursor-pointer"
                                    />
                                </div>

                                <div className="flex flex-col">
                                    <label className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2">
                                        Brightness: {params.brightness >= 0 ? "+" : ""}
                                        {Math.round(params.brightness * 100)}%
                                    </label>
                                    <input
                                        type="range"
                                        min="-0.5"
                                        max="0.5"
                                        step="0.05"
                                        value={params.brightness}
                                        onChange={(e) =>
                                            updateParam("brightness", Number(e.target.value))
                                        }
                                        className="w-full accent-[#111111] cursor-pointer"
                                    />
                                </div>

                                <div className="flex flex-col">
                                    <label className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2">
                                        Gamma: {params.gamma.toFixed(2)}
                                    </label>
                                    <input
                                        type="range"
                                        min="0.5"
                                        max="2.5"
                                        step="0.05"
                                        value={params.gamma}
                                        onChange={(e) =>
                                            updateParam("gamma", Number(e.target.value))
                                        }
                                        className="w-full accent-[#111111] cursor-pointer"
                                    />
                                </div>

                                <div className="flex flex-col">
                                    <label className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2">
                                        Sharpen: {params.sharpen}
                                    </label>
                                    <input
                                        type="range"
                                        min="0"
                                        max="100"
                                        step="5"
                                        value={params.sharpen}
                                        onChange={(e) =>
                                            updateParam("sharpen", Number(e.target.value))
                                        }
                                        className="w-full accent-[#111111] cursor-pointer"
                                    />
                                </div>

                                <div className="flex flex-col">
                                    <label className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2">
                                        Edge Boost: {params.edge}%
                                    </label>
                                    <input
                                        type="range"
                                        min="0"
                                        max="100"
                                        step="5"
                                        value={params.edge}
                                        onChange={(e) =>
                                            updateParam("edge", Number(e.target.value))
                                        }
                                        className="w-full accent-[#111111] cursor-pointer"
                                    />
                                </div>
                            </div>

                            {params.charset === "custom" && (
                                <div className="flex flex-col">
                                    <label className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2">
                                        Custom Ramp (2–64 chars, dark → light)
                                    </label>
                                    <input
                                        type="text"
                                        maxLength={64}
                                        value={params.customCharset}
                                        onChange={(e) =>
                                            updateParam("customCharset", e.target.value)
                                        }
                                        placeholder=" .:-=+*#%@"
                                        className="bg-slate-50 border border-slate-200 text-sm font-mono rounded-lg px-4 py-2.5 text-[#0F172A] focus:border-slate-400 outline-none"
                                    />
                                </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        aria-pressed={params.autoLevels}
                                        onClick={() =>
                                            updateParam("autoLevels", !params.autoLevels)
                                        }
                                        className={cn(
                                            "px-3.5 py-2 rounded-lg border text-xs font-semibold transition",
                                            params.autoLevels
                                                ? "bg-[#111111] text-white border-[#111111]"
                                                : "bg-white text-[#475569] border-slate-200 hover:border-slate-300"
                                        )}
                                    >
                                        Auto-Levels: {params.autoLevels ? "ON" : "OFF"}
                                    </button>

                                    <button
                                        type="button"
                                        aria-pressed={params.color}
                                        onClick={() => updateParam("color", !params.color)}
                                        className={cn(
                                            "px-3.5 py-2 rounded-lg border text-xs font-semibold transition",
                                            params.color
                                                ? "bg-[#111111] text-white border-[#111111]"
                                                : "bg-white text-[#475569] border-slate-200 hover:border-slate-300"
                                        )}
                                    >
                                        Color: {params.color ? "ON" : "OFF"}
                                    </button>

                                    <button
                                        type="button"
                                        aria-pressed={params.theme === "light"}
                                        onClick={() =>
                                            updateParam(
                                                "theme",
                                                params.theme === "dark" ? "light" : "dark"
                                            )
                                        }
                                        className={cn(
                                            "px-3.5 py-2 rounded-lg border text-xs font-semibold transition",
                                            params.theme === "light"
                                                ? "bg-[#111111] text-white border-[#111111]"
                                                : "bg-white text-[#475569] border-slate-200 hover:border-slate-300"
                                        )}
                                    >
                                        Theme: {params.theme === "dark" ? "Dark" : "Light"}
                                    </button>

                                    <button
                                        type="button"
                                        aria-pressed={params.invert}
                                        onClick={() => updateParam("invert", !params.invert)}
                                        className={cn(
                                            "px-3.5 py-2 rounded-lg border text-xs font-semibold transition",
                                            params.invert
                                                ? "bg-[#111111] text-white border-[#111111]"
                                                : "bg-white text-[#475569] border-slate-200 hover:border-slate-300"
                                        )}
                                    >
                                        Invert: {params.invert ? "ON" : "OFF"}
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => runConversion(file, params, true)}
                                    disabled={loading}
                                    className={cn(
                                        "w-full sm:w-auto h-11 px-7 rounded-full font-semibold text-sm transition-[transform,background-color] duration-150 ease-[var(--ease-out)] flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500",
                                        "bg-[#A3E635] text-[#0F172A] hover:bg-[#BEF264] active:scale-[0.97]",
                                        "disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                                    )}
                                >
                                    {loading ? (
                                        <>
                                            <MorphingSquare className="w-4 h-4" />
                                            <span>Rendering...</span>
                                        </>
                                    ) : (
                                        <>
                                            <RefreshCw className="w-4 h-4" />
                                            <span>Regenerate</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        </motion.div>
                    )}

                    {result && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="border-t border-slate-100 p-6 sm:p-8 space-y-4"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <div className="flex flex-wrap items-center gap-3">
                                    <span className="text-xs font-mono px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-[#0F172A]">
                                        {result.width} × {result.height}
                                    </span>

                                    {pngEstimate && (
                                        <span className="text-xs font-mono px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-[#475569]">
                                            PNG ~{pngEstimate.width} × {pngEstimate.height} px
                                        </span>
                                    )}

                                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
                                        {(["ascii", "split", "original"] as ViewMode[]).map(
                                            (mode) => (
                                                <button
                                                    key={mode}
                                                    type="button"
                                                    onClick={() => setViewMode(mode)}
                                                    className={cn(
                                                        "px-3 py-1 rounded-md text-xs font-semibold capitalize transition-colors",
                                                        viewMode === mode
                                                            ? "bg-[#111111] text-white"
                                                            : "text-[#475569] hover:text-[#0F172A]"
                                                    )}
                                                >
                                                    {mode}
                                                </button>
                                            )
                                        )}
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    {viewMode !== "original" && (
                                        <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200">
                                            <span className="text-[10px] uppercase tracking-wider font-semibold text-[#64748B]">
                                                Zoom
                                            </span>
                                            <input
                                                type="range"
                                                min={MIN_FONT_SIZE}
                                                max={MAX_FONT_SIZE}
                                                step="1"
                                                aria-label="Font size"
                                                value={fontSize}
                                                onChange={(e) =>
                                                    setFontSize(Number(e.target.value))
                                                }
                                                className="w-20 accent-[#111111] cursor-pointer"
                                            />
                                            <span className="text-xs font-mono text-[#0F172A] w-8 text-right">
                                                {fontSize}px
                                            </span>
                                        </div>
                                    )}

                                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
                                        {([1, 2] as const).map((s) => (
                                            <button
                                                key={s}
                                                type="button"
                                                onClick={() => setExportScale(s)}
                                                className={cn(
                                                    "px-2.5 py-1 rounded-md text-xs font-mono transition-colors",
                                                    exportScale === s
                                                        ? "bg-[#111111] text-white font-semibold"
                                                        : "text-[#475569] hover:text-[#0F172A]"
                                                )}
                                            >
                                                {s}x
                                            </button>
                                        ))}
                                    </div>

                                    <button
                                        type="button"
                                        onClick={copyAscii}
                                        className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-[#0F172A] transition"
                                    >
                                        <Copy className="w-3.5 h-3.5" />
                                        Copy
                                    </button>

                                    <button
                                        type="button"
                                        onClick={downloadTxt}
                                        className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-[#0F172A] transition"
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        .txt
                                    </button>

                                    <button
                                        type="button"
                                        onClick={downloadHtml}
                                        className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-[#0F172A] transition"
                                    >
                                        <Code2 className="w-3.5 h-3.5" />
                                        .html
                                    </button>

                                    <button
                                        type="button"
                                        onClick={exportPng}
                                        className="flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-full bg-[#111111] text-white hover:bg-neutral-800 transition"
                                    >
                                        <ImageIcon className="w-3.5 h-3.5" />
                                        Download .png
                                    </button>
                                </div>
                            </div>

                            <div
                                className={cn(
                                    "grid gap-4",
                                    viewMode === "split"
                                        ? "grid-cols-1 lg:grid-cols-2"
                                        : "grid-cols-1"
                                )}
                            >
                                {viewMode !== "ascii" && preview && (
                                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-center justify-center max-h-[600px] overflow-hidden">
                                        <img
                                            src={preview}
                                            alt="Original upload"
                                            className="max-h-[540px] w-auto object-contain rounded-lg"
                                        />
                                    </div>
                                )}

                                {viewMode !== "original" && (
                                    <div
                                        className={cn(
                                            "rounded-xl border border-slate-200 p-4 sm:p-6 max-h-[600px] overflow-auto",
                                            isLightTheme
                                                ? "bg-white text-neutral-900"
                                                : "bg-[#0F172A] text-neutral-100"
                                        )}
                                    >
                                        {useCanvasColorPreview ? (
                                            <canvas
                                                ref={colorCanvasRef}
                                                className="block"
                                            />
                                        ) : (
                                            <pre
                                                className="select-all"
                                                style={{
                                                    fontFamily: ASCII_FONT_STACK,
                                                    fontSize: `${metrics.fontSize}px`,
                                                    lineHeight: `${metrics.lineHeight}px`,
                                                    letterSpacing: 0,
                                                    fontVariantLigatures: "none",
                                                    fontKerning: "none",
                                                    whiteSpace: "pre",
                                                }}
                                            >
                                                {coloredRuns
                                                    ? coloredRuns.map((runs, rowIdx) => (
                                                          <span key={rowIdx} className="block">
                                                              {runs.map((run, colIdx) => (
                                                                  <span
                                                                      key={colIdx}
                                                                      style={{ color: run.color }}
                                                                  >
                                                                      {run.text}
                                                                  </span>
                                                              ))}
                                                          </span>
                                                      ))
                                                    : result.ascii}
                                            </pre>
                                        )}
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    )}
                </div>
            </div>
        </div>
    );
}
