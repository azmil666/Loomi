"use client";

import { useEffect, useState } from "react";
import { FileUpload } from "@/components/ui/file-upload";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { MorphingSquare } from "@/components/ui/morphing-square";
import { Copy, Download, Image as ImageIcon } from "lucide-react";
import ArrowNarrowLeftIcon from "@/components/ui/arrow-narrow-left-icon";
import { useRouter } from "next/navigation";

const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

type CharsetOption = "standard" | "detailed" | "blocks" | "binary";
type ViewMode = "ascii" | "split" | "original";

const CHARSET_OPTIONS: Array<{ label: string; value: CharsetOption }> = [
    { label: "Standard", value: "standard" },
    { label: "Detailed", value: "detailed" },
    { label: "Blocks", value: "blocks" },
    { label: "Binary", value: "binary" },
];

export default function AsciiTool() {
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [ascii, setAscii] = useState("");
    const [dimensions, setDimensions] = useState<{
        width: number;
        height: number;
    } | null>(null);
    const [width, setWidth] = useState(100);
    const [charset, setCharset] = useState<CharsetOption>("standard");
    const [contrast, setContrast] = useState(1.0);
    const [invert, setInvert] = useState(false);
    const [fontSize, setFontSize] = useState(9);
    const [viewMode, setViewMode] = useState<ViewMode>("ascii");
    const [loading, setLoading] = useState(false);
    const router = useRouter();

    const allowedTypes = [
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/avif",
        "image/gif",
        "image/tiff",
    ];

    useEffect(() => {
        return () => {
            if (preview) {
                URL.revokeObjectURL(preview);
            }
        };
    }, [preview]);

    const handleFileChange = (files: File[]) => {
        if (!files.length) {
            setFile(null);
            setPreview(null);
            setAscii("");
            setDimensions(null);
            return;
        }

        const selected = files[0];

        if (!allowedTypes.includes(selected.type)) {
            toast.error("Invalid file type", {
                description:
                    "Only PNG, JPEG, WEBP, AVIF, GIF and TIFF files are allowed.",
            });
            return;
        }

        setFile(selected);
        setPreview(URL.createObjectURL(selected));
        setAscii("");
        setDimensions(null);
    };

    const handleConvert = async () => {
        if (!file) return;

        const formData = new FormData();
        formData.append("image", file);
        formData.append("width", String(width));
        formData.append("charset", charset);
        formData.append("invert", String(invert));
        formData.append("contrast", String(contrast));

        setLoading(true);

        try {
            const res = await fetch(`${API_URL}/api/ascii`, {
                method: "POST",
                body: formData,
            });

            const data = await res.json().catch(() => null);

            if (!res.ok) {
                toast.error(data?.error || "ASCII conversion failed");
                return;
            }

            if (!data || typeof data.ascii !== "string") {
                toast.error("Invalid response from server");
                return;
            }

            setAscii(data.ascii);
            setDimensions(
                typeof data.width === "number" && typeof data.height === "number"
                    ? { width: data.width, height: data.height }
                    : null
            );

            toast.success("ASCII generated successfully");
        } catch {
            toast.error("Server unavailable", {
                description: "Check if backend service is running.",
            });
        } finally {
            setLoading(false);
        }
    };

    const copyAscii = async () => {
        if (!ascii) return;

        try {
            await navigator.clipboard.writeText(ascii);
            toast.success("ASCII copied to clipboard");
        } catch {
            toast.error("Failed to copy ASCII");
        }
    };

    const downloadTxt = () => {
        if (!ascii) return;

        const blob = new Blob([ascii], { type: "text/plain;charset=utf-8" });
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

    const exportPng = () => {
        if (!ascii) return;

        const lines = ascii.split("\n");
        const exportFontSize = 14;
        const lineHeight = 14;
        const padding = 24;
        const fontSpec = `${exportFontSize}px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`;

        const measureCanvas = document.createElement("canvas");
        const measureCtx = measureCanvas.getContext("2d");
        if (!measureCtx) {
            toast.error("Canvas export unavailable");
            return;
        }

        measureCtx.font = fontSpec;
        let maxLineWidth = 0;
        for (const line of lines) {
            const w = measureCtx.measureText(line).width;
            if (w > maxLineWidth) {
                maxLineWidth = w;
            }
        }

        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.ceil(maxLineWidth + padding * 2));
        canvas.height = Math.max(
            1,
            Math.ceil(lines.length * lineHeight + padding * 2)
        );

        const ctx = canvas.getContext("2d");
        if (!ctx) {
            toast.error("Canvas export unavailable");
            return;
        }

        ctx.fillStyle = "#0a0a0a";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.font = fontSpec;
        ctx.fillStyle = "#f5f5f5";
        ctx.textBaseline = "top";

        for (let i = 0; i < lines.length; i++) {
            ctx.fillText(lines[i], padding, padding + i * lineHeight);
        }

        canvas.toBlob((blob) => {
            if (!blob) {
                toast.error("Failed to export PNG");
                return;
            }

            const url = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = "loomi-ascii.png";
            a.click();

            setTimeout(() => {
                window.URL.revokeObjectURL(url);
            }, 1000);

            toast.success("PNG exported successfully");
        }, "image/png");
    };

    return (
        <main className="min-h-screen bg-neutral-950 text-neutral-50 py-35 px-6">
            {loading && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
                    <div className="flex flex-col items-center gap-6">
                        <MorphingSquare />
                        <p className="text-sm text-neutral-300 tracking-wide">
                            Generating ASCII...
                        </p>
                    </div>
                </div>
            )}

            <div className="mx-auto w-full max-w-5xl">
                <header className="mb-12 flex items-start gap-4">
                    <button
                        onClick={() => router.back()}
                        className="group flex items-center justify-center w-10 h-10 transition-all duration-200"
                    >
                        <ArrowNarrowLeftIcon className="w-5 h-5 text-neutral-400 group-hover:text-white transition-colors duration-200" />
                    </button>

                    <div>
                        <h1 className="text-4xl font-bold tracking-tighter text-white">
                            Image → ASCII
                        </h1>
                        <p className="mt-2 text-neutral-400">
                            Transform images into high-precision ASCII art with custom detail and palettes.
                        </p>
                    </div>
                </header>

                <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-2 shadow-2xl">
                    <div className="w-full bg-neutral-950 rounded-xl border border-neutral-800 overflow-hidden">
                        <FileUpload onChange={handleFileChange} />
                    </div>

                    {file && (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="flex flex-col gap-6 p-8 border-t border-neutral-800 mt-2"
                        >
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-end">
                                <div className="flex flex-col">
                                    <label className="text-[10px] uppercase tracking-widest font-bold text-neutral-500 mb-2">
                                        Width: {width} cols
                                    </label>
                                    <input
                                        type="range"
                                        min="40"
                                        max="200"
                                        step="5"
                                        value={width}
                                        onChange={(e) => setWidth(Number(e.target.value))}
                                        className="w-full accent-white cursor-pointer"
                                    />
                                </div>

                                <div className="flex flex-col">
                                    <label className="text-[10px] uppercase tracking-widest font-bold text-neutral-500 mb-2">
                                        Character Set
                                    </label>
                                    <select
                                        value={charset}
                                        onChange={(e) =>
                                            setCharset(e.target.value as CharsetOption)
                                        }
                                        className="bg-neutral-900 border border-neutral-800 text-sm rounded-lg px-4 py-2.5 text-neutral-200 focus:ring-1 focus:ring-neutral-700 outline-none transition-all duration-200"
                                    >
                                        {CHARSET_OPTIONS.map((option) => (
                                            <option key={option.value} value={option.value}>
                                                {option.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="flex flex-col">
                                    <label className="text-[10px] uppercase tracking-widest font-bold text-neutral-500 mb-2">
                                        Contrast: {contrast.toFixed(1)}x
                                    </label>
                                    <input
                                        type="range"
                                        min="0.5"
                                        max="2.0"
                                        step="0.1"
                                        value={contrast}
                                        onChange={(e) => setContrast(Number(e.target.value))}
                                        className="w-full accent-white cursor-pointer"
                                    />
                                </div>

                                <div className="flex flex-col">
                                    <label className="text-[10px] uppercase tracking-widest font-bold text-neutral-500 mb-2">
                                        Brightness Mapping
                                    </label>
                                    <button
                                        type="button"
                                        aria-pressed={invert}
                                        onClick={() => setInvert((prev) => !prev)}
                                        className={cn(
                                            "h-[42px] px-4 rounded-lg border text-sm font-medium transition-all duration-200 flex items-center justify-between",
                                            invert
                                                ? "bg-white text-black border-white"
                                                : "bg-neutral-900 text-neutral-300 border-neutral-800 hover:border-neutral-700"
                                        )}
                                    >
                                        <span>Invert Brightness</span>
                                        <span className="text-xs font-mono uppercase">
                                            {invert ? "ON" : "OFF"}
                                        </span>
                                    </button>
                                </div>
                            </div>

                            <div className="flex justify-end">
                                <button
                                    onClick={handleConvert}
                                    disabled={loading}
                                    className={cn(
                                        "w-full sm:w-auto h-12 px-10 rounded-lg font-bold text-sm transition-all duration-200 flex items-center justify-center",
                                        "bg-white text-black hover:bg-neutral-200 active:scale-95",
                                        "disabled:bg-neutral-800 disabled:text-neutral-500 disabled:cursor-not-allowed"
                                    )}
                                >
                                    {ascii ? "Regenerate ASCII" : "Generate ASCII"}
                                </button>
                            </div>
                        </motion.div>
                    )}

                    {ascii && (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            className="border-t border-neutral-800 p-6 sm:p-8 space-y-4"
                        >
                            <div className="flex flex-wrap items-center justify-between gap-4">
                                <div className="flex flex-wrap items-center gap-3">
                                    {dimensions && (
                                        <span className="text-xs font-mono px-2.5 py-1 rounded-md bg-neutral-900 border border-neutral-800 text-neutral-400">
                                            {dimensions.width} × {dimensions.height}
                                        </span>
                                    )}

                                    <div className="inline-flex rounded-lg border border-neutral-800 bg-neutral-900 p-0.5">
                                        {(["ascii", "split", "original"] as ViewMode[]).map(
                                            (mode) => (
                                                <button
                                                    key={mode}
                                                    type="button"
                                                    onClick={() => setViewMode(mode)}
                                                    className={cn(
                                                        "px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors",
                                                        viewMode === mode
                                                            ? "bg-white text-black"
                                                            : "text-neutral-400 hover:text-white"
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
                                        <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-neutral-900 border border-neutral-800">
                                            <span className="text-[10px] uppercase tracking-widest font-bold text-neutral-500">
                                                Zoom
                                            </span>
                                            <input
                                                type="range"
                                                min="6"
                                                max="14"
                                                step="1"
                                                aria-label="Font size"
                                                value={fontSize}
                                                onChange={(e) =>
                                                    setFontSize(Number(e.target.value))
                                                }
                                                className="w-20 accent-white cursor-pointer"
                                            />
                                            <span className="text-xs font-mono text-neutral-300 w-8 text-right">
                                                {fontSize}px
                                            </span>
                                        </div>
                                    )}

                                    <button
                                        type="button"
                                        onClick={copyAscii}
                                        className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 transition"
                                    >
                                        <Copy className="w-3.5 h-3.5" />
                                        Copy ASCII
                                    </button>

                                    <button
                                        type="button"
                                        onClick={downloadTxt}
                                        className="flex items-center gap-1.5 text-xs font-medium px-3 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 transition"
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        Download .txt
                                    </button>

                                    <button
                                        type="button"
                                        onClick={exportPng}
                                        className="flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg bg-white text-black hover:bg-neutral-200 transition"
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
                                    <div className="rounded-xl border border-white/10 bg-[#050505] p-4 flex items-center justify-center max-h-[600px] overflow-hidden">
                                        <img
                                            src={preview}
                                            alt="Original upload"
                                            className="max-h-[540px] w-auto object-contain rounded-lg"
                                        />
                                    </div>
                                )}

                                {viewMode !== "original" && (
                                    <div className="rounded-xl border border-white/10 bg-[#050505] p-4 sm:p-6 max-h-[600px] overflow-auto">
                                        <pre
                                            className="font-mono whitespace-pre text-neutral-100 leading-none tracking-tight select-all"
                                            style={{
                                                fontSize: `${fontSize}px`,
                                                lineHeight: `${fontSize}px`,
                                            }}
                                        >
                                            {ascii}
                                        </pre>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    )}
                </div>
            </div>
        </main>
    );
}
