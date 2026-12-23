"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FileUpload } from "@/components/ui/file-upload";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { MorphingSquare } from "@/components/ui/morphing-square";

const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export default function CompressorTool() {
    const [file, setFile] = useState<File | null>(null);
    const [format, setFormat] = useState("webp");
    const [quality, setQuality] = useState(80);
    const [loading, setLoading] = useState(false);
    const [originalSize, setOriginalSize] = useState<number | null>(null);
    const [compressedSize, setCompressedSize] = useState<number | null>(null);

    const formatBytes = (bytes: number) => {
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1024 * 1024)
            return (bytes / 1024).toFixed(1) + " KB";
        return (bytes / (1024 * 1024)).toFixed(2) + " MB";
    };

    const handleFileChange = (files: File[]) => {
        if (!files.length) {
            setFile(null);
            setOriginalSize(null);
            setCompressedSize(null);
            return;
        }

        const selected = files[0];
        setFile(selected);
        setOriginalSize(selected.size);
        setCompressedSize(null);
    };

    const handleCompress = async () => {
        if (!file) return;

        const formData = new FormData();
        formData.append("image", file);
        formData.append("format", format);
        formData.append("quality", quality.toString());

        setLoading(true);

        try {
            const response = await fetch(`${API_URL}/api/compress`, {
                method: "POST",
                body: formData,
            });

            if (!response.ok) {
                toast.error("Compression failed");
                setLoading(false);
                return;
            }

            const blob = await response.blob();
            setCompressedSize(blob.size);

            const url = window.URL.createObjectURL(blob);

            const a = document.createElement("a");
            a.href = url;
            a.download = `loomi-compressed.${format}`;
            a.click();
            window.URL.revokeObjectURL(url);

            toast.success("Compression successful!");
        } catch {
            toast.error("Server unavailable");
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
                        <p className="text-sm font-medium text-[#0F172A]">
                            Compressing image...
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
                    Image Compressor
                </h1>
                <p className="mt-2 text-base text-[#475569]">
                    Reduce image file size while preserving visual quality.
                </p>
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
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
                            <div className="flex flex-col w-full sm:w-auto">
                                <label className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2">
                                    Target Format
                                </label>
                                <select
                                    className="bg-slate-50 border border-slate-200 text-sm rounded-lg px-4 py-2.5 text-[#0F172A] focus:border-slate-400 outline-none transition"
                                    value={format}
                                    onChange={(e) => setFormat(e.target.value)}
                                >
                                    <option value="webp">WEBP</option>
                                    <option value="png">PNG</option>
                                    <option value="jpeg">JPEG</option>
                                    <option value="avif">AVIF</option>
                                    <option value="tiff">TIFF</option>
                                    <option value="gif">GIF</option>
                                </select>
                            </div>

                            <div className="flex flex-col w-full sm:w-64">
                                <label className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2">
                                    Quality: {quality}%
                                </label>
                                <input
                                    type="range"
                                    min="10"
                                    max="100"
                                    value={quality}
                                    onChange={(e) => setQuality(Number(e.target.value))}
                                    className="w-full accent-[#111111] cursor-pointer"
                                />
                            </div>
                        </div>

                        <div className="flex justify-end">
                            <button
                                type="button"
                                onClick={handleCompress}
                                disabled={loading}
                                className={cn(
                                    "w-full sm:w-auto h-11 px-8 rounded-full font-semibold text-sm transition-[transform,background-color] duration-150 ease-[var(--ease-out)] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500",
                                    "bg-[#A3E635] text-[#0F172A] hover:bg-[#BEF264] active:scale-[0.97]",
                                    "disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                                )}
                            >
                                Compress &amp; Download
                            </button>
                        </div>
                    </motion.div>
                )}

                {originalSize && (
                    <div className="px-6 sm:px-8 pb-6 text-sm text-[#475569] space-y-1 tabular-nums">
                        <p>
                            Original Size:{" "}
                            <span className="text-[#0F172A] font-semibold">
                                {formatBytes(originalSize)}
                            </span>
                        </p>

                        {compressedSize && (
                            <>
                                <p>
                                    Compressed Size:{" "}
                                    <span className="text-[#0F172A] font-semibold">
                                        {formatBytes(compressedSize)}
                                    </span>
                                </p>

                                {compressedSize < originalSize ? (
                                    <p>
                                        Saved:{" "}
                                        <span className="text-emerald-600 font-semibold">
                                            {(
                                                ((originalSize - compressedSize) / originalSize) *
                                                100
                                            ).toFixed(1)}
                                            %
                                        </span>
                                    </p>
                                ) : (
                                    <p>
                                        Increased by:{" "}
                                        <span className="text-rose-600 font-semibold">
                                            {(
                                                ((compressedSize - originalSize) / originalSize) *
                                                100
                                            ).toFixed(1)}
                                            %
                                        </span>
                                    </p>
                                )}
                            </>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
