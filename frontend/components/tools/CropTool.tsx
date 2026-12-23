"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import ReactCrop, { Crop, PixelCrop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import { FileUpload } from "@/components/ui/file-upload";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { MorphingSquare } from "@/components/ui/morphing-square";

const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export default function CropPage() {
    const [file, setFile] = useState<File | null>(null);
    const [image, setImage] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    const [crop, setCrop] = useState<Crop>({
        unit: "%",
        width: 50,
        height: 50,
        x: 25,
        y: 25,
    });

    const [pixelCrop, setPixelCrop] = useState<PixelCrop | null>(null);
    const imgRef = useRef<HTMLImageElement | null>(null);

    useEffect(() => {
        return () => {
            if (image) URL.revokeObjectURL(image);
        };
    }, [image]);

    const allowedTypes = [
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/avif",
        "image/gif",
        "image/tiff",
    ];

    const handleFileChange = (newFiles: File[]) => {
        if (!newFiles.length) {
            setFile(null);
            setImage(null);
            return;
        }

        const selected = newFiles[0];

        if (!allowedTypes.includes(selected.type)) {
            toast.error("Invalid file type", {
                description: "Only PNG, JPEG, WEBP and AVIF files are allowed.",
            });
            return;
        }

        setFile(selected);
        setImage(URL.createObjectURL(selected));
    };

    const handleCrop = async () => {
        if (!pixelCrop || !file || !imgRef.current) return;

        const img = imgRef.current;

        const scaleX = img.naturalWidth / img.width;
        const scaleY = img.naturalHeight / img.height;

        const scaledCrop = {
            x: pixelCrop.x * scaleX,
            y: pixelCrop.y * scaleY,
            width: pixelCrop.width * scaleX,
            height: pixelCrop.height * scaleY,
        };

        const formData = new FormData();
        formData.append("image", file);
        formData.append("x", String(scaledCrop.x));
        formData.append("y", String(scaledCrop.y));
        formData.append("width", String(scaledCrop.width));
        formData.append("height", String(scaledCrop.height));

        setLoading(true);

        try {
            const response = await fetch(`${API_URL}/api/crop`, {
                method: "POST",
                body: formData,
            });

            if (!response.ok) {
                toast.error("Cropping failed");
                setLoading(false);
                return;
            }

            const blob = await response.blob();
            const url = URL.createObjectURL(blob);

            const a = document.createElement("a");
            a.href = url;
            a.download = "loomi-cropped.png";
            a.click();
            URL.revokeObjectURL(url);

            toast.success("Image cropped successfully!");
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
                            Cropping image...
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
                    Image Crop Tool
                </h1>
                <p className="mt-2 text-base text-[#475569]">
                    Precisely crop images before downloading.
                </p>
            </header>

            <div className="rounded-[20px] border border-transparent bg-white p-2 shadow-[var(--shadow-surface)]">
                <div className="w-full rounded-xl border border-slate-200/70 overflow-hidden">
                    <FileUpload onChange={handleFileChange} />
                </div>

                {image && (
                    <motion.div
                        initial={{ opacity: 0, y: 6, scale: 0.985 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                        className="p-6 sm:p-8 border-t border-slate-100 mt-2 flex flex-col items-center gap-6"
                    >
                        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                            <ReactCrop
                                crop={crop}
                                onChange={(_c, percentCrop) => setCrop(percentCrop)}
                                onComplete={(c) => setPixelCrop(c)}
                            >
                                <img
                                    ref={imgRef}
                                    src={image}
                                    alt="Crop"
                                    className="max-h-[500px] rounded-md"
                                />
                            </ReactCrop>
                        </div>

                        <button
                            type="button"
                            onClick={handleCrop}
                            disabled={loading}
                            className={cn(
                                "h-11 px-8 rounded-full font-semibold text-sm transition-[transform,background-color] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500",
                                "bg-[#A3E635] text-[#0F172A] hover:bg-[#BEF264] active:scale-[0.97]",
                                "disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                            )}
                        >
                            Crop &amp; Download
                        </button>
                    </motion.div>
                )}
            </div>
        </div>
    );
}
