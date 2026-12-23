"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { FileUpload } from "@/components/ui/file-upload";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { MorphingSquare } from "@/components/ui/morphing-square";

const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export default function ImageToQRTool() {
    const [file, setFile] = useState<File | null>(null);
    const [qr, setQr] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const allowedTypes = [
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/avif",
    ];

    const handleFileChange = (newFiles: File[]) => {
        if (!newFiles.length) {
            setFile(null);
            setQr(null);
            return;
        }

        const selected = newFiles[0];

        if (!allowedTypes.includes(selected.type)) {
            toast.error("Invalid file type", {
                description: "Only PNG, JPEG, WEBP and AVIF images are supported.",
            });
            return;
        }

        setFile(selected);
        setQr(null);
    };

    const handleGenerate = async () => {
        if (!file) return;

        const formData = new FormData();
        formData.append("image", file);

        setLoading(true);

        try {
            const res = await fetch(`${API_URL}/api/qr/image`, {
                method: "POST",
                body: formData,
            });

            if (!res.ok) {
                toast.error("QR generation failed", {
                    description: "Please try again.",
                });
                return;
            }

            const data = await res.json();
            setQr(data.qr);

            toast.success("QR generated successfully!");
        } catch {
            toast.error("Server unavailable", {
                description: "Make sure the backend is running.",
            });
        } finally {
            setLoading(false);
        }
    };

    const downloadQR = () => {
        if (!qr) return;

        const a = document.createElement("a");
        a.href = qr;
        a.download = "loomi-image-qr.png";
        a.click();
    };

    return (
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-10 sm:py-14">
            {loading && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm">
                    <div className="flex flex-col items-center gap-5 rounded-2xl border border-slate-900/[0.08] bg-white px-8 py-6 shadow-xl">
                        <MorphingSquare />
                        <p className="text-sm font-medium text-[#0F172A]">
                            Generating QR...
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
                    Image → QR
                </h1>
                <p className="mt-2 text-base text-[#475569]">
                    Convert an image into a shareable, scannable QR code.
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
                        className="flex flex-col sm:flex-row items-center justify-between gap-6 p-6 sm:p-8 border-t border-slate-100 mt-2"
                    >
                        <p className="text-sm text-[#475569]">
                            Upload an image to generate a scannable QR code.
                        </p>

                        <button
                            type="button"
                            onClick={handleGenerate}
                            disabled={loading}
                            className={cn(
                                "w-full sm:w-auto h-11 px-8 rounded-full font-semibold text-sm transition-[transform,background-color] duration-150 ease-[var(--ease-out)] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500",
                                "bg-[#A3E635] text-[#0F172A] hover:bg-[#BEF264] active:scale-[0.97]",
                                "disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                            )}
                        >
                            Generate QR
                        </button>
                    </motion.div>
                )}

                {qr && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="flex flex-col items-center gap-5 p-6 sm:p-8 border-t border-slate-100"
                    >
                        <img
                            src={qr}
                            alt="QR Code"
                            className="w-56 h-56 border border-slate-200 rounded-xl p-2 bg-white shadow-xs"
                        />

                        <button
                            type="button"
                            onClick={downloadQR}
                            className="inline-flex items-center gap-2 h-11 px-7 rounded-full text-sm font-semibold bg-[#111111] text-white hover:bg-neutral-800 transition"
                        >
                            <Download className="w-4 h-4" />
                            Download QR
                        </button>
                    </motion.div>
                )}
            </div>
        </div>
    );
}
