"use client";

import { useCallback, useEffect, useState } from "react";
import { FileRejection, useDropzone } from "react-dropzone";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { MorphingSquare } from "@/components/ui/morphing-square";
import ArrowNarrowLeftIcon from "@/components/ui/arrow-narrow-left-icon";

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
    const router = useRouter();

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
        <main className="min-h-screen bg-neutral-950 text-neutral-50 py-35 px-6">
            {loading && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
                    <div className="flex flex-col items-center gap-6">
                        <MorphingSquare />
                        <p className="text-sm text-neutral-300 tracking-wide">
                            Splitting image into {totalTiles} tiles...
                        </p>
                    </div>
                </div>
            )}

            <div className="mx-auto w-full max-w-4xl">
                <header className="mb-12 flex items-center gap-4">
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
                            Image Splitter
                        </h1>
                        <p className="mt-2 text-neutral-400">
                            Slice images into pixel-exact grid tiles for carousels, grids, and print.
                        </p>
                    </div>
                </header>

                <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-2 shadow-2xl">
                    {/* Dropzone */}
                    <div
                        {...getRootProps()}
                        className={cn(
                            "w-full bg-neutral-950 rounded-xl border border-dashed transition-colors cursor-pointer p-8 text-center",
                            isDragActive
                                ? "border-white bg-neutral-900/60"
                                : "border-neutral-800 hover:border-neutral-700"
                        )}
                    >
                        <input {...getInputProps()} />
                        <div className="flex flex-col items-center justify-center gap-3">
                            <div className="w-11 h-11 rounded-lg bg-neutral-900 border border-neutral-800 flex items-center justify-center">
                                <Upload className="w-5 h-5 text-neutral-300" />
                            </div>
                            <div>
                                <p className="text-sm font-semibold text-neutral-200">
                                    {isDragActive
                                        ? "Drop image here"
                                        : "Drag & drop an image or click to browse"}
                                </p>
                                <p className="text-xs text-neutral-500 mt-1">
                                    PNG, JPEG, WEBP, AVIF, GIF, TIFF — max 5 MB
                                </p>
                            </div>
                        </div>

                        {file && (
                            <div
                                onClick={(e) => e.stopPropagation()}
                                className="mt-5 mx-auto max-w-md flex items-center justify-between gap-3 rounded-lg border border-neutral-800 bg-neutral-900/80 px-4 py-2.5 text-left"
                            >
                                <div className="min-w-0">
                                    <p className="text-sm font-medium text-neutral-200 truncate">
                                        {file.name}
                                    </p>
                                    <p className="text-xs text-neutral-400">
                                        {formatBytes(file.size)}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleClearFile}
                                    aria-label="Remove image"
                                    className="p-1.5 rounded-md text-neutral-400 hover:text-red-400 hover:bg-red-500/10 transition"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        )}
                    </div>

                    {preview && (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="flex flex-col gap-6 p-6 sm:p-8 border-t border-neutral-800 mt-2"
                        >
                            {/* Presets */}
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[10px] uppercase tracking-widest font-bold text-neutral-500 mr-2">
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
                                                    ? "bg-white text-black border-white"
                                                    : "bg-neutral-900 border-neutral-800 text-neutral-300 hover:bg-neutral-800 hover:text-white"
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
                                        className="text-[10px] uppercase tracking-widest font-bold text-neutral-500 mb-2"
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
                                        className="bg-neutral-900 border border-neutral-800 text-sm rounded-lg px-4 py-2.5 text-neutral-200 focus:ring-1 focus:ring-neutral-700 outline-none"
                                    />
                                </div>

                                <div className="flex flex-col">
                                    <label
                                        htmlFor="split-cols"
                                        className="text-[10px] uppercase tracking-widest font-bold text-neutral-500 mb-2"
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
                                        className="bg-neutral-900 border border-neutral-800 text-sm rounded-lg px-4 py-2.5 text-neutral-200 focus:ring-1 focus:ring-neutral-700 outline-none"
                                    />
                                </div>

                                <div className="flex flex-col">
                                    <label
                                        htmlFor="split-format"
                                        className="text-[10px] uppercase tracking-widest font-bold text-neutral-500 mb-2"
                                    >
                                        Output Format
                                    </label>
                                    <select
                                        id="split-format"
                                        value={format}
                                        onChange={(e) =>
                                            setFormat(e.target.value as SplitFormat)
                                        }
                                        className="bg-neutral-900 border border-neutral-800 text-sm rounded-lg px-4 py-2.5 text-neutral-200 focus:ring-1 focus:ring-neutral-700 outline-none"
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
                                    className="mt-0.5 h-4 w-4 accent-white rounded cursor-pointer"
                                />
                                <div>
                                    <span className="text-sm font-medium text-neutral-200">
                                        Reverse order (Instagram grid)
                                    </span>
                                    <p className="text-xs text-neutral-500 mt-0.5">
                                        Numbers tiles from bottom-right to top-left so tile_01 is the last grid post.
                                    </p>
                                </div>
                            </label>

                            {!isGridValid && (
                                <p className="text-xs text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3.5 py-2">
                                    Grid must produce at least 2 tiles (increase rows or columns).
                                </p>
                            )}

                            {/* Live Grid Overlay Preview */}
                            <div className="flex flex-col items-center gap-3 rounded-xl border border-neutral-800 bg-neutral-950 p-4">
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
                                                    className="border border-white/45 bg-black/10 flex items-center justify-center"
                                                >
                                                    <span className="px-1.5 py-0.5 rounded bg-black/65 text-[11px] font-mono font-semibold text-white">
                                                        {String(tileNumber).padStart(padLen, "0")}
                                                    </span>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-neutral-400">
                                    <span className="font-medium text-neutral-200">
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
                                        "w-full sm:w-auto h-12 px-10 rounded-lg font-bold text-sm transition-all duration-200 flex items-center justify-center",
                                        "bg-white text-black hover:bg-neutral-200 active:scale-95",
                                        "disabled:bg-neutral-800 disabled:text-neutral-500 disabled:cursor-not-allowed"
                                    )}
                                >
                                    Split & Download ZIP
                                </button>
                            </div>
                        </motion.div>
                    )}
                </div>
            </div>
        </main>
    );
}
