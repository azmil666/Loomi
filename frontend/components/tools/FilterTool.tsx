"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FileUpload } from "@/components/ui/file-upload";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { MorphingSquare } from "@/components/ui/morphing-square";

const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

const filters = [
    { name: "Original", value: "original", css: "none" },
    { name: "B/W", value: "bw", css: "grayscale(100%)" },
    { name: "Warm", value: "warm", css: "sepia(65%) saturate(1.4) brightness(1.05)" },
    { name: "Cool", value: "cool", css: "sepia(100%) hue-rotate(175deg) saturate(1.5)" },
    { name: "Sepia", value: "sepia", css: "sepia(100%) brightness(0.9)" },
    { name: "Bright", value: "bright", css: "brightness(1.3)" },
] as const;

type FilterOption = (typeof filters)[number];

export default function FilterTool() {
    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState<string | null>(null);
    const [selectedFilter, setSelectedFilter] = useState<FilterOption>(filters[0]);
    const [loading, setLoading] = useState(false);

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

    const handleFileChange = (newFiles: File[]) => {
        if (!newFiles.length) {
            setFile(null);
            setPreview(null);
            setSelectedFilter(filters[0]);
            return;
        }

        const selected = newFiles[0];

        if (!allowedTypes.includes(selected.type)) {
            toast.error("Invalid file type", {
                description: "Only PNG, JPEG, WEBP, AVIF, GIF and TIFF files are allowed.",
            });
            return;
        }

        setFile(selected);
        setPreview(URL.createObjectURL(selected));
        setSelectedFilter(filters[0]);
    };

    const handleApplyFilter = async () => {
        if (!file) return;

        const formData = new FormData();
        formData.append("image", file);
        formData.append("filter", selectedFilter.value);

        setLoading(true);

        try {
            const response = await fetch(`${API_URL}/api/filter`, {
                method: "POST",
                body: formData,
            });

            if (!response.ok) {
                toast.error("Filtering failed", {
                    description: "Please try again.",
                });
                return;
            }

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);

            const a = document.createElement("a");
            a.href = url;
            a.download = `loomi-filtered-${selectedFilter.value}.png`;
            a.click();

            setTimeout(() => {
                window.URL.revokeObjectURL(url);
            }, 1000);

            toast.success("Filter applied successfully!");
        } catch {
            toast.error("Server unavailable", {
                description: "Please check if service is running.",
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
                            Applying filter...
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
                    Image Filters
                </h1>
                <p className="mt-2 text-base text-[#475569]">
                    Apply color and tonal filters with instant live preview.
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
                        className="flex flex-col items-center gap-6 p-6 sm:p-8 border-t border-slate-100 mt-2"
                    >
                        <div className="w-full flex justify-center rounded-xl border border-slate-200 bg-slate-50 p-4">
                            <img
                                src={preview}
                                alt="Filtered preview"
                                style={{ filter: selectedFilter.css }}
                                className="max-h-96 object-contain rounded-lg transition duration-300"
                            />
                        </div>

                        <div className="w-full">
                            <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-3">
                                Select Filter
                            </label>

                            <div className="w-full overflow-x-auto">
                                <div className="flex gap-3 pb-2">
                                    {filters.map((f) => (
                                        <button
                                            key={f.value}
                                            type="button"
                                            onClick={() => setSelectedFilter(f)}
                                            className={cn(
                                                "flex flex-col items-center shrink-0 p-2 rounded-xl border transition-all duration-200",
                                                selectedFilter.value === f.value
                                                    ? "bg-lime-50 border-lime-500 text-[#0F172A] shadow-2xs"
                                                    : "bg-white border-slate-200 text-[#475569] hover:border-slate-300 hover:text-[#0F172A]"
                                            )}
                                        >
                                            <img
                                                src={preview}
                                                alt={f.name}
                                                style={{ filter: f.css }}
                                                className="w-20 h-20 object-cover rounded-lg border border-slate-200"
                                            />
                                            <span className="text-xs font-semibold mt-2">
                                                {f.name}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="w-full flex justify-end">
                            <button
                                type="button"
                                onClick={handleApplyFilter}
                                disabled={loading}
                                className={cn(
                                    "w-full sm:w-auto h-11 px-8 rounded-full font-semibold text-sm transition-[transform,background-color] duration-150 ease-[var(--ease-out)] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500",
                                    "bg-[#A3E635] text-[#0F172A] hover:bg-[#BEF264] active:scale-[0.97]",
                                    "disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                                )}
                            >
                                Apply &amp; Download
                            </button>
                        </div>
                    </motion.div>
                )}
            </div>
        </div>
    );
}
