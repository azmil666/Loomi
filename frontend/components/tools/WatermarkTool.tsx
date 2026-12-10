"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FileRejection, useDropzone } from "react-dropzone";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { Download, RotateCcw, Upload, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { MorphingSquare } from "@/components/ui/morphing-square";
import ArrowNarrowLeftIcon from "@/components/ui/arrow-narrow-left-icon";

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
    const router = useRouter();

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
        <main className="min-h-screen bg-neutral-950 text-neutral-50 py-35 px-6">
            {loading && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
                    <div className="flex flex-col items-center gap-6">
                        <MorphingSquare />
                        <p className="text-sm text-neutral-300 tracking-wide">
                            Applying watermark...
                        </p>
                    </div>
                </div>
            )}

            <div className="mx-auto w-full max-w-5xl">
                <header className="mb-12 flex items-center gap-4">
                    <button
                        type="button"
                        onClick={() => router.back()}
                        aria-label="Go back"
                        className="group flex items-center justify-center w-10 h-10 transition-all duration-200"
                    >
                        <ArrowNarrowLeftIcon className="w-5 h-5 text-neutral-400 group-hover:text-white transition-colors duration-200" />
                    </button>

                    <div>
                        <h1 className="text-4xl font-bold tracking-tighter text-white">
                            Watermark &amp; Stamp Studio
                        </h1>
                        <p className="mt-2 text-neutral-400">
                            Add custom text or logo watermarks with opacity, rotation, and tiled layouts.
                        </p>
                    </div>
                </header>

                <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-2 shadow-2xl">
                    {/* Base Image Dropzone */}
                    <div
                        {...baseDropzone.getRootProps()}
                        className={cn(
                            "w-full bg-neutral-950 rounded-xl border border-dashed transition-colors cursor-pointer p-8 text-center",
                            baseDropzone.isDragActive
                                ? "border-white bg-neutral-900/60"
                                : "border-neutral-800 hover:border-neutral-700"
                        )}
                    >
                        <input {...baseDropzone.getInputProps()} />
                        <div className="flex flex-col items-center justify-center gap-3">
                            <div className="w-11 h-11 rounded-lg bg-neutral-900 border border-neutral-800 flex items-center justify-center">
                                <Upload className="w-5 h-5 text-neutral-300" />
                            </div>
                            <div>
                                <p className="text-sm font-semibold text-neutral-200">
                                    {baseDropzone.isDragActive
                                        ? "Drop base image here"
                                        : "Drag & drop base image or click to browse"}
                                </p>
                                <p className="text-xs text-neutral-500 mt-1">
                                    PNG, JPEG, WEBP, AVIF, GIF, TIFF — max 5 MB
                                </p>
                            </div>
                        </div>

                        {baseFile && (
                            <div
                                onClick={(e) => e.stopPropagation()}
                                className="mt-5 mx-auto max-w-md flex items-center justify-between gap-3 rounded-lg border border-neutral-800 bg-neutral-900/80 px-4 py-2.5 text-left"
                            >
                                <div className="min-w-0">
                                    <p className="text-sm font-medium text-neutral-200 truncate">
                                        {baseFile.name}
                                    </p>
                                    <p className="text-xs text-neutral-400">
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
                                    className="p-1.5 rounded-md text-neutral-400 hover:text-red-400 hover:bg-red-500/10 transition"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        )}
                    </div>

                    {basePreview && (
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-6 p-6 sm:p-8 border-t border-neutral-800 mt-2"
                        >
                            {/* Controls Column */}
                            <div className="flex flex-col gap-5">
                                {/* Mode Toggle */}
                                <div>
                                    <span className="block text-[10px] uppercase tracking-widest font-bold text-neutral-500 mb-2">
                                        Watermark Mode
                                    </span>
                                    <div className="grid grid-cols-2 rounded-lg border border-neutral-800 bg-neutral-950 p-1">
                                        {(["text", "logo"] as WatermarkMode[]).map((m) => (
                                            <button
                                                key={m}
                                                type="button"
                                                onClick={() => setMode(m)}
                                                className={cn(
                                                    "py-2 rounded-md text-xs font-semibold capitalize transition",
                                                    mode === m
                                                        ? "bg-white text-black"
                                                        : "text-neutral-400 hover:text-white"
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
                                                className="block text-[10px] uppercase tracking-widest font-bold text-neutral-500 mb-2"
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
                                                className="w-full bg-neutral-900 border border-neutral-800 text-sm rounded-lg px-3.5 py-2.5 text-neutral-200 focus:ring-1 focus:ring-neutral-700 outline-none"
                                            />
                                        </div>

                                        <div className="flex items-center justify-between gap-4">
                                            <div className="flex items-center gap-2.5">
                                                <label
                                                    htmlFor="wm-color"
                                                    className="text-[10px] uppercase tracking-widest font-bold text-neutral-500"
                                                >
                                                    Color
                                                </label>
                                                <input
                                                    id="wm-color"
                                                    type="color"
                                                    value={color}
                                                    onChange={(e) => setColor(e.target.value)}
                                                    className="h-8 w-10 rounded border border-neutral-700 bg-neutral-900 cursor-pointer"
                                                />
                                                <span className="text-xs font-mono text-neutral-400">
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
                                                        ? "bg-white text-black border-white"
                                                        : "bg-neutral-900 text-neutral-300 border-neutral-800 hover:border-neutral-700"
                                                )}
                                            >
                                                Bold
                                            </button>
                                        </div>

                                        <div>
                                            <label
                                                htmlFor="wm-font-size"
                                                className="block text-[10px] uppercase tracking-widest font-bold text-neutral-500 mb-2"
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
                                                className="w-full accent-white cursor-pointer"
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        <div
                                            {...logoDropzone.getRootProps()}
                                            className={cn(
                                                "rounded-xl border border-dashed p-4 text-center cursor-pointer transition-colors bg-neutral-950",
                                                logoDropzone.isDragActive
                                                    ? "border-white bg-neutral-900"
                                                    : "border-neutral-800 hover:border-neutral-700"
                                            )}
                                        >
                                            <input {...logoDropzone.getInputProps()} />
                                            <p className="text-xs font-semibold text-neutral-200">
                                                Drop logo or click to upload
                                            </p>
                                            <p className="text-[11px] text-neutral-500 mt-1">
                                                PNG, JPEG, WebP — max 5 MB
                                            </p>
                                        </div>

                                        {logoFile && logoPreview && (
                                            <div className="flex items-center justify-between gap-3 rounded-lg border border-neutral-800 bg-neutral-900/80 p-2.5">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <img
                                                        src={logoPreview}
                                                        alt="Logo thumbnail"
                                                        className="w-10 h-10 object-contain rounded bg-neutral-950 border border-neutral-800 p-1"
                                                    />
                                                    <div className="min-w-0">
                                                        <p className="text-xs font-medium text-neutral-200 truncate">
                                                            {logoFile.name}
                                                        </p>
                                                        <p className="text-[11px] text-neutral-400">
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
                                                    className="p-1 text-neutral-400 hover:text-red-400"
                                                >
                                                    <X className="w-4 h-4" />
                                                </button>
                                            </div>
                                        )}

                                        <div>
                                            <label
                                                htmlFor="wm-logo-scale"
                                                className="block text-[10px] uppercase tracking-widest font-bold text-neutral-500 mb-2"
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
                                                className="w-full accent-white cursor-pointer"
                                            />
                                        </div>
                                    </div>
                                )}

                                {/* Shared Opacity & Rotation */}
                                <div className="space-y-4 pt-2 border-t border-neutral-800">
                                    <div>
                                        <label
                                            htmlFor="wm-opacity"
                                            className="block text-[10px] uppercase tracking-widest font-bold text-neutral-500 mb-2"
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
                                            className="w-full accent-white cursor-pointer"
                                        />
                                    </div>

                                    <div>
                                        <div className="flex items-center justify-between mb-2">
                                            <label
                                                htmlFor="wm-rotation"
                                                className="text-[10px] uppercase tracking-widest font-bold text-neutral-500"
                                            >
                                                Rotation: {rotation}°
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => setRotation(0)}
                                                className="inline-flex items-center gap-1 text-[11px] text-neutral-400 hover:text-white transition"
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
                                            className="w-full accent-white cursor-pointer"
                                        />
                                    </div>
                                </div>

                                {/* Layout Toggle */}
                                <div className="space-y-4 pt-2 border-t border-neutral-800">
                                    <div>
                                        <span className="block text-[10px] uppercase tracking-widest font-bold text-neutral-500 mb-2">
                                            Layout
                                        </span>
                                        <div className="grid grid-cols-2 rounded-lg border border-neutral-800 bg-neutral-950 p-1">
                                            {(["single", "tile"] as WatermarkLayout[]).map(
                                                (l) => (
                                                    <button
                                                        key={l}
                                                        type="button"
                                                        onClick={() => setLayout(l)}
                                                        className={cn(
                                                            "py-2 rounded-md text-xs font-semibold capitalize transition",
                                                            layout === l
                                                                ? "bg-white text-black"
                                                                : "text-neutral-400 hover:text-white"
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
                                                <span className="block text-[10px] uppercase tracking-widest font-bold text-neutral-500 mb-2">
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
                                                                    ? "bg-white text-black border-white"
                                                                    : "bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-white"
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
                                                    className="block text-[10px] uppercase tracking-widest font-bold text-neutral-500 mb-2"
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
                                                    className="w-full accent-white cursor-pointer"
                                                />
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="space-y-4">
                                            <div>
                                                <label
                                                    htmlFor="wm-gap"
                                                    className="block text-[10px] uppercase tracking-widest font-bold text-neutral-500 mb-2"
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
                                                    className="w-full accent-white cursor-pointer"
                                                />
                                            </div>

                                            <label className="flex items-center gap-2.5 cursor-pointer select-none">
                                                <input
                                                    type="checkbox"
                                                    checked={staggered}
                                                    onChange={(e) =>
                                                        setStaggered(e.target.checked)
                                                    }
                                                    className="h-4 w-4 accent-white rounded cursor-pointer"
                                                />
                                                <span className="text-xs font-medium text-neutral-300">
                                                    Staggered rows (brick pattern)
                                                </span>
                                            </label>
                                        </div>
                                    )}
                                </div>

                                {/* Output Format & Quality */}
                                <div className="space-y-4 pt-2 border-t border-neutral-800">
                                    <div>
                                        <label
                                            htmlFor="wm-format"
                                            className="block text-[10px] uppercase tracking-widest font-bold text-neutral-500 mb-2"
                                        >
                                            Output Format
                                        </label>
                                        <select
                                            id="wm-format"
                                            value={format}
                                            onChange={(e) =>
                                                setFormat(e.target.value as WatermarkFormat)
                                            }
                                            className="w-full bg-neutral-900 border border-neutral-800 text-sm rounded-lg px-3.5 py-2.5 text-neutral-200 focus:ring-1 focus:ring-neutral-700 outline-none"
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
                                                className="block text-[10px] uppercase tracking-widest font-bold text-neutral-500 mb-2"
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
                                                className="w-full accent-white cursor-pointer"
                                            />
                                        </div>
                                    )}
                                </div>

                                <button
                                    type="button"
                                    onClick={handleApply}
                                    disabled={loading || !isValid}
                                    className={cn(
                                        "w-full h-12 rounded-lg font-bold text-sm transition-all duration-200 flex items-center justify-center",
                                        "bg-white text-black hover:bg-neutral-200 active:scale-95",
                                        "disabled:bg-neutral-800 disabled:text-neutral-500 disabled:cursor-not-allowed"
                                    )}
                                >
                                    Apply Watermark
                                </button>
                            </div>

                            {/* Live Preview & Result Column */}
                            <div className="flex flex-col gap-5">
                                <div className="rounded-xl border border-neutral-800 bg-neutral-950 p-4 flex flex-col items-center gap-3">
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

                                    <p className="text-[11px] text-neutral-500 text-center">
                                        Preview is approximate; the download is rendered on the server.
                                    </p>
                                </div>

                                {resultUrl && (
                                    <div className="rounded-xl border border-neutral-800 bg-neutral-950 p-5 flex flex-col items-center gap-4">
                                        <div className="w-full flex items-center justify-between text-xs text-neutral-400">
                                            <span className="uppercase tracking-widest font-bold text-neutral-500">
                                                Rendered Result
                                            </span>
                                            {resultSize !== null && (
                                                <span className="text-neutral-200 font-medium">
                                                    {formatBytes(resultSize)}
                                                </span>
                                            )}
                                        </div>

                                        <img
                                            src={resultUrl}
                                            alt="Watermarked output"
                                            className="max-h-[380px] object-contain rounded-lg border border-neutral-800"
                                        />

                                        <a
                                            href={resultUrl}
                                            download={`loomi-watermarked.${resultExt}`}
                                            className="inline-flex items-center gap-2 bg-white text-black px-8 py-2.5 rounded-lg font-bold text-sm hover:bg-neutral-200 transition"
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
        </main>
    );
}
