"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FileRejection, useDropzone } from "react-dropzone";
import { motion } from "framer-motion";
import { toast } from "sonner";
import Link from "next/link";
import { ArrowLeft, Download, RotateCcw, Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { GridPattern } from "@/components/ui/file-upload";
import { MorphingSquare } from "@/components/ui/morphing-square";

const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const MAX_PREVIEW_TILES = 144;

const ALLOWED_BASE_TYPES = [
    "image/png",
    "image/jpeg",
    "image/webp",
    "image/avif",
    "image/gif",
    "image/tiff",
] as const;

const ALLOWED_LOGO_TYPES = [
    "image/png",
    "image/jpeg",
    "image/webp",
] as const;

type WatermarkMode = "text" | "logo";
type WatermarkLayout = "single" | "tile";
type WatermarkFormat = "" | "png" | "jpeg" | "webp";
type WatermarkPosition =
    | "top-left"
    | "top-center"
    | "top-right"
    | "middle-left"
    | "center"
    | "middle-right"
    | "bottom-left"
    | "bottom-center"
    | "bottom-right";

const POSITIONS: Array<{ value: WatermarkPosition; label: string }> = [
    { value: "top-left", label: "TL" },
    { value: "top-center", label: "TC" },
    { value: "top-right", label: "TR" },
    { value: "middle-left", label: "ML" },
    { value: "center", label: "C" },
    { value: "middle-right", label: "MR" },
    { value: "bottom-left", label: "BL" },
    { value: "bottom-center", label: "BC" },
    { value: "bottom-right", label: "BR" },
];

function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getSinglePositionStyle(
    position: WatermarkPosition,
    marginPct: number,
    rotation: number
): React.CSSProperties {
    const m = `${marginPct}%`;
    const style: React.CSSProperties = {
        position: "absolute",
        pointerEvents: "none",
    };

    let translateX = "0%";
    let translateY = "0%";

    if (position.endsWith("left")) {
        style.left = m;
    } else if (position.endsWith("right")) {
        style.right = m;
    } else {
        style.left = "50%";
        translateX = "-50%";
    }

    if (position.startsWith("top")) {
        style.top = m;
    } else if (position.startsWith("bottom")) {
        style.bottom = m;
    } else {
        style.top = "50%";
        translateY = "-50%";
    }

    style.transform = `translate(${translateX}, ${translateY}) rotate(${rotation}deg)`;
    return style;
}

export default function WatermarkTool() {
    const [baseFile, setBaseFile] = useState<File | null>(null);
    const [basePreview, setBasePreview] = useState<string | null>(null);
    const [logoFile, setLogoFile] = useState<File | null>(null);
    const [logoPreview, setLogoPreview] = useState<string | null>(null);

    const [mode, setMode] = useState<WatermarkMode>("text");
    const [text, setText] = useState<string>("Loomi");
    const [fontSize, setFontSize] = useState<number>(5);
    const [color, setColor] = useState<string>("#ffffff");
    const [bold, setBold] = useState<boolean>(false);
    const [scale, setScale] = useState<number>(20);

    const [opacityPct, setOpacityPct] = useState<number>(50);
    const [rotation, setRotation] = useState<number>(0);
    const [layout, setLayout] = useState<WatermarkLayout>("single");
    const [position, setPosition] = useState<WatermarkPosition>("bottom-right");
    const [margin, setMargin] = useState<number>(4);
    const [gap, setGap] = useState<number>(10);
    const [staggered, setStaggered] = useState<boolean>(false);

    const [format, setFormat] = useState<WatermarkFormat>("");
    const [quality, setQuality] = useState<number>(90);

    const [loading, setLoading] = useState<boolean>(false);
    const [resultUrl, setResultUrl] = useState<string | null>(null);
    const [resultSize, setResultSize] = useState<number | null>(null);
    const [resultExt, setResultExt] = useState<string>("png");

    const previewImgRef = useRef<HTMLImageElement | null>(null);
    const [previewDims, setPreviewDims] = useState<{
        width: number;
        height: number;
    }>({ width: 500, height: 320 });

    const [debouncedTileKey, setDebouncedTileKey] = useState<number>(0);

    useEffect(() => {
        return () => {
            if (basePreview) URL.revokeObjectURL(basePreview);
        };
    }, [basePreview]);

    useEffect(() => {
        return () => {
            if (logoPreview) URL.revokeObjectURL(logoPreview);
        };
    }, [logoPreview]);

    useEffect(() => {
        return () => {
            if (resultUrl) URL.revokeObjectURL(resultUrl);
        };
    }, [resultUrl]);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedTileKey((k) => k + 1);
        }, 80);
        return () => clearTimeout(timer);
    }, [
        layout,
        mode,
        text,
        fontSize,
        scale,
        gap,
        staggered,
        rotation,
        previewDims.width,
        previewDims.height,
    ]);

    const measurePreview = useCallback(() => {
        const img = previewImgRef.current;
        if (!img) return;
        if (img.clientWidth > 0 && img.clientHeight > 0) {
            setPreviewDims({
                width: img.clientWidth,
                height: img.clientHeight,
            });
        }
    }, []);

    useEffect(() => {
        window.addEventListener("resize", measurePreview);
        return () => window.removeEventListener("resize", measurePreview);
    }, [measurePreview]);

    const onBaseDropAccepted = useCallback((accepted: File[]) => {
        const selected = accepted[0];
        if (!selected) return;

        if (!(ALLOWED_BASE_TYPES as readonly string[]).includes(selected.type)) {
            toast.error("Unsupported file type", {
                description:
                    "Only PNG, JPEG, WEBP, AVIF, GIF, and TIFF files are allowed.",
            });
            return;
        }
        if (selected.size > MAX_FILE_SIZE_BYTES) {
            toast.error("File is too large", {
                description: "Maximum allowed file size is 5 MB.",
            });
            return;
        }

        setBaseFile(selected);
        setBasePreview(URL.createObjectURL(selected));
        setResultUrl(null);
        setResultSize(null);
    }, []);

    const onBaseDropRejected = useCallback((rejections: FileRejection[]) => {
        const err = rejections[0]?.errors[0];
        if (err?.code === "file-too-large") {
            toast.error("File is too large", {
                description: "Maximum allowed file size is 5 MB.",
            });
            return;
        }
        if (err?.code === "file-invalid-type") {
            toast.error("Unsupported file type", {
                description:
                    "Only PNG, JPEG, WEBP, AVIF, GIF, and TIFF files are allowed.",
            });
            return;
        }
        toast.error("Upload rejected", {
            description: "Please select a valid image under 5 MB.",
        });
    }, []);

    const onLogoDropAccepted = useCallback((accepted: File[]) => {
        const selected = accepted[0];
        if (!selected) return;

        if (!(ALLOWED_LOGO_TYPES as readonly string[]).includes(selected.type)) {
            toast.error("Unsupported logo format", {
                description: "Logo must be PNG, JPEG, or WebP (SVG is not allowed).",
            });
            return;
        }
        if (selected.size > MAX_FILE_SIZE_BYTES) {
            toast.error("Logo is too large", {
                description: "Maximum allowed logo size is 5 MB.",
            });
            return;
        }

        setLogoFile(selected);
        setLogoPreview(URL.createObjectURL(selected));
    }, []);

    const onLogoDropRejected = useCallback((rejections: FileRejection[]) => {
        const err = rejections[0]?.errors[0];
        if (err?.code === "file-too-large") {
            toast.error("Logo is too large", {
                description: "Maximum allowed logo size is 5 MB.",
            });
            return;
        }
        if (err?.code === "file-invalid-type") {
            toast.error("Unsupported logo format", {
                description: "Logo must be PNG, JPEG, or WebP (SVG is not allowed).",
            });
            return;
        }
        toast.error("Logo upload rejected", {
            description: "Please select a PNG, JPEG, or WebP logo under 5 MB.",
        });
    }, []);

    const baseDropzone = useDropzone({
        onDropAccepted: onBaseDropAccepted,
        onDropRejected: onBaseDropRejected,
        multiple: false,
        maxFiles: 1,
        maxSize: MAX_FILE_SIZE_BYTES,
        accept: {
            "image/png": [],
            "image/jpeg": [],
            "image/webp": [],
            "image/avif": [],
            "image/gif": [],
            "image/tiff": [],
        },
    });

    const logoDropzone = useDropzone({
        onDropAccepted: onLogoDropAccepted,
        onDropRejected: onLogoDropRejected,
        multiple: false,
        maxFiles: 1,
        maxSize: MAX_FILE_SIZE_BYTES,
        accept: {
            "image/png": [],
            "image/jpeg": [],
            "image/webp": [],
        },
    });

    const isValid =
        Boolean(baseFile) &&
        (mode === "text" ? text.trim().length > 0 : Boolean(logoFile));

    const tilePositions = useMemo(() => {
        void debouncedTileKey;
        if (layout !== "tile") return [];

        const w = previewDims.width;
        const h = previewDims.height;
        const stampW =
            mode === "text"
                ? Math.max(
                      24,
                      Math.round(
                          0.65 * ((fontSize / 100) * w) * Math.max(1, text.length)
                      )
                  )
                : Math.max(20, Math.round((scale / 100) * w));
        const stampH =
            mode === "text"
                ? Math.max(16, Math.round(((fontSize / 100) * w) * 1.25))
                : Math.max(20, Math.round(stampW * 0.5));

        const gapPx = Math.round((gap / 100) * w);
        const stepX = Math.max(24, stampW + gapPx);
        const stepY = Math.max(20, stampH + gapPx);

        const coords: Array<{ left: number; top: number }> = [];
        let rowIdx = 0;

        for (let y = 0; y < h; y += stepY) {
            const offset = staggered && rowIdx % 2 === 1 ? Math.floor(stepX / 2) : 0;
            const startX = offset > 0 ? offset - stepX : 0;

            for (let x = startX; x < w; x += stepX) {
                if (coords.length >= MAX_PREVIEW_TILES) break;
                coords.push({ left: x, top: y });
            }
            if (coords.length >= MAX_PREVIEW_TILES) break;
            rowIdx++;
        }

        return coords;
    }, [
        debouncedTileKey,
        layout,
        previewDims.width,
        previewDims.height,
        mode,
        fontSize,
        text.length,
        scale,
        gap,
        staggered,
    ]);

    const handleApply = async () => {
        if (!baseFile || !isValid) return;

        const formData = new FormData();
        formData.append("image", baseFile);
        if (mode === "logo" && logoFile) {
            formData.append("logo", logoFile);
        }
        formData.append("mode", mode);
        if (mode === "text") {
            formData.append("text", text);
            formData.append("fontSize", String(fontSize));
            formData.append("color", color);
            formData.append("bold", String(bold));
        } else {
            formData.append("scale", String(scale));
        }
        formData.append("opacity", String(opacityPct / 100));
        formData.append("rotation", String(rotation));
        formData.append("layout", layout);
        formData.append("position", position);
        formData.append("margin", String(margin));
        formData.append("gap", String(gap));
        formData.append("staggered", String(staggered));
        if (format) {
            formData.append("format", format);
        }
        formData.append("quality", String(quality));

        setLoading(true);

        try {
            const res = await fetch(`${API_URL}/api/watermark`, {
                method: "POST",
                body: formData,
            });

            if (!res.ok) {
                const errData: { error?: string } | null = await res
                    .json()
                    .catch(() => null);
                toast.error(errData?.error || "Watermarking failed", {
                    description:
                        res.status === 413
                            ? "Uploaded file exceeds the 5 MB limit."
                            : undefined,
                });
                return;
            }

            const blob = await res.blob();
            const url = URL.createObjectURL(blob);

            const contentType = res.headers.get("content-type") || "";
            const ext = contentType.includes("jpeg")
                ? "jpeg"
                : contentType.includes("webp")
                  ? "webp"
                  : "png";

            setResultUrl(url);
            setResultSize(blob.size);
            setResultExt(ext);
            toast.success("Watermark applied successfully!");
        } catch {
            toast.error("Server unavailable", {
                description: "Please check if backend service is running.",
            });
        } finally {
            setLoading(false);
        }
    };

    const previewFontPx = Math.max(8, (fontSize / 100) * previewDims.width);
    const previewLogoPx = Math.max(16, (scale / 100) * previewDims.width);
    const previewOpacity = opacityPct / 100;

    return (
        <div className="mx-auto w-full max-w-5xl px-4 sm:px-6 py-10 sm:py-14">
            {loading && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm">
                    <div className="flex flex-col items-center gap-5 rounded-2xl border border-slate-900/[0.08] bg-white px-8 py-6 shadow-xl">
                        <MorphingSquare />
                        <p className="text-sm font-medium text-[#0F172A]">
                            Applying watermark...
                        </p>
                    </div>
                </div>
            )}

            <div>
                <header className="mb-8">
                    <Link
                        href="/tools"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0F172A] transition-colors mb-4"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Back to Tools
                    </Link>

                    <div>
                        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#0F172A]">
                            Watermark &amp; Stamp Studio
                        </h1>
                        <p className="mt-2 text-base text-[#475569]">
                            Add custom text or logo watermarks with opacity, rotation, and tiled layouts.
                        </p>
                    </div>
                </header>

                <div className="rounded-[20px] border border-transparent bg-white p-2 shadow-[var(--shadow-surface)]">
                    {/* Base Image Dropzone */}
                    <div
                        {...baseDropzone.getRootProps()}
                        className={cn(
                            "relative overflow-hidden w-full bg-white rounded-xl border border-dashed transition-colors cursor-pointer p-10 text-center",
                            baseDropzone.isDragActive
                                ? "border-lime-500 bg-lime-50/30"
                                : "border-slate-300 hover:border-slate-400"
                        )}
                    >
                        <input {...baseDropzone.getInputProps()} />
                        <div className="pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,white,transparent)]">
                            <GridPattern />
                        </div>
                        <div className="relative z-10 flex flex-col items-center justify-center gap-3">
                            <div className="w-12 h-12 rounded-xl bg-white border border-slate-900/[0.08] shadow-sm flex items-center justify-center">
                                <Upload className="w-5 h-5 text-[#475569]" />
                            </div>
                            <div>
                                <p className="text-sm font-semibold text-[#0F172A]">
                                    {baseDropzone.isDragActive
                                        ? "Drop base image here"
                                        : "Drag & drop base image or click to browse"}
                                </p>
                                <p className="text-xs text-[#64748B] mt-1">
                                    PNG, JPEG, WEBP, AVIF, GIF, TIFF — max 5 MB
                                </p>
                            </div>
                        </div>

                        {baseFile && (
                            <div
                                onClick={(e) => e.stopPropagation()}
                                className="relative z-10 mt-5 mx-auto max-w-md flex items-center justify-between gap-3 rounded-xl border border-slate-900/[0.08] bg-white px-4 py-2.5 text-left shadow-xs"
                            >
                                <div className="min-w-0">
                                    <p className="text-sm font-medium text-[#0F172A] truncate">
                                        {baseFile.name}
                                    </p>
                                    <p className="text-xs text-[#64748B]">
                                        {formatBytes(baseFile.size)}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setBaseFile(null);
                                        setBasePreview(null);
                                        setResultUrl(null);
                                        setResultSize(null);
                                    }}
                                    aria-label="Remove base image"
                                    className="p-1.5 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-50 transition"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        )}
                    </div>

                    {basePreview && (
                        <motion.div
                            initial={{ opacity: 0, y: 6, scale: 0.985 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                            className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6 p-6 sm:p-8 border-t border-slate-100 mt-2"
                        >
                            {/* Controls Column */}
                            <div className="flex flex-col gap-5">
                                {/* Mode Toggle */}
                                <div>
                                    <span className="block text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2">
                                        Watermark Mode
                                    </span>
                                    <div className="grid grid-cols-2 rounded-lg border border-slate-200 bg-slate-100 p-1">
                                        {(["text", "logo"] as WatermarkMode[]).map((m) => (
                                            <button
                                                key={m}
                                                type="button"
                                                onClick={() => setMode(m)}
                                                className={cn(
                                                    "py-2 rounded-md text-xs font-semibold capitalize transition",
                                                    mode === m
                                                        ? "bg-[#111111] text-white"
                                                        : "text-[#475569] hover:text-[#0F172A]"
                                                )}
                                            >
                                                {m}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {mode === "text" ? (
                                    <div className="space-y-4">
                                        <div>
                                            <label
                                                htmlFor="wm-text"
                                                className="block text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2"
                                            >
                                                Watermark Text ({text.length}/100)
                                            </label>
                                            <input
                                                id="wm-text"
                                                type="text"
                                                maxLength={100}
                                                value={text}
                                                onChange={(e) => setText(e.target.value)}
                                                placeholder="© Loomi Studio"
                                                className="w-full bg-slate-50 border border-slate-200 text-sm rounded-lg px-3.5 py-2.5 text-[#0F172A] focus:border-slate-400 outline-none"
                                            />
                                        </div>

                                        <div className="flex items-center justify-between gap-4">
                                            <div className="flex items-center gap-2.5">
                                                <label
                                                    htmlFor="wm-color"
                                                    className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B]"
                                                >
                                                    Color
                                                </label>
                                                <input
                                                    id="wm-color"
                                                    type="color"
                                                    value={color}
                                                    onChange={(e) => setColor(e.target.value)}
                                                    className="h-8 w-10 rounded border border-slate-300 bg-white cursor-pointer"
                                                />
                                                <span className="text-xs font-mono text-[#475569]">
                                                    {color}
                                                </span>
                                            </div>

                                            <button
                                                type="button"
                                                aria-pressed={bold}
                                                onClick={() => setBold(!bold)}
                                                className={cn(
                                                    "px-3 py-1.5 rounded-lg text-xs font-bold border transition",
                                                    bold
                                                        ? "bg-[#111111] text-white border-[#111111]"
                                                        : "bg-white text-[#475569] border-slate-200 hover:border-slate-300"
                                                )}
                                            >
                                                Bold
                                            </button>
                                        </div>

                                        <div>
                                            <label
                                                htmlFor="wm-font-size"
                                                className="block text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2"
                                            >
                                                Text Size: {fontSize}% of width
                                            </label>
                                            <input
                                                id="wm-font-size"
                                                type="range"
                                                min={1}
                                                max={30}
                                                step={1}
                                                value={fontSize}
                                                onChange={(e) =>
                                                    setFontSize(Number(e.target.value))
                                                }
                                                className="w-full accent-[#111111] cursor-pointer"
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        <div
                                            {...logoDropzone.getRootProps()}
                                            className={cn(
                                                "rounded-xl border border-dashed p-4 text-center cursor-pointer transition-colors bg-slate-50",
                                                logoDropzone.isDragActive
                                                    ? "border-lime-500 bg-lime-50/40"
                                                    : "border-slate-300 hover:border-slate-400"
                                            )}
                                        >
                                            <input {...logoDropzone.getInputProps()} />
                                            <p className="text-xs font-semibold text-[#0F172A]">
                                                Drop logo or click to upload
                                            </p>
                                            <p className="text-[11px] text-[#64748B] mt-1">
                                                PNG, JPEG, WebP — max 5 MB
                                            </p>
                                        </div>

                                        {logoFile && logoPreview && (
                                            <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <img
                                                        src={logoPreview}
                                                        alt="Logo thumbnail"
                                                        className="w-10 h-10 object-contain rounded bg-white border border-slate-200 p-1"
                                                    />
                                                    <div className="min-w-0">
                                                        <p className="text-xs font-medium text-[#0F172A] truncate">
                                                            {logoFile.name}
                                                        </p>
                                                        <p className="text-[11px] text-[#64748B]">
                                                            {formatBytes(logoFile.size)}
                                                        </p>
                                                    </div>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setLogoFile(null);
                                                        setLogoPreview(null);
                                                    }}
                                                    aria-label="Remove logo"
                                                    className="p-1 text-slate-400 hover:text-red-500"
                                                >
                                                    <X className="w-4 h-4" />
                                                </button>
                                            </div>
                                        )}

                                        <div>
                                            <label
                                                htmlFor="wm-logo-scale"
                                                className="block text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2"
                                            >
                                                Logo Scale: {scale}% of width
                                            </label>
                                            <input
                                                id="wm-logo-scale"
                                                type="range"
                                                min={2}
                                                max={100}
                                                step={1}
                                                value={scale}
                                                onChange={(e) => setScale(Number(e.target.value))}
                                                className="w-full accent-[#111111] cursor-pointer"
                                            />
                                        </div>
                                    </div>
                                )}

                                {/* Shared Opacity & Rotation */}
                                <div className="space-y-4 pt-2 border-t border-slate-100">
                                    <div>
                                        <label
                                            htmlFor="wm-opacity"
                                            className="block text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2"
                                        >
                                            Opacity: {opacityPct}%
                                        </label>
                                        <input
                                            id="wm-opacity"
                                            type="range"
                                            min={0}
                                            max={100}
                                            step={1}
                                            value={opacityPct}
                                            onChange={(e) =>
                                                setOpacityPct(Number(e.target.value))
                                            }
                                            className="w-full accent-[#111111] cursor-pointer"
                                        />
                                    </div>

                                    <div>
                                        <div className="flex items-center justify-between mb-2">
                                            <label
                                                htmlFor="wm-rotation"
                                                className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B]"
                                            >
                                                Rotation: {rotation}°
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => setRotation(0)}
                                                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] hover:text-[#0F172A] transition"
                                            >
                                                <RotateCcw className="w-3 h-3" />
                                                Reset
                                            </button>
                                        </div>
                                        <input
                                            id="wm-rotation"
                                            type="range"
                                            min={-180}
                                            max={180}
                                            step={1}
                                            value={rotation}
                                            onChange={(e) =>
                                                setRotation(Number(e.target.value))
                                            }
                                            className="w-full accent-[#111111] cursor-pointer"
                                        />
                                    </div>
                                </div>

                                {/* Layout Toggle */}
                                <div className="space-y-4 pt-2 border-t border-slate-100">
                                    <div>
                                        <span className="block text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2">
                                            Layout
                                        </span>
                                        <div className="grid grid-cols-2 rounded-lg border border-slate-200 bg-slate-100 p-1">
                                            {(["single", "tile"] as WatermarkLayout[]).map(
                                                (l) => (
                                                    <button
                                                        key={l}
                                                        type="button"
                                                        onClick={() => setLayout(l)}
                                                        className={cn(
                                                            "py-2 rounded-md text-xs font-semibold capitalize transition",
                                                            layout === l
                                                                ? "bg-[#111111] text-white"
                                                                : "text-[#475569] hover:text-[#0F172A]"
                                                        )}
                                                    >
                                                        {l}
                                                    </button>
                                                )
                                            )}
                                        </div>
                                    </div>

                                    {layout === "single" ? (
                                        <div className="space-y-4">
                                            <div>
                                                <span className="block text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2">
                                                    Position
                                                </span>
                                                <div className="grid grid-cols-3 gap-1.5">
                                                    {POSITIONS.map((p) => (
                                                        <button
                                                            key={p.value}
                                                            type="button"
                                                            onClick={() => setPosition(p.value)}
                                                            className={cn(
                                                                "py-2 rounded-md text-xs font-mono font-semibold border transition",
                                                                position === p.value
                                                                    ? "bg-[#111111] text-white border-[#111111]"
                                                                    : "bg-white border-slate-200 text-[#475569] hover:text-[#0F172A]"
                                                            )}
                                                        >
                                                            {p.label}
                                                        </button>
                                                    ))}
                                                </div>
                                            </div>

                                            <div>
                                                <label
                                                    htmlFor="wm-margin"
                                                    className="block text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2"
                                                >
                                                    Margin: {margin}%
                                                </label>
                                                <input
                                                    id="wm-margin"
                                                    type="range"
                                                    min={0}
                                                    max={20}
                                                    step={1}
                                                    value={margin}
                                                    onChange={(e) =>
                                                        setMargin(Number(e.target.value))
                                                    }
                                                    className="w-full accent-[#111111] cursor-pointer"
                                                />
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="space-y-4">
                                            <div>
                                                <label
                                                    htmlFor="wm-gap"
                                                    className="block text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2"
                                                >
                                                    Tile Gap: {gap}%
                                                </label>
                                                <input
                                                    id="wm-gap"
                                                    type="range"
                                                    min={0}
                                                    max={50}
                                                    step={1}
                                                    value={gap}
                                                    onChange={(e) =>
                                                        setGap(Number(e.target.value))
                                                    }
                                                    className="w-full accent-[#111111] cursor-pointer"
                                                />
                                            </div>

                                            <label className="flex items-center gap-2.5 cursor-pointer select-none">
                                                <input
                                                    type="checkbox"
                                                    checked={staggered}
                                                    onChange={(e) =>
                                                        setStaggered(e.target.checked)
                                                    }
                                                    className="h-4 w-4 accent-[#111111] rounded cursor-pointer"
                                                />
                                                <span className="text-xs font-medium text-[#0F172A]">
                                                    Staggered rows (brick pattern)
                                                </span>
                                            </label>
                                        </div>
                                    )}
                                </div>

                                {/* Output Format & Quality */}
                                <div className="space-y-4 pt-2 border-t border-slate-100">
                                    <div>
                                        <label
                                            htmlFor="wm-format"
                                            className="block text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2"
                                        >
                                            Output Format
                                        </label>
                                        <select
                                            id="wm-format"
                                            value={format}
                                            onChange={(e) =>
                                                setFormat(e.target.value as WatermarkFormat)
                                            }
                                            className="w-full bg-slate-50 border border-slate-200 text-sm rounded-lg px-3.5 py-2.5 text-[#0F172A] focus:border-slate-400 outline-none"
                                        >
                                            <option value="">Original</option>
                                            <option value="png">PNG</option>
                                            <option value="jpeg">JPEG</option>
                                            <option value="webp">WebP</option>
                                        </select>
                                    </div>

                                    {(format === "jpeg" || format === "webp") && (
                                        <div>
                                            <label
                                                htmlFor="wm-quality"
                                                className="block text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2"
                                            >
                                                Quality: {quality}%
                                            </label>
                                            <input
                                                id="wm-quality"
                                                type="range"
                                                min={1}
                                                max={100}
                                                step={1}
                                                value={quality}
                                                onChange={(e) =>
                                                    setQuality(Number(e.target.value))
                                                }
                                                className="w-full accent-[#111111] cursor-pointer"
                                            />
                                        </div>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    onClick={handleApply}
                                    disabled={loading || !isValid}
                                    className={cn(
                                        "w-full h-11 rounded-full font-semibold text-sm transition-[transform,background-color] duration-150 ease-[var(--ease-out)] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500",
                                        "bg-[#A3E635] text-[#0F172A] hover:bg-[#BEF264] active:scale-[0.97]",
                                        "disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                                    )}
                                >
                                    Apply Watermark
                                </button>
                            </div>

                            {/* Live Preview & Result Column */}
                            <div className="flex flex-col gap-5">
                                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-col items-center gap-3">
                                    <div className="relative inline-block max-w-full overflow-hidden rounded-lg">
                                        <img
                                            ref={previewImgRef}
                                            src={basePreview}
                                            alt="Watermark live preview"
                                            onLoad={measurePreview}
                                            className="block max-h-[480px] w-auto object-contain select-none"
                                        />

                                        {/* Approximate Overlay */}
                                        <div
                                            aria-hidden="true"
                                            className="absolute inset-0 overflow-hidden pointer-events-none"
                                        >
                                            {layout === "single" ? (
                                                <div
                                                    style={getSinglePositionStyle(
                                                        position,
                                                        margin,
                                                        rotation
                                                    )}
                                                >
                                                    {mode === "text" ? (
                                                        <span
                                                            style={{
                                                                color,
                                                                opacity: previewOpacity,
                                                                fontSize: `${previewFontPx}px`,
                                                                fontWeight: bold ? 700 : 400,
                                                                lineHeight: 1.1,
                                                                whiteSpace: "nowrap",
                                                                display: "inline-block",
                                                            }}
                                                        >
                                                            {text}
                                                        </span>
                                                    ) : (
                                                        logoPreview && (
                                                            <img
                                                                src={logoPreview}
                                                                alt=""
                                                                style={{
                                                                    width: `${previewLogoPx}px`,
                                                                    opacity: previewOpacity,
                                                                    display: "block",
                                                                }}
                                                            />
                                                        )
                                                    )}
                                                </div>
                                            ) : (
                                                tilePositions.map((pt, idx) => (
                                                    <div
                                                        key={idx}
                                                        style={{
                                                            position: "absolute",
                                                            left: `${pt.left}px`,
                                                            top: `${pt.top}px`,
                                                            transform: `rotate(${rotation}deg)`,
                                                        }}
                                                    >
                                                        {mode === "text" ? (
                                                            <span
                                                                style={{
                                                                    color,
                                                                    opacity: previewOpacity,
                                                                    fontSize: `${previewFontPx}px`,
                                                                    fontWeight: bold ? 700 : 400,
                                                                    lineHeight: 1.1,
                                                                    whiteSpace: "nowrap",
                                                                    display: "inline-block",
                                                                }}
                                                            >
                                                                {text}
                                                            </span>
                                                        ) : (
                                                            logoPreview && (
                                                                <img
                                                                    src={logoPreview}
                                                                    alt=""
                                                                    style={{
                                                                        width: `${previewLogoPx}px`,
                                                                        opacity: previewOpacity,
                                                                        display: "block",
                                                                    }}
                                                                />
                                                            )
                                                        )}
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </div>

                                    <p className="text-[11px] text-[#64748B] text-center">
                                        Preview is approximate; the download is rendered on the server.
                                    </p>
                                </div>

                                {resultUrl && (
                                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 flex flex-col items-center gap-4">
                                        <div className="w-full flex items-center justify-between text-xs text-[#64748B]">
                                            <span className="uppercase tracking-wider font-semibold text-[#64748B]">
                                                Rendered Result
                                            </span>
                                            {resultSize !== null && (
                                                <span className="text-[#0F172A] font-semibold">
                                                    {formatBytes(resultSize)}
                                                </span>
                                            )}
                                        </div>

                                        <img
                                            src={resultUrl}
                                            alt="Watermarked output"
                                            className="max-h-[380px] object-contain rounded-lg outline outline-1 -outline-offset-1 outline-black/10"
                                        />

                                        <a
                                            href={resultUrl}
                                            download={`loomi-watermarked.${resultExt}`}
                                            className="inline-flex items-center gap-2 bg-[#111111] text-white px-7 py-2.5 rounded-full font-semibold text-sm hover:bg-neutral-800 transition"
                                        >
                                            <Download className="w-4 h-4" />
                                            Download Image
                                        </a>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    )}
                </div>
            </div>
        </div>
    );
}
