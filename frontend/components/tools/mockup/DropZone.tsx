"use client";

import { ImagePlus, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

export const ALLOWED_MOCKUP_MIMES = [
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/avif",
    "image/gif",
] as const;

export const MAX_MOCKUP_FILE_BYTES = 25 * 1024 * 1024; // 25 MB

interface DropZoneProps {
    fileName: string | null;
    imageSize: { w: number; h: number } | null;
    onFileSelect: (file: File) => void;
}

export function validateMockupFile(file: File): string | null {
    if (
        !ALLOWED_MOCKUP_MIMES.includes(
            file.type as (typeof ALLOWED_MOCKUP_MIMES)[number]
        )
    ) {
        return "Unsupported file type. Please use PNG, JPEG, WebP, AVIF, or GIF.";
    }
    if (file.size > MAX_MOCKUP_FILE_BYTES) {
        return "File exceeds the 25 MB limit.";
    }
    return null;
}

export default function DropZone({
    fileName,
    imageSize,
    onFileSelect,
}: DropZoneProps) {
    const inputRef = useRef<HTMLInputElement | null>(null);
    const [dragging, setDragging] = useState(false);

    const handleFiles = (files: FileList | null) => {
        const file = files?.[0];
        if (!file) return;
        const err = validateMockupFile(file);
        if (err) {
            toast.error(err);
            return;
        }
        onFileSelect(file);
    };

    return (
        <div
            onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                handleFiles(e.dataTransfer.files);
            }}
            className={`rounded-xl border border-dashed transition px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
                dragging
                    ? "border-white bg-neutral-800/60"
                    : "border-neutral-800 bg-neutral-950/80 hover:border-neutral-700"
            }`}
        >
            <input
                ref={inputRef}
                type="file"
                accept={ALLOWED_MOCKUP_MIMES.join(",")}
                aria-label="Upload screenshot"
                onChange={(e) => {
                    handleFiles(e.target.files);
                    e.target.value = "";
                }}
                className="hidden"
            />

            <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-neutral-900 border border-neutral-800 flex items-center justify-center shrink-0">
                    <ImagePlus className="w-4 h-4 text-neutral-300" />
                </div>
                <div className="min-w-0">
                    <p className="text-xs font-medium text-neutral-200 truncate">
                        {fileName
                            ? fileName
                            : "Drop a screenshot, or press Cmd/Ctrl+V to paste"}
                    </p>
                    <p className="text-[11px] text-neutral-500">
                        {imageSize
                            ? `Source: ${imageSize.w} × ${imageSize.h} px`
                            : "PNG, JPEG, WebP, AVIF, GIF up to 25 MB"}
                    </p>
                </div>
            </div>

            <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-neutral-900 border border-neutral-800 text-neutral-200 hover:bg-neutral-800 hover:text-white transition shrink-0"
            >
                <Upload className="w-3.5 h-3.5" />
                Choose Image
            </button>
        </div>
    );
}
