"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FileUpload } from "@/components/ui/file-upload";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { MorphingSquare } from "@/components/ui/morphing-square";

const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export default function PaletteTool() {
    const [file, setFile] = useState<File | null>(null);
    const [palette, setPalette] = useState<string[]>([]);
    const [loading, setLoading] = useState(false);
    const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

    useEffect(() => {
        if (copiedIndex === null) return;
        const timer = setTimeout(() => setCopiedIndex(null), 1500);
        return () => clearTimeout(timer);
    }, [copiedIndex]);

    const handleFileChange = (newFiles: File[]) => {
        if (!newFiles.length) {
            setFile(null);
            setPalette([]);
            setCopiedIndex(null);
            return;
        }

        const selected = newFiles[0];

        if (!selected.type.startsWith("image/")) {
            toast.error("Invalid file", {
                description: "Please upload a valid image file.",
            });
            return;
        }

        setFile(selected);
        setPalette([]);
        setCopiedIndex(null);
    };

    const handleGenerate = async () => {
        if (!file) return;

        const formData = new FormData();
        formData.append("image", file);

        setLoading(true);

        try {
            const res = await fetch(`${API_URL}/api/palette`, {
                method: "POST",
                body: formData,
            });

            const data = await res.json();

            if (data.palette && Array.isArray(data.palette)) {
                const seen = new Set<string>();
                const uniquePalette: string[] = [];
                for (const raw of data.palette) {
                    if (typeof raw !== "string") continue;
                    const normalized = raw.trim().toLowerCase();
                    if (!normalized || seen.has(normalized)) continue;
                    seen.add(normalized);
                    uniquePalette.push(normalized);
                }
                setPalette(uniquePalette);
                setCopiedIndex(null);
                toast.success("Palette generated!");
            } else {
                toast.error("Palette extraction failed");
            }
        } catch {
            toast.error("Server unavailable");
        } finally {
            setLoading(false);
        }
    };

    const copyColor = (color: string, index: number) => {
        navigator.clipboard.writeText(color);
        setCopiedIndex(index);
        toast.success(`${color} copied`);
    };

    return (
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 py-10 sm:py-14">
            {loading && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm">
                    <div className="flex flex-col items-center gap-5 rounded-2xl border border-slate-900/[0.08] bg-white px-8 py-6 shadow-xl">
                        <MorphingSquare />
                        <p className="text-sm font-medium text-[#0F172A]">
                            Extracting colors...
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
                    Color Palette Generator
                </h1>
                <p className="mt-2 text-base text-[#475569]">
                    Extract dominant colors from an image and copy hex codes in one click.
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
                        className="flex flex-col items-center gap-6 p-6 sm:p-8 border-t border-slate-100 mt-2"
                    >
                        <button
                            type="button"
                            onClick={handleGenerate}
                            className="h-11 px-8 rounded-full font-semibold text-sm transition-[transform,background-color] duration-150 ease-[var(--ease-out)] flex items-center justify-center bg-[#A3E635] text-[#0F172A] hover:bg-[#BEF264] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500"
                        >
                            Generate Palette
                        </button>
                    </motion.div>
                )}

                {palette.length > 0 && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="p-6 sm:p-8 border-t border-slate-100"
                    >
                        <p className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-4">
                            Extracted Colors (Click to copy)
                        </p>

                        <div className="grid grid-cols-3 sm:grid-cols-6 gap-4">
                            {palette.map((color, index) => (
                                <button
                                    key={`${color}-${index}`}
                                    type="button"
                                    onClick={() => copyColor(color, index)}
                                    className="cursor-pointer group text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500 rounded-xl"
                                >
                                    <div
                                        className={`h-20 rounded-xl border shadow-xs transition-[transform,box-shadow] duration-150 group-hover:scale-105 ${
                                            copiedIndex === index
                                                ? "border-lime-500 ring-2 ring-lime-400/70"
                                                : "border-slate-900/[0.08]"
                                        }`}
                                        style={{ backgroundColor: color }}
                                    />
                                    <p className="text-xs font-mono font-medium text-center mt-2 text-[#475569] group-hover:text-[#0F172A]">
                                        {copiedIndex === index ? "Copied" : color}
                                    </p>
                                </button>
                            ))}
                        </div>
                    </motion.div>
                )}
            </div>
        </div>
    );
}
