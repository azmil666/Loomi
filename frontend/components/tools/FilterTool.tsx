"use client";

import { useEffect, useState } from "react";
import { FileUpload } from "@/components/ui/file-upload";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { MorphingSquare } from "@/components/ui/morphing-square";
import ArrowNarrowLeftIcon from "@/components/ui/arrow-narrow-left-icon";
import { useRouter } from "next/navigation";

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
    const router = useRouter();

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
        <main className="min-h-screen bg-neutral-950 text-neutral-50 py-35 px-6">
            {loading && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
                    <div className="flex flex-col items-center gap-6">
                        <MorphingSquare />
                        <p className="text-sm text-neutral-300 tracking-wide">
                            Applying filter...
                        </p>
                    </div>
                </div>
            )}

            <div className="mx-auto w-full max-w-3xl">
                <header className="mb-12 flex items-center gap-4">
                    <button
                        onClick={() => router.back()}
                        className="group flex items-center justify-center w-10 h-10 transition-all duration-200"
                    >
                        <ArrowNarrowLeftIcon className="w-5 h-5 text-neutral-400 group-hover:text-white transition-colors duration-200" />
                    </button>

                    <div>
                        <h1 className="text-4xl font-bold tracking-tighter text-white">
                            Image Filters
                        </h1>
                        <p className="mt-2 text-neutral-400">
                            Apply color and tonal filters with instant live preview.
                        </p>
                    </div>
                </header>

                <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-2 shadow-2xl">
                    <div className="w-full bg-neutral-950 rounded-xl border border-neutral-800 overflow-hidden">
                        <FileUpload onChange={handleFileChange} />
                    </div>

                    {preview && (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="flex flex-col items-center gap-6 p-8 border-t border-neutral-800 mt-2"
                        >
                            <div className="w-full flex justify-center rounded-xl border border-neutral-800 bg-neutral-950 p-4">
                                <img
                                    src={preview}
                                    alt="Filtered preview"
                                    style={{ filter: selectedFilter.css }}
                                    className="max-h-96 object-contain rounded-lg transition duration-300"
                                />
                            </div>

                            <div className="w-full">
                                <label className="block text-[10px] uppercase tracking-widest font-bold text-neutral-500 mb-3">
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
                                                        ? "bg-neutral-800/80 border-white/30 text-white"
                                                        : "bg-neutral-900/60 border-neutral-800 text-neutral-400 hover:bg-neutral-800/40 hover:text-neutral-200"
                                                )}
                                            >
                                                <img
                                                    src={preview}
                                                    alt={f.name}
                                                    style={{ filter: f.css }}
                                                    className="w-20 h-20 object-cover rounded-lg border border-neutral-800"
                                                />
                                                <span className="text-xs font-medium mt-2">
                                                    {f.name}
                                                </span>
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className="w-full flex justify-end">
                                <button
                                    onClick={handleApplyFilter}
                                    disabled={loading}
                                    className={cn(
                                        "w-full sm:w-auto h-12 px-10 rounded-lg font-bold text-sm transition-all duration-200 flex items-center justify-center",
                                        "bg-white text-black hover:bg-neutral-200 active:scale-95",
                                        "disabled:bg-neutral-800 disabled:text-neutral-500 disabled:cursor-not-allowed"
                                    )}
                                >
                                    Apply & Download
                                </button>
                            </div>
                        </motion.div>
                    )}
                </div>
            </div>
        </main>
    );
}
