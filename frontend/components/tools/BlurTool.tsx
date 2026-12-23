"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { FileUpload } from "@/components/ui/file-upload";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { MorphingSquare } from "@/components/ui/morphing-square";

const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export default function BlurPage() {
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [result, setResult] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const canvasRef = useRef<HTMLCanvasElement>(null);
    const drawing = useRef(false);

    useEffect(() => {
        return () => {
            if (preview) URL.revokeObjectURL(preview);
        };
    }, [preview]);

    useEffect(() => {
        return () => {
            if (result) URL.revokeObjectURL(result);
        };
    }, [result]);

    const handleFileChange = (files: File[]) => {
        if (!files.length) {
            setFile(null);
            setPreview(null);
            setResult(null);
            return;
        }

        const selected = files[0];

        if (!selected.type.startsWith("image/")) {
            toast.error("Invalid file", {
                description: "Only image files are supported.",
            });
            return;
        }

        setFile(selected);
        setPreview(URL.createObjectURL(selected));
        setResult(null);
    };

    const startDraw = () => {
        drawing.current = true;
    };

    const stopDraw = () => {
        drawing.current = false;
    };

    const draw = (e: React.MouseEvent<HTMLCanvasElement>) => {
        if (!drawing.current) return;

        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const rect = canvas.getBoundingClientRect();
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;

        const x = (e.clientX - rect.left) * scaleX;
        const y = (e.clientY - rect.top) * scaleY;

        ctx.fillStyle = "white";
        ctx.beginPath();
        ctx.arc(x, y, 30, 0, Math.PI * 2);
        ctx.fill();
    };

    const clearMask = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        ctx.fillStyle = "black";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    };

    const applyBlur = async () => {
        if (!file || !canvasRef.current) return;

        const canvas = canvasRef.current;

        const maskBlob: Blob = await new Promise((resolve) =>
            canvas.toBlob((blob) => resolve(blob!), "image/png")
        );

        const formData = new FormData();
        formData.append("image", file);
        formData.append("mask", maskBlob, "mask.png");

        setLoading(true);

        try {
            const res = await fetch(`${API_URL}/api/blur`, {
                method: "POST",
                body: formData,
            });

            if (!res.ok) {
                toast.error("Blur failed");
                setLoading(false);
                return;
            }

            const blob = await res.blob();
            setResult(URL.createObjectURL(blob));

            toast.success("Blur applied");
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
                            Processing blur...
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
                    Blur Brush
                </h1>
                <p className="mt-2 text-base text-[#475569]">
                    Paint over sensitive regions of an image to blur them selectively.
                </p>
            </header>

            <div className="rounded-[20px] border border-transparent bg-white p-2 shadow-[var(--shadow-surface)]">
                <div className="w-full rounded-xl border border-slate-200/70 overflow-hidden">
                    <FileUpload onChange={handleFileChange} />
                </div>

                {preview && (
                    <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.985 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                        className="p-6 sm:p-8 border-t border-slate-100 mt-2 space-y-6"
                    >
                        <div className="flex justify-center rounded-xl border border-slate-200 bg-slate-50 p-4">
                            <div className="relative inline-block">
                                <img
                                    src={preview}
                                    alt="Blur brush canvas"
                                    className="rounded-lg max-w-full"
                                    onLoad={(e) => {
                                        const img = e.currentTarget;
                                        const canvas = canvasRef.current;
                                        if (!canvas) return;

                                        canvas.width = img.naturalWidth;
                                        canvas.height = img.naturalHeight;

                                        canvas.style.width = img.width + "px";
                                        canvas.style.height = img.height + "px";

                                        const ctx = canvas.getContext("2d");
                                        if (!ctx) return;

                                        ctx.fillStyle = "black";
                                        ctx.fillRect(0, 0, canvas.width, canvas.height);
                                    }}
                                />

                                <canvas
                                    ref={canvasRef}
                                    className="absolute top-0 left-0 cursor-crosshair opacity-50"
                                    onMouseDown={startDraw}
                                    onMouseUp={stopDraw}
                                    onMouseLeave={stopDraw}
                                    onMouseMove={draw}
                                />
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-3">
                            <button
                                type="button"
                                onClick={clearMask}
                                className="h-11 px-5 rounded-full border border-slate-200 bg-white text-sm font-semibold text-[#0F172A] hover:bg-slate-50 transition"
                            >
                                Clear Mask
                            </button>

                            <button
                                type="button"
                                onClick={applyBlur}
                                disabled={loading}
                                className={cn(
                                    "h-11 px-8 rounded-full font-semibold text-sm transition-all",
                                    "bg-[#A3E635] text-[#0F172A] hover:bg-[#BEF264] active:scale-[0.98]",
                                    "disabled:bg-slate-100 disabled:text-slate-400"
                                )}
                            >
                                Apply Blur
                            </button>
                        </div>

                        {result && (
                            <div className="pt-6 border-t border-slate-100 flex flex-col items-center gap-4">
                                <h3 className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B]">
                                    Blurred Result
                                </h3>

                                <img
                                    src={result}
                                    alt="Blurred output"
                                    className="rounded-xl outline outline-1 -outline-offset-1 outline-black/10 max-w-full max-h-96 object-contain"
                                />

                                <button
                                    type="button"
                                    onClick={() => {
                                        const a = document.createElement("a");
                                        a.href = result;
                                        a.download = "loomi-blurred.png";
                                        a.click();
                                    }}
                                    className="inline-flex items-center gap-2 px-7 py-2.5 rounded-full bg-[#111111] text-white hover:bg-neutral-800 font-semibold text-sm transition"
                                >
                                    <Download className="w-4 h-4" />
                                    Download Image
                                </button>
                            </div>
                        )}
                    </motion.div>
                )}
            </div>
        </div>
    );
}
