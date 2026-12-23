"use client";

import { useCallback, useEffect, useState } from "react";
import { FileRejection, useDropzone } from "react-dropzone";
import { motion } from "framer-motion";
import { toast } from "sonner";
import Link from "next/link";
import { ArrowLeft, Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { GridPattern } from "@/components/ui/file-upload";
import { MorphingSquare } from "@/components/ui/morphing-square";

const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const MIN_GRID = 1;
const MAX_GRID = 10;

const ALLOWED_TYPES = [
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/avif",
    "image/gif",
    "image/tiff",
] as const;

type SplitFormat = "" | "png" | "jpeg" | "webp";

interface GridPreset {
    label: string;
    rows: number;
    cols: number;
}

const GRID_PRESETS: GridPreset[] = [
    { label: "3×1", rows: 3, cols: 1 },
    { label: "3×2", rows: 3, cols: 2 },
    { label: "3×3", rows: 3, cols: 3 },
    { label: "2×2", rows: 2, cols: 2 },
];

function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function clampGridValue(value: number): number {
    if (!Number.isFinite(value)) return MIN_GRID;
    return Math.max(MIN_GRID, Math.min(MAX_GRID, Math.round(value)));
}

export default function SplitterTool() {
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [naturalSize, setNaturalSize] = useState<{
        width: number;
        height: number;
    } | null>(null);

    const [rows, setRows] = useState<number>(3);
    const [cols, setCols] = useState<number>(3);
    const [format, setFormat] = useState<SplitFormat>("");
    const [reverse, setReverse] = useState<boolean>(false);
    const [loading, setLoading] = useState<boolean>(false);

    useEffect(() => {
        return () => {
            if (preview) {
                URL.revokeObjectURL(preview);
            }
        };
    }, [preview]);

    const onDropAccepted = useCallback((acceptedFiles: File[]) => {
        const selected = acceptedFiles[0];
        if (!selected) return;

        if (!(ALLOWED_TYPES as readonly string[]).includes(selected.type)) {
            toast.error("Unsupported file type", {
                description:
                    "Only PNG, JPEG, WEBP, AVIF, GIF, and TIFF files are allowed.",
            });
            return;
        }

        if (selected.size > MAX_FILE_SIZE_BYTES) {
            toast.error("File is too large", {
                description: "Maximum allowed file size is 5 MB.",
            });
            return;
        }

        setFile(selected);
        setNaturalSize(null);
        setPreview(URL.createObjectURL(selected));
    }, []);

    const onDropRejected = useCallback((rejections: FileRejection[]) => {
        const firstError = rejections[0]?.errors[0];
        if (firstError?.code === "file-too-large") {
            toast.error("File is too large", {
                description: "Maximum allowed file size is 5 MB.",
            });
            return;
        }
        if (firstError?.code === "file-invalid-type") {
            toast.error("Unsupported file type", {
                description:
                    "Only PNG, JPEG, WEBP, AVIF, GIF, and TIFF files are allowed.",
            });
            return;
        }
        toast.error("Upload rejected", {
            description: "Please drop a single valid image under 5 MB.",
        });
    }, []);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDropAccepted,
        onDropRejected,
        multiple: false,
        maxFiles: 1,
        maxSize: MAX_FILE_SIZE_BYTES,
        accept: {
            "image/png": [],
            "image/jpeg": [],
            "image/webp": [],
            "image/avif": [],
            "image/gif": [],
            "image/tiff": [],
        },
    });

    const handleClearFile = () => {
        setFile(null);
        setPreview(null);
        setNaturalSize(null);
    };

    const totalTiles = rows * cols;
    const isGridValid = totalTiles >= 2;

    const handleSplit = async () => {
        if (!file) return;

        if (!isGridValid) {
            toast.error("Grid must have at least 2 tiles (rows × cols ≥ 2).");
            return;
        }

        const formData = new FormData();
        formData.append("image", file);
        formData.append("rows", String(rows));
        formData.append("cols", String(cols));
        formData.append("reverse", String(reverse));
        if (format) {
            formData.append("format", format);
        }

        setLoading(true);

        try {
            const response = await fetch(`${API_URL}/api/split`, {
                method: "POST",
                body: formData,
            });

            if (!response.ok) {
                const errBody: { error?: string } | null = await response
                    .json()
                    .catch(() => null);
                toast.error(errBody?.error || "Splitting failed", {
                    description:
                        response.status === 413
                            ? "Please upload an image under 5 MB."
                            : undefined,
                });
                return;
            }

            const blob = await response.blob();
            const downloadUrl = URL.createObjectURL(blob);

            const a = document.createElement("a");
            a.href = downloadUrl;
            a.download = "loomi-split.zip";
            a.click();
            URL.revokeObjectURL(downloadUrl);

            toast.success(`Split into ${totalTiles} tiles!`);
        } catch {
            toast.error("Server unavailable", {
                description: "Please check if backend service is running.",
            });
        } finally {
            setLoading(false);
        }
    };

    const padLen = Math.max(2, String(totalTiles).length);

    return (
        <div className="mx-auto w-full max-w-4xl px-4 sm:px-6 py-10 sm:py-14">
            {loading && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm">
                    <div className="flex flex-col items-center gap-5 rounded-2xl border border-slate-900/[0.08] bg-white px-8 py-6 shadow-xl">
                        <MorphingSquare />
                        <p className="text-sm font-medium text-[#0F172A]">
                            Splitting image into {totalTiles} tiles...
                        </p>
                    </div>
                </div>
            )}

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
                            Image Splitter
                        </h1>
                        <p className="mt-2 text-base text-[#475569]">
                            Slice images into pixel-exact grid tiles for carousels, grids, and print.
                        </p>
                    </div>
                </header>

                <div className="rounded-[20px] border border-transparent bg-white p-2 shadow-[var(--shadow-surface)]">
                    {/* Dropzone with light grid-tile aesthetic */}
                    <div
                        {...getRootProps()}
                        className={cn(
                            "relative overflow-hidden w-full bg-white rounded-xl border border-dashed transition-colors cursor-pointer p-10 text-center",
                            isDragActive
                                ? "border-lime-500 bg-lime-50/30"
                                : "border-slate-300 hover:border-slate-400"
                        )}
                    >
                        <input {...getInputProps()} />
                        <div className="pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,white,transparent)]">
                            <GridPattern />
                        </div>
                        <div className="relative z-10 flex flex-col items-center justify-center gap-3">
                            <div className="w-12 h-12 rounded-xl bg-white border border-slate-900/[0.08] shadow-sm flex items-center justify-center">
                                <Upload className="w-5 h-5 text-[#475569]" />
                            </div>
                            <div>
                                <p className="text-sm font-semibold text-[#0F172A]">
                                    {isDragActive
                                        ? "Drop image here"
                                        : "Drag & drop an image or click to browse"}
                                </p>
                                <p className="text-xs text-[#64748B] mt-1">
                                    PNG, JPEG, WEBP, AVIF, GIF, TIFF — max 5 MB
                                </p>
                            </div>
                        </div>

                        {file && (
                            <div
                                onClick={(e) => e.stopPropagation()}
                                className="relative z-10 mt-5 mx-auto max-w-md flex items-center justify-between gap-3 rounded-xl border border-slate-900/[0.08] bg-white px-4 py-2.5 text-left shadow-xs"
                            >
                                <div className="min-w-0">
                                    <p className="text-sm font-medium text-[#0F172A] truncate">
                                        {file.name}
                                    </p>
                                    <p className="text-xs text-[#64748B]">
                                        {formatBytes(file.size)}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleClearFile}
                                    aria-label="Remove image"
                                    className="p-1.5 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-50 transition"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        )}
                    </div>

                    {preview && (
                        <motion.div
                            initial={{ opacity: 0, y: 6, scale: 0.985 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                            className="flex flex-col gap-6 p-6 sm:p-8 border-t border-slate-100 mt-2"
                        >
                            {/* Presets */}
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mr-2">
                                    Presets
                                </span>
                                {GRID_PRESETS.map((preset) => {
                                    const active =
                                        rows === preset.rows && cols === preset.cols;
                                    return (
                                        <button
                                            key={preset.label}
                                            type="button"
                                            onClick={() => {
                                                setRows(preset.rows);
                                                setCols(preset.cols);
                                            }}
                                            className={cn(
                                                "px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition",
                                                active
                                                    ? "bg-[#111111] text-white border-[#111111]"
                                                    : "bg-white border-slate-200 text-[#475569] hover:bg-slate-50 hover:text-[#0F172A]"
                                            )}
                                        >
                                            {preset.label}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Grid & Format Controls */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                                <div className="flex flex-col">
                                    <label
                                        htmlFor="split-rows"
                                        className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2"
                                    >
                                        Rows (1–10)
                                    </label>
                                    <input
                                        id="split-rows"
                                        type="number"
                                        min={MIN_GRID}
                                        max={MAX_GRID}
                                        step={1}
                                        value={rows}
                                        onChange={(e) =>
                                            setRows(clampGridValue(Number(e.target.value)))
                                        }
                                        className="bg-slate-50 border border-slate-200 text-sm rounded-lg px-4 py-2.5 text-[#0F172A] focus:border-slate-400 outline-none"
                                    />
                                </div>

                                <div className="flex flex-col">
                                    <label
                                        htmlFor="split-cols"
                                        className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2"
                                    >
                                        Columns (1–10)
                                    </label>
                                    <input
                                        id="split-cols"
                                        type="number"
                                        min={MIN_GRID}
                                        max={MAX_GRID}
                                        step={1}
                                        value={cols}
                                        onChange={(e) =>
                                            setCols(clampGridValue(Number(e.target.value)))
                                        }
                                        className="bg-slate-50 border border-slate-200 text-sm rounded-lg px-4 py-2.5 text-[#0F172A] focus:border-slate-400 outline-none"
                                    />
                                </div>

                                <div className="flex flex-col">
                                    <label
                                        htmlFor="split-format"
                                        className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2"
                                    >
                                        Output Format
                                    </label>
                                    <select
                                        id="split-format"
                                        value={format}
                                        onChange={(e) =>
                                            setFormat(e.target.value as SplitFormat)
                                        }
                                        className="bg-slate-50 border border-slate-200 text-sm rounded-lg px-4 py-2.5 text-[#0F172A] focus:border-slate-400 outline-none"
                                    >
                                        <option value="">Original</option>
                                        <option value="png">PNG</option>
                                        <option value="jpeg">JPEG</option>
                                        <option value="webp">WebP</option>
                                    </select>
                                </div>
                            </div>

                            {/* Reverse Toggle */}
                            <label className="flex items-start gap-3 cursor-pointer select-none">
                                <input
                                    type="checkbox"
                                    checked={reverse}
                                    onChange={(e) => setReverse(e.target.checked)}
                                    className="mt-0.5 h-4 w-4 accent-[#111111] rounded cursor-pointer"
                                />
                                <div>
                                    <span className="text-sm font-medium text-[#0F172A]">
                                        Reverse order (Instagram grid)
                                    </span>
                                    <p className="text-xs text-[#64748B] mt-0.5">
                                        Numbers tiles from bottom-right to top-left so tile_01 is the last grid post.
                                    </p>
                                </div>
                            </label>

                            {!isGridValid && (
                                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2">
                                    Grid must produce at least 2 tiles (increase rows or columns).
                                </p>
                            )}

                            {/* Live Grid Overlay Preview */}
                            <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                                <div className="relative inline-block max-w-full overflow-hidden rounded-lg">
                                    <img
                                        src={preview}
                                        alt="Split grid preview"
                                        onLoad={(e) => {
                                            const img = e.currentTarget;
                                            setNaturalSize({
                                                width: img.naturalWidth,
                                                height: img.naturalHeight,
                                            });
                                        }}
                                        className="block max-h-[460px] w-auto object-contain"
                                    />
                                    <div
                                        aria-hidden="true"
                                        style={{
                                            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                                            gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
                                        }}
                                        className="absolute inset-0 grid pointer-events-none"
                                    >
                                        {Array.from({ length: totalTiles }).map((_, idx) => {
                                            const tileNumber = reverse
                                                ? totalTiles - idx
                                                : idx + 1;
                                            return (
                                                <div
                                                    key={idx}
                                                    className="border border-white/70 bg-slate-900/10 flex items-center justify-center"
                                                >
                                                    <span className="px-1.5 py-0.5 rounded bg-slate-900/75 text-[11px] font-mono font-semibold text-white">
                                                        {String(tileNumber).padStart(padLen, "0")}
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-[#64748B] tabular-nums">
                                    <span className="font-semibold text-[#0F172A]">
                                        {totalTiles} {totalTiles === 1 ? "tile" : "tiles"}
                                    </span>
                                    {naturalSize && (
                                        <span>
                                            ~{Math.floor(naturalSize.width / cols)} ×{" "}
                                            {Math.floor(naturalSize.height / rows)} px per tile (
                                            {naturalSize.width} × {naturalSize.height} px source)
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Action */}
                            <div className="flex justify-end">
                                <button
                                    type="button"
                                    onClick={handleSplit}
                                    disabled={loading || !isGridValid}
                                    className={cn(
                                        "w-full sm:w-auto h-11 px-8 rounded-full font-semibold text-sm transition-[transform,background-color] duration-150 ease-[var(--ease-out)] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500",
                                        "bg-[#A3E635] text-[#0F172A] hover:bg-[#BEF264] active:scale-[0.97]",
                                        "disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                                    )}
                                >
                                    Split &amp; Download ZIP
                                </button>
                            </div>
                        </motion.div>
                    )}
                </div>
            </div>
        </div>
    );
}
