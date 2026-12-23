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

export default function BulkPage() {
    const [files, setFiles] = useState<File[]>([]);
    const [loading, setLoading] = useState(false);

    const [operation, setOperation] = useState("compress");
    const [quality, setQuality] = useState(80);
    const [format, setFormat] = useState("png");
    const [width, setWidth] = useState(800);
    const [height, setHeight] = useState(0);

    const handleFileChange = (newFiles: File[]) => {
        if (!newFiles.length) {
            setFiles([]);
            return;
        }
        setFiles(newFiles);
    };

    const handleProcess = async () => {
        if (!files.length) return;

        const formData = new FormData();
        files.forEach((file) => {
            formData.append("images", file);
        });

        let url = `${API_URL}/api/bulk?operation=${operation}`;

        if (operation === "compress") {
            url += `&quality=${quality}&format=jpeg`;
        }
        if (operation === "convert") {
            url += `&format=${format}`;
        }
        if (operation === "resize") {
            url += `&width=${width}&height=${height}`;
        }

        setLoading(true);

        try {
            const res = await fetch(url, {
                method: "POST",
                body: formData,
            });

            if (!res.ok) {
                toast.error("Bulk processing failed");
                setLoading(false);
                return;
            }

            const blob = await res.blob();
            const downloadUrl = window.URL.createObjectURL(blob);

            const a = document.createElement("a");
            a.href = downloadUrl;
            a.download = "loomi-bulk-output.zip";
            a.click();
            window.URL.revokeObjectURL(downloadUrl);

            toast.success("Processing complete!");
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
                            Processing images...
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
                    Process multiple images simultaneously and download as a ZIP archive.
                </p>
            </header>

            <div className="rounded-[20px] border border-transparent bg-white p-2 shadow-[var(--shadow-surface)]">
                <div className="w-full rounded-xl border border-slate-200/70 overflow-hidden">
                    <FileUpload onChange={handleFileChange} multiple />
                </div>

                {files.length > 0 && (
                    <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.985 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                        className="flex flex-col gap-6 p-6 sm:p-8 border-t border-slate-100 mt-2"
                    >
                        <div className="flex flex-col">
                            <label className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2">
                                Operation
                            </label>
                            <select
                                value={operation}
                                onChange={(e) => setOperation(e.target.value)}
                                className="bg-slate-50 border border-slate-200 text-sm rounded-lg px-4 py-2.5 text-[#0F172A] focus:border-slate-400 outline-none"
                            >
                                <option value="compress">Compress</option>
                                <option value="resize">Resize</option>
                                <option value="convert">Convert</option>
                                <option value="stripMetadata">Strip Metadata</option>
                            </select>
                        </div>

                        {operation === "compress" && (
                            <div>
                                <label className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2 block">
                                    Quality: {quality}%
                                </label>
                                <input
                                    type="range"
                                    min="1"
                                    max="100"
                                    value={quality}
                                    onChange={(e) => setQuality(Number(e.target.value))}
                                    className="w-full accent-[#111111] cursor-pointer"
                                />
                            </div>
                        )}

                        {operation === "convert" && (
                            <div>
                                <label className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2 block">
                                    Format
                                </label>
                                <select
                                    value={format}
                                    onChange={(e) => setFormat(e.target.value)}
                                    className="w-full bg-slate-50 border border-slate-200 text-sm rounded-lg px-4 py-2.5 text-[#0F172A] focus:border-slate-400 outline-none"
                                >
                                    <option value="png">PNG</option>
                                    <option value="jpeg">JPEG</option>
                                    <option value="webp">WEBP</option>
                                    <option value="avif">AVIF</option>
                                    <option value="tiff">TIFF</option>
                                </select>
                            </div>
                        )}

                        {operation === "resize" && (
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2 block">
                                        Width (px)
                                    </label>
                                    <input
                                        type="number"
                                        value={width}
                                        onChange={(e) => setWidth(Number(e.target.value))}
                                        className="bg-slate-50 border border-slate-200 text-sm rounded-lg px-4 py-2.5 text-[#0F172A] w-full focus:border-slate-400 outline-none"
                                    />
                                </div>

                                <div>
                                    <label className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2 block">
                                        Height (px)
                                    </label>
                                    <input
                                        type="number"
                                        value={height}
                                        onChange={(e) => setHeight(Number(e.target.value))}
                                        className="bg-slate-50 border border-slate-200 text-sm rounded-lg px-4 py-2.5 text-[#0F172A] w-full focus:border-slate-400 outline-none"
                                    />
                                </div>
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
