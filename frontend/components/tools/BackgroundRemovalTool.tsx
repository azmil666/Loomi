"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { FileUpload } from "@/components/ui/file-upload";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { MorphingSquare } from "@/components/ui/morphing-square";

const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export default function BackgroundRemovalTool() {
    const [file, setFile] = useState<File | null>(null);
    const [loading, setLoading] = useState(false);
    const [originalSize, setOriginalSize] = useState<number | null>(null);
    const [resultUrl, setResultUrl] = useState<string | null>(null);

    const allowedTypes = ["image/png", "image/jpeg", "image/webp"];

    useEffect(() => {
        return () => {
            if (resultUrl) URL.revokeObjectURL(resultUrl);
        };
    }, [resultUrl]);

    const formatBytes = (bytes: number) => {
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1024 * 1024)
            return (bytes / 1024).toFixed(1) + " KB";
        return (bytes / (1024 * 1024)).toFixed(2) + " MB";
    };

    const handleFileChange = (newFiles: File[]) => {
        if (!newFiles.length) {
            setFile(null);
            setOriginalSize(null);
            setResultUrl(null);
            return;
        }

        const selected = newFiles[0];

        if (!allowedTypes.includes(selected.type)) {
            toast.error("Invalid file type", {
                description: "Only PNG, JPEG and WEBP files are allowed.",
            });
            return;
        }

        setFile(selected);
        setOriginalSize(selected.size);
        setResultUrl(null);
    };

    const handleRemoveBackground = async () => {
        if (!file) return;

        const formData = new FormData();
        formData.append("image", file);

        setLoading(true);

        try {
            const response = await fetch(`${API_URL}/api/background`, {
                method: "POST",
                body: formData,
            });

            if (!response.ok) {
                toast.error("Processing failed", {
                    description: "Please try again.",
                });
                setLoading(false);
                return;
            }

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);

            setResultUrl(url);

            toast.success("Background removed successfully!");
        } catch {
            toast.error("Server unavailable", {
                description: "Check if backend is running.",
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
                        <p className="text-sm font-medium text-[#0F172A]">
                            Removing background...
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
                    Background Removal
                </h1>
                <p className="mt-2 text-base text-[#475569]">
                    AI-powered background removal with transparent PNG output.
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
                        className="flex flex-col items-center gap-4 p-6 sm:p-8 border-t border-slate-100 mt-2"
                    >
                        <button
                            type="button"
                            onClick={handleRemoveBackground}
                            disabled={loading}
                            className={cn(
                                "w-full sm:w-auto h-11 px-8 rounded-full font-semibold text-sm transition-[transform,background-color] duration-150 ease-[var(--ease-out)] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500",
                                "bg-[#A3E635] text-[#0F172A] hover:bg-[#BEF264] active:scale-[0.97]",
                                "disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                            )}
                        >
                            Remove Background
                        </button>
                    </motion.div>
                )}

                {originalSize && (
                    <div className="px-6 sm:px-8 pb-4 text-sm text-[#475569] tabular-nums">
                        <p>
                            Original Size:{" "}
                            <span className="text-[#0F172A] font-semibold">
                                {formatBytes(originalSize)}
                            </span>
                        </p>
                    </div>
                )}

                {resultUrl && (
                    <div className="px-6 sm:px-8 pb-8 flex flex-col items-center gap-5">
                        <div className="border border-slate-200 rounded-xl overflow-hidden bg-[linear-gradient(45deg,#f1f5f9_25%,transparent_25%),linear-gradient(-45deg,#f1f5f9_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#f1f5f9_75%),linear-gradient(-45deg,transparent_75%,#f1f5f9_75%)] bg-[length:16px_16px] bg-[position:0_0,0_8px,8px_-8px,-8px_0px] p-4">
                            <img
                                src={resultUrl}
                                alt="Background removed"
                                className="max-h-[400px] object-contain"
                            />
                        </div>

                        <a
                            href={resultUrl}
                            download="loomi-background-removed.png"
                            className="inline-flex items-center gap-2 rounded-full bg-[#111111] text-white px-7 py-2.5 font-semibold text-sm hover:bg-neutral-800 transition"
                        >
                            <Download className="w-4 h-4" />
                            Download PNG
                        </a>
                    </div>
                )}
            </div>
        </div>
    );
}
