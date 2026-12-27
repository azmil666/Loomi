"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Upload } from "lucide-react";
import { FileRejection, useDropzone } from "react-dropzone";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { GridPattern } from "@/components/ui/file-upload";
import { MorphingSquare } from "@/components/ui/morphing-square";
import TrashIcon from "@/components/ui/trash-icon";

const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

const MAX_BULK_FILES = 20;
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_RESIZE_DIMENSION = 10_000;

const ALLOWED_TYPES = [
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/avif",
    "image/gif",
    "image/tiff",
] as const;

type BulkOperation = "compress" | "resize" | "convert" | "stripMetadata";
type BulkFormat = "png" | "jpeg" | "webp" | "avif" | "tiff";

function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function BulkPage() {
    const [files, setFiles] = useState<File[]>([]);
    const [loading, setLoading] = useState(false);

    const [operation, setOperation] = useState<BulkOperation>("compress");
    const [quality, setQuality] = useState<number>(80);
    const [compressFormat, setCompressFormat] = useState<BulkFormat>("jpeg");
    const [format, setFormat] = useState<BulkFormat>("webp");
    const [width, setWidth] = useState<string>("800");
    const [height, setHeight] = useState<string>("600");

    const abortRef = useRef<AbortController | null>(null);

    useEffect(() => {
        return () => {
            abortRef.current?.abort();
        };
    }, []);

    const onDropAccepted = useCallback(
        (incoming: File[]) => {
            if (loading) return;

            const validIncoming: File[] = [];
            for (const f of incoming) {
                if (!(ALLOWED_TYPES as readonly string[]).includes(f.type)) {
                    toast.error(`Unsupported file: ${f.name}`, {
                        description:
                            "Only PNG, JPEG, WEBP, AVIF, GIF, and TIFF images are allowed.",
                    });
                    continue;
                }
                if (f.size === 0) {
                    toast.error(`Empty file skipped: ${f.name}`);
                    continue;
                }
                if (f.size > MAX_FILE_SIZE_BYTES) {
                    toast.error(`File too large: ${f.name}`, {
                        description: "Each image must be under 10 MB.",
                    });
                    continue;
                }
                validIncoming.push(f);
            }

            if (!validIncoming.length) return;

            setFiles((prev) => {
                const remaining = MAX_BULK_FILES - prev.length;
                if (remaining <= 0) {
                    toast.error(`Maximum ${MAX_BULK_FILES} images allowed`, {
                        description: "Remove some files before adding more.",
                    });
                    return prev;
                }
                if (validIncoming.length > remaining) {
                    toast.warning(
                        `Only added ${remaining} of ${validIncoming.length} files`,
                        {
                            description: `Batch limit is ${MAX_BULK_FILES} images.`,
                        }
                    );
                    return [...prev, ...validIncoming.slice(0, remaining)];
                }
                return [...prev, ...validIncoming];
            });
        },
        [loading]
    );

    const onDropRejected = useCallback((rejections: FileRejection[]) => {
        const firstCode = rejections[0]?.errors[0]?.code;
        if (firstCode === "too-many-files") {
            toast.error(`Maximum ${MAX_BULK_FILES} images allowed per batch`);
            return;
        }
        if (firstCode === "file-too-large") {
            toast.error("File exceeds 10 MB limit", {
                description: "Each image must be under 10 MB.",
            });
            return;
        }
        if (firstCode === "file-invalid-type") {
            toast.error("Unsupported file type", {
                description:
                    "Supported formats: PNG, JPEG, WEBP, AVIF, GIF, TIFF.",
            });
            return;
        }
        toast.error("Some files were rejected");
    }, []);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDropAccepted,
        onDropRejected,
        multiple: true,
        maxFiles: MAX_BULK_FILES,
        maxSize: MAX_FILE_SIZE_BYTES,
        disabled: loading,
        accept: {
            "image/png": [],
            "image/jpeg": [],
            "image/webp": [],
            "image/avif": [],
            "image/gif": [],
            "image/tiff": [],
        },
    });

    const removeFile = (index: number) => {
        if (loading) return;
        setFiles((prev) => prev.filter((_, i) => i !== index));
    };

    const handleProcess = async () => {
        if (loading || !files.length) return;

        const params = new URLSearchParams({ operation });

        if (operation === "compress") {
            const q = Math.round(quality);
            if (!Number.isInteger(q) || q < 1 || q > 100) {
                toast.error("Quality must be between 1 and 100");
                return;
            }
            params.set("quality", String(q));
            params.set("format", compressFormat);
        }

        if (operation === "convert") {
            params.set("format", format);
        }

        if (operation === "resize") {
            const trimmedW = width.trim();
            const trimmedH = height.trim();

            if (!trimmedW && !trimmedH) {
                toast.error("Width or height is required");
                return;
            }

            if (trimmedW) {
                const parsedW = Number(trimmedW);
                if (
                    !Number.isInteger(parsedW) ||
                    parsedW < 1 ||
                    parsedW > MAX_RESIZE_DIMENSION
                ) {
                    toast.error(
                        `Width must be an integer between 1 and ${MAX_RESIZE_DIMENSION}`
                    );
                    return;
                }
                params.set("width", String(parsedW));
            }

            if (trimmedH) {
                const parsedH = Number(trimmedH);
                if (
                    !Number.isInteger(parsedH) ||
                    parsedH < 1 ||
                    parsedH > MAX_RESIZE_DIMENSION
                ) {
                    toast.error(
                        `Height must be an integer between 1 and ${MAX_RESIZE_DIMENSION}`
                    );
                    return;
                }
                params.set("height", String(parsedH));
            }
        }

        const formData = new FormData();
        files.forEach((file) => {
            formData.append("images", file);
        });

        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;

        setLoading(true);

        try {
            const res = await fetch(`${API_URL}/api/bulk?${params.toString()}`, {
                method: "POST",
                body: formData,
                signal: controller.signal,
            });

            if (!res.ok) {
                const errBody: { error?: string } | null = await res
                    .json()
                    .catch(() => null);
                toast.error(errBody?.error || "Bulk processing failed");
                return;
            }

            const blob = await res.blob();
            if (blob.size === 0) {
                toast.error("Received empty ZIP archive");
                return;
            }

            const downloadUrl = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = downloadUrl;
            a.download = "loomi-bulk-output.zip";
            a.click();
            setTimeout(() => {
                window.URL.revokeObjectURL(downloadUrl);
            }, 1000);

            toast.success(
                `Processed ${files.length} ${files.length === 1 ? "image" : "images"}!`
            );
        } catch (err) {
            if (err instanceof DOMException && err.name === "AbortError") {
                return;
            }
            toast.error("Server unavailable", {
                description: "Please check if backend service is running.",
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-10 sm:py-14">
            {loading && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm">
                    <div className="flex flex-col items-center gap-5 rounded-2xl border border-slate-900/[0.08] bg-white px-8 py-6 shadow-xl">
                        <MorphingSquare />
                        <p className="text-sm font-medium text-[#0F172A] tabular-nums">
                            Processing {files.length}{" "}
                            {files.length === 1 ? "image" : "images"}...
                        </p>
                    </div>
                </div>
            )}

            <header className="mb-8">
                <Link
                    href="/tools"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0F172A] transition-colors mb-4"
                >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back to Tools
                </Link>
                <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#0F172A]">
                    Bulk Processor
                </h1>
                <p className="mt-2 text-base text-[#475569]">
                    Process up to 20 images simultaneously (max 10 MB each) and download as a ZIP archive.
                </p>
            </header>

            <div className="rounded-[20px] border border-transparent bg-white p-2 shadow-[var(--shadow-surface)]">
                {/* Multi-file Dropzone */}
                <div
                    {...getRootProps()}
                    className={cn(
                        "relative overflow-hidden w-full bg-white rounded-xl border border-slate-200/70 transition-colors cursor-pointer p-8 sm:p-10 text-center",
                        isDragActive && "ring-2 ring-lime-400 bg-lime-50/20",
                        loading && "opacity-60 pointer-events-none"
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
                                    ? "Drop images here"
                                    : "Drag & drop images here or click to browse"}
                            </p>
                            <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                                Up to {MAX_BULK_FILES} images (PNG, JPEG, WEBP, AVIF, GIF, TIFF) — max 10 MB each
                            </p>
                        </div>
                    </div>

                    {files.length > 0 && (
                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="relative z-10 mt-6 mx-auto max-w-xl space-y-2 text-left"
                        >
                            <div className="flex items-center justify-between text-xs text-[#64748B] px-1">
                                <span className="font-semibold text-[#0F172A] tabular-nums">
                                    {files.length} / {MAX_BULK_FILES} selected
                                </span>
                                <button
                                    type="button"
                                    disabled={loading}
                                    onClick={() => setFiles([])}
                                    className="text-xs font-medium text-[#64748B] hover:text-red-600 disabled:opacity-50 transition"
                                >
                                    Clear all
                                </button>
                            </div>
                            <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                                {files.map((file, index) => (
                                    <div
                                        key={`${file.name}-${file.lastModified}-${index}`}
                                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-2.5 shadow-2xs"
                                    >
                                        <div className="min-w-0">
                                            <p className="text-sm font-medium text-[#0F172A] truncate">
                                                {file.name}
                                            </p>
                                            <p className="text-xs text-[#64748B] tabular-nums">
                                                {formatBytes(file.size)}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            disabled={loading}
                                            onClick={() => removeFile(index)}
                                            aria-label={`Remove ${file.name}`}
                                            className="p-1.5 rounded-md hover:bg-red-50 disabled:opacity-50 transition"
                                        >
                                            <TrashIcon className="h-4 w-4 text-slate-400 hover:text-red-500 transition-colors" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {files.length > 0 && (
                    <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.985 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                        className="flex flex-col gap-6 p-6 sm:p-8 border-t border-slate-100 mt-2"
                    >
                        <div className="flex flex-col">
                            <label
                                htmlFor="bulk-operation"
                                className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2"
                            >
                                Operation
                            </label>
                            <select
                                id="bulk-operation"
                                value={operation}
                                onChange={(e) =>
                                    setOperation(e.target.value as BulkOperation)
                                }
                                className="bg-slate-50 border border-slate-200 text-sm rounded-lg px-4 py-2.5 text-[#0F172A] focus:border-slate-400 outline-none"
                            >
                                <option value="compress">Compress</option>
                                <option value="resize">Resize</option>
                                <option value="convert">Convert</option>
                                <option value="stripMetadata">Strip Metadata</option>
                            </select>
                        </div>

                        {operation === "compress" && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                                <div>
                                    <label
                                        htmlFor="bulk-compress-format"
                                        className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2 block"
                                    >
                                        Output Format
                                    </label>
                                    <select
                                        id="bulk-compress-format"
                                        value={compressFormat}
                                        onChange={(e) =>
                                            setCompressFormat(
                                                e.target.value as BulkFormat
                                            )
                                        }
                                        className="w-full bg-slate-50 border border-slate-200 text-sm rounded-lg px-4 py-2.5 text-[#0F172A] focus:border-slate-400 outline-none"
                                    >
                                        <option value="jpeg">JPEG</option>
                                        <option value="webp">WEBP</option>
                                        <option value="png">PNG</option>
                                        <option value="avif">AVIF</option>
                                        <option value="tiff">TIFF</option>
                                    </select>
                                </div>

                                <div>
                                    <label
                                        htmlFor="bulk-quality"
                                        className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2 block tabular-nums"
                                    >
                                        Quality: {quality}%
                                    </label>
                                    <input
                                        id="bulk-quality"
                                        type="range"
                                        min={1}
                                        max={100}
                                        value={quality}
                                        onChange={(e) =>
                                            setQuality(Number(e.target.value))
                                        }
                                        className="w-full accent-[#111111] cursor-pointer"
                                    />
                                </div>
                            </div>
                        )}

                        {operation === "convert" && (
                            <div>
                                <label
                                    htmlFor="bulk-convert-format"
                                    className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2 block"
                                >
                                    Format
                                </label>
                                <select
                                    id="bulk-convert-format"
                                    value={format}
                                    onChange={(e) =>
                                        setFormat(e.target.value as BulkFormat)
                                    }
                                    className="w-full bg-slate-50 border border-slate-200 text-sm rounded-lg px-4 py-2.5 text-[#0F172A] focus:border-slate-400 outline-none"
                                >
                                    <option value="webp">WEBP</option>
                                    <option value="png">PNG</option>
                                    <option value="jpeg">JPEG</option>
                                    <option value="avif">AVIF</option>
                                    <option value="tiff">TIFF</option>
                                </select>
                            </div>
                        )}

                        {operation === "resize" && (
                            <div className="space-y-2">
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label
                                            htmlFor="bulk-width"
                                            className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2 block"
                                        >
                                            Max Width (px)
                                        </label>
                                        <input
                                            id="bulk-width"
                                            type="number"
                                            min={1}
                                            max={MAX_RESIZE_DIMENSION}
                                            step={1}
                                            value={width}
                                            onChange={(e) => setWidth(e.target.value)}
                                            placeholder="800"
                                            className="bg-slate-50 border border-slate-200 text-sm rounded-lg px-4 py-2.5 text-[#0F172A] w-full focus:border-slate-400 outline-none"
                                        />
                                    </div>

                                    <div>
                                        <label
                                            htmlFor="bulk-height"
                                            className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2 block"
                                        >
                                            Max Height (px)
                                        </label>
                                        <input
                                            id="bulk-height"
                                            type="number"
                                            min={1}
                                            max={MAX_RESIZE_DIMENSION}
                                            step={1}
                                            value={height}
                                            onChange={(e) => setHeight(e.target.value)}
                                            placeholder="600"
                                            className="bg-slate-50 border border-slate-200 text-sm rounded-lg px-4 py-2.5 text-[#0F172A] w-full focus:border-slate-400 outline-none"
                                        />
                                    </div>
                                </div>
                                <p className="text-xs text-[#64748B]">
                                    Fits inside {width || "auto"} × {height || "auto"} px while preserving aspect ratio (no enlargement).
                                </p>
                            </div>
                        )}

                        <div className="flex justify-end">
                            <button
                                type="button"
                                onClick={handleProcess}
                                disabled={loading}
                                className={cn(
                                    "w-full sm:w-auto h-11 px-8 rounded-full font-semibold text-sm transition-[transform,background-color] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500",
                                    "bg-[#A3E635] text-[#0F172A] hover:bg-[#BEF264] active:scale-[0.97]",
                                    "disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                                )}
                            >
                                Process &amp; Download ZIP
                            </button>
                        </div>
                    </motion.div>
                )}
            </div>
        </div>
    );
}
