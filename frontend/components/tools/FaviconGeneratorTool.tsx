"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FileRejection, useDropzone } from "react-dropzone";
import { motion } from "framer-motion";
import { toast } from "sonner";
import Link from "next/link";
import {
    AlertCircle,
    ArrowLeft,
    Check,
    CheckCircle2,
    Copy,
    Download,
    FileCode2,
    PackageCheck,
    RefreshCw,
    Sparkles,
    Trash2,
    Upload,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { GridPattern } from "@/components/ui/file-upload";
import { MorphingSquare } from "@/components/ui/morphing-square";

const API_URL =
    process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

type BackgroundPreset = "transparent" | "white" | "black" | "custom";

interface PreviewTileSpec {
    size: number;
    label: string;
    role: string;
    /** Rendered box size in px so 16/32/48 are 1:1 and larger icons fit cleanly */
    displayPx: number;
}

const PREVIEW_TILES: PreviewTileSpec[] = [
    { size: 16, label: "16×16", role: "Browser Tab", displayPx: 16 },
    { size: 32, label: "32×32", role: "Taskbar / Retinal", displayPx: 32 },
    { size: 48, label: "48×48", role: "Desktop Shortcut", displayPx: 48 },
    { size: 180, label: "180×180", role: "Apple Touch", displayPx: 72 },
    { size: 192, label: "192×192", role: "Android Chrome", displayPx: 76 },
    { size: 512, label: "512×512", role: "PWA Splash", displayPx: 88 },
];

interface ManifestAssetRow {
    filename: string;
    detail: string;
}

const BASE_MANIFEST_ASSETS: ManifestAssetRow[] = [
    { filename: "favicon.ico", detail: "16×16 & 32×32 multi-res ICO" },
    { filename: "favicon-16x16.png", detail: "16×16 PNG" },
    { filename: "favicon-32x32.png", detail: "32×32 PNG" },
    { filename: "favicon-48x48.png", detail: "48×48 PNG" },
    { filename: "favicon-64x64.png", detail: "64×64 PNG" },
    { filename: "favicon-96x96.png", detail: "96×96 PNG" },
    { filename: "favicon-128x128.png", detail: "128×128 PNG" },
    { filename: "favicon-192x192.png", detail: "192×192 PNG" },
    { filename: "favicon-256x256.png", detail: "256×256 PNG" },
    { filename: "favicon-512x512.png", detail: "512×512 PNG" },
    { filename: "apple-touch-icon.png", detail: "180×180 PNG" },
    { filename: "favicon-integration.html", detail: "HTML <head> snippet" },
];

interface GenerationResult {
    zipUrl: string;
    zipFilename: string;
    assetCount: number;
    assets: ManifestAssetRow[];
    htmlSnippet: string;
}

function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function buildHtmlSnippet(includeManifest: boolean, themeColor: string): string {
    const lines = [
        '<link rel="icon" type="image/x-icon" href="/favicon.ico">',
        '<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">',
        '<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">',
        '<link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png">',
        '<link rel="icon" type="image/png" sizes="96x96" href="/favicon-96x96.png">',
        '<link rel="icon" type="image/png" sizes="192x192" href="/favicon-192x192.png">',
        '<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">',
    ];
    if (includeManifest) {
        lines.push('<link rel="manifest" href="/site.webmanifest">');
    }
    lines.push(`<meta name="theme-color" content="${themeColor.trim() || "#ffffff"}">`);
    return lines.join("\n");
}

function sanitizeClientFilename(raw: string): string {
    const trimmed = raw.trim().replace(/\.zip$/i, "");
    const cleaned = trimmed
        .replace(/[^a-zA-Z0-9_-]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 64);
    return cleaned || "favicon-pack";
}

const CHECKERBOARD_STYLE: React.CSSProperties = {
    backgroundImage:
        "linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)",
    backgroundSize: "12px 12px",
    backgroundPosition: "0 0, 0 6px, 6px -6px, -6px 0",
    backgroundColor: "#f8fafc",
};

export default function FaviconGeneratorTool() {
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [file, setFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [dimensions, setDimensions] = useState<{
        width: number;
        height: number;
    } | null>(null);
    const [uploadError, setUploadError] = useState<string | null>(null);

    // Configuration state
    const [bgPreset, setBgPreset] = useState<BackgroundPreset>("transparent");
    const [customBgHex, setCustomBgHex] = useState<string>("#0f172a");
    const [padding, setPadding] = useState<number>(0);
    const [appName, setAppName] = useState<string>("My App");
    const [shortName, setShortName] = useState<string>("App");
    const [themeColor, setThemeColor] = useState<string>("#ffffff");
    const [backgroundColor, setBackgroundColor] = useState<string>("#ffffff");
    const [includeManifest, setIncludeManifest] = useState<boolean>(true);
    const [includeReadme, setIncludeReadme] = useState<boolean>(true);
    const [outputFilename, setOutputFilename] = useState<string>("favicon-pack");

    // Submission & results state
    const [loading, setLoading] = useState<boolean>(false);
    const [apiError, setApiError] = useState<string | null>(null);
    const [result, setResult] = useState<GenerationResult | null>(null);
    const [copied, setCopied] = useState<boolean>(false);

    useEffect(() => {
        return () => {
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
    }, [previewUrl]);

    useEffect(() => {
        return () => {
            if (result?.zipUrl) URL.revokeObjectURL(result.zipUrl);
        };
    }, [result]);

    const resolvedBackground = useMemo(() => {
        if (bgPreset === "transparent") return "transparent";
        if (bgPreset === "white") return "#ffffff";
        if (bgPreset === "black") return "#000000";
        return customBgHex;
    }, [bgPreset, customBgHex]);

    const isSquare =
        dimensions !== null && dimensions.width === dimensions.height;

    const isBgValid =
        resolvedBackground === "transparent" ||
        HEX_COLOR_RE.test(resolvedBackground.trim());
    const isThemeColorValid = HEX_COLOR_RE.test(themeColor.trim());
    const isManifestBgValid = HEX_COLOR_RE.test(backgroundColor.trim());

    const handleSelectedFile = useCallback((selected: File) => {
        setUploadError(null);
        setApiError(null);

        if (!(ALLOWED_TYPES as readonly string[]).includes(selected.type)) {
            const msg = "Only PNG, JPEG, and WebP images are supported.";
            setUploadError(msg);
            toast.error("Unsupported file type", { description: msg });
            return;
        }

        if (selected.size > MAX_FILE_SIZE_BYTES) {
            const msg = "Maximum allowed file size is 5 MB.";
            setUploadError(msg);
            toast.error("File is too large", { description: msg });
            return;
        }

        const nextUrl = URL.createObjectURL(selected);
        setFile(selected);
        setDimensions(null);
        setPreviewUrl(nextUrl);
    }, []);

    const onDropAccepted = useCallback(
        (acceptedFiles: File[]) => {
            const selected = acceptedFiles[0];
            if (selected) handleSelectedFile(selected);
        },
        [handleSelectedFile]
    );

    const onDropRejected = useCallback((rejections: FileRejection[]) => {
        const firstError = rejections[0]?.errors[0];
        if (firstError?.code === "file-too-large") {
            const msg = "Maximum allowed file size is 5 MB.";
            setUploadError(msg);
            toast.error("File is too large", { description: msg });
            return;
        }
        if (firstError?.code === "file-invalid-type") {
            const msg = "Only PNG, JPEG, and WebP images are supported.";
            setUploadError(msg);
            toast.error("Unsupported file type", { description: msg });
            return;
        }
        const msg = "Please upload a single PNG, JPEG, or WebP image under 5 MB.";
        setUploadError(msg);
        toast.error("Upload rejected", { description: msg });
    }, []);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDropAccepted,
        onDropRejected,
        multiple: false,
        maxFiles: 1,
        maxSize: MAX_FILE_SIZE_BYTES,
        accept: {
            "image/png": [],
            "image/jpeg": [],
            "image/webp": [],
        },
    });

    const handleRemoveFile = () => {
        setFile(null);
        setPreviewUrl(null);
        setDimensions(null);
        setUploadError(null);
        setApiError(null);
    };

    const handleReplaceClick = () => {
        fileInputRef.current?.click();
    };

    const triggerDownload = (url: string, filename: string) => {
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
    };

    const handleGenerate = async () => {
        if (!file || loading) return;

        if (dimensions && !isSquare) {
            toast.error("Square image required", {
                description:
                    "Please crop your image to a 1:1 aspect ratio before generating.",
            });
            return;
        }

        if (!isBgValid || !isThemeColorValid || !isManifestBgValid) {
            toast.error("Invalid HEX color", {
                description: "Please enter valid HEX colors (e.g. #ffffff).",
            });
            return;
        }

        setLoading(true);
        setApiError(null);

        const safeStem = sanitizeClientFilename(outputFilename);
        const zipFilename = `${safeStem}.zip`;

        const formData = new FormData();
        formData.append("image", file);
        formData.append("background", resolvedBackground.trim());
        formData.append("padding", String(padding));
        formData.append("filename", safeStem);
        formData.append("includeManifest", String(includeManifest));
        formData.append("includeReadme", String(includeReadme));
        formData.append("appName", appName.trim() || "My App");
        formData.append("shortName", shortName.trim() || "App");
        formData.append("themeColor", themeColor.trim());
        formData.append("backgroundColor", backgroundColor.trim());

        try {
            const response = await fetch(`${API_URL}/api/favicon`, {
                method: "POST",
                body: formData,
            });

            if (!response.ok) {
                let message = "Failed to generate icon pack.";
                try {
                    const data = await response.json();
                    if (typeof data?.error === "string") {
                        message = data.error;
                    }
                } catch {
                    // Fallback to generic message if response is not JSON
                }
                setApiError(message);
                toast.error("Generation failed", { description: message });
                return;
            }

            const blob = await response.blob();
            const zipUrl = URL.createObjectURL(blob);

            const assetsList: ManifestAssetRow[] = [...BASE_MANIFEST_ASSETS];
            if (includeManifest) {
                assetsList.push({
                    filename: "site.webmanifest",
                    detail: "PWA web app manifest",
                });
            }
            if (includeReadme) {
                assetsList.push({
                    filename: "README.txt",
                    detail: "Installation instructions",
                });
            }

            setResult({
                zipUrl,
                zipFilename,
                assetCount: assetsList.length,
                assets: assetsList,
                htmlSnippet: buildHtmlSnippet(includeManifest, themeColor),
            });

            triggerDownload(zipUrl, zipFilename);
            toast.success("Favicon pack generated!", {
                description: `${assetsList.length} assets packaged into ${zipFilename}`,
            });
        } catch {
            const msg = "Could not reach the backend service. Please try again.";
            setApiError(msg);
            toast.error("Server unavailable", { description: msg });
        } finally {
            setLoading(false);
        }
    };

    const handleCopySnippet = async () => {
        if (!result) return;
        try {
            await navigator.clipboard.writeText(result.htmlSnippet);
            setCopied(true);
            toast.success("HTML snippet copied to clipboard");
            setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error("Failed to copy snippet");
        }
    };

    const canGenerate =
        Boolean(file) &&
        !loading &&
        (dimensions === null || isSquare) &&
        isBgValid &&
        isThemeColorValid &&
        isManifestBgValid;

    return (
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 py-10 sm:py-14">
            {loading && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm">
                    <div className="flex flex-col items-center gap-5 rounded-2xl border border-slate-900/[0.08] bg-white px-8 py-6 shadow-xl">
                        <MorphingSquare />
                        <p className="text-sm font-medium text-[#0F172A]">
                            Generating favicon &amp; app icon pack...
                        </p>
                    </div>
                </div>
            )}

            {/* Hidden file input for "Replace image" */}
            <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                    const selected = e.target.files?.[0];
                    if (selected) handleSelectedFile(selected);
                    e.target.value = "";
                }}
            />

            {/* Header */}
            <header className="mb-8">
                <Link
                    href="/tools"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] hover:text-[#0F172A] transition-colors mb-4"
                >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back to Tools
                </Link>
                <div className="flex flex-wrap items-center gap-2.5">
                    <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#0F172A]">
                        Favicon &amp; App Icon Generator
                    </h1>
                    <span className="rounded-full bg-slate-100 border border-slate-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-[#475569]">
                        Developer Utilities
                    </span>
                </div>
                <p className="mt-2 text-base text-[#475569] max-w-2xl">
                    Upload one square logo to generate a multi-resolution{" "}
                    <code className="font-mono text-sm text-[#0F172A]">favicon.ico</code>,
                    all PNG &amp; Apple Touch sizes,{" "}
                    <code className="font-mono text-sm text-[#0F172A]">site.webmanifest</code>,
                    and ready-to-paste HTML tags.
                </p>
            </header>

            {/* Main Two-Column Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* LEFT COLUMN: Upload + Configuration */}
                <div className="lg:col-span-5 space-y-6">
                    {/* Upload Card */}
                    <section className="rounded-[20px] border border-transparent bg-white p-5 sm:p-6 shadow-[var(--shadow-surface)]">
                        <div className="flex items-center justify-between mb-4">
                            <h2 className="text-sm font-bold tracking-tight text-[#0F172A]">
                                1. Source Logo
                            </h2>
                            <span className="text-[11px] font-medium text-[#64748B]">
                                Square 1:1 · PNG, JPEG, WebP
                            </span>
                        </div>

                        {!file ? (
                            <div
                                {...getRootProps()}
                                className={cn(
                                    "relative cursor-pointer overflow-hidden rounded-xl border border-dashed p-8 text-center transition-[border-color,background-color] duration-150",
                                    isDragActive
                                        ? "border-lime-500 bg-lime-50/40"
                                        : "border-slate-300/80 bg-white hover:border-slate-400"
                                )}
                            >
                                <input {...getInputProps()} />
                                <div className="pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_center,white,transparent)]">
                                    <GridPattern />
                                </div>
                                <div className="relative z-10 flex flex-col items-center">
                                    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200/80 bg-white shadow-xs">
                                        <Upload className="h-5 w-5 text-[#475569]" />
                                    </div>
                                    <p className="text-sm font-semibold text-[#0F172A]">
                                        {isDragActive
                                            ? "Drop your square logo here"
                                            : "Drag & drop or click to upload"}
                                    </p>
                                    <p className="mt-1 text-xs text-[#64748B]">
                                        Recommended 512×512px or larger · Max 5 MB
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                <div className="flex items-center gap-4 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5">
                                    <div
                                        className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200/90"
                                        style={CHECKERBOARD_STYLE}
                                    >
                                        {previewUrl && (
                                            <img
                                                src={previewUrl}
                                                alt="Uploaded source logo"
                                                onLoad={(e) => {
                                                    const img = e.currentTarget;
                                                    setDimensions({
                                                        width: img.naturalWidth,
                                                        height: img.naturalHeight,
                                                    });
                                                }}
                                                className="h-full w-full object-contain"
                                            />
                                        )}
                                    </div>

                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm font-semibold text-[#0F172A]">
                                            {file.name}
                                        </p>
                                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#64748B] tabular-nums">
                                            <span>{formatBytes(file.size)}</span>
                                            {dimensions && (
                                                <>
                                                    <span>·</span>
                                                    <span
                                                        className={cn(
                                                            "font-medium",
                                                            isSquare
                                                                ? "text-emerald-700"
                                                                : "text-red-600"
                                                        )}
                                                    >
                                                        {dimensions.width}×{dimensions.height}px
                                                    </span>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={handleReplaceClick}
                                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 active:scale-[0.98] transition-[transform,background-color] duration-150"
                                    >
                                        <RefreshCw className="h-3.5 w-3.5 text-[#64748B]" />
                                        Replace image
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleRemoveFile}
                                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 hover:border-red-200 active:scale-[0.98] transition-[transform,background-color,border-color] duration-150"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                        Remove
                                    </button>
                                </div>
                            </div>
                        )}

                        {uploadError && (
                            <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                                <span>{uploadError}</span>
                            </div>
                        )}

                        {dimensions && !isSquare && (
                            <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
                                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                                <div>
                                    <p className="font-semibold">
                                        Square image required (received {dimensions.width}×
                                        {dimensions.height}px)
                                    </p>
                                    <p className="mt-0.5">
                                        Crop your logo to a 1:1 square first using the{" "}
                                        <Link
                                            href="/tools/crop"
                                            className="font-semibold underline underline-offset-2 hover:text-amber-950"
                                        >
                                            Image Crop tool
                                        </Link>
                                        .
                                    </p>
                                </div>
                            </div>
                        )}
                    </section>

                    {/* Configuration Card */}
                    <section className="rounded-[20px] border border-transparent bg-white p-5 sm:p-6 shadow-[var(--shadow-surface)] space-y-6">
                        <h2 className="text-sm font-bold tracking-tight text-[#0F172A]">
                            2. Icon &amp; Manifest Settings
                        </h2>

                        {/* Background */}
                        <div>
                            <label className="block text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-2">
                                Icon Background
                            </label>
                            <div className="grid grid-cols-4 gap-2">
                                {(
                                    [
                                        { id: "transparent", label: "Transparent" },
                                        { id: "white", label: "White" },
                                        { id: "black", label: "Black" },
                                        { id: "custom", label: "Custom" },
                                    ] as const
                                ).map((opt) => (
                                    <button
                                        key={opt.id}
                                        type="button"
                                        onClick={() => setBgPreset(opt.id)}
                                        className={cn(
                                            "rounded-lg border px-2.5 py-2 text-xs font-semibold transition-[background-color,color,border-color] duration-150",
                                            bgPreset === opt.id
                                                ? "border-[#111111] bg-[#111111] text-white"
                                                : "border-slate-200 bg-slate-50/70 text-[#475569] hover:border-slate-300 hover:text-[#0F172A]"
                                        )}
                                    >
                                        {opt.label}
                                    </button>
                                ))}
                            </div>

                            {bgPreset === "custom" && (
                                <div className="mt-2.5 flex items-center gap-2.5">
                                    <input
                                        type="color"
                                        aria-label="Custom background color picker"
                                        value={
                                            HEX_COLOR_RE.test(customBgHex)
                                                ? customBgHex
                                                : "#0f172a"
                                        }
                                        onChange={(e) => setCustomBgHex(e.target.value)}
                                        className="h-9 w-11 cursor-pointer rounded-lg border border-slate-200 bg-white p-0.5"
                                    />
                                    <input
                                        type="text"
                                        aria-label="Custom background HEX"
                                        value={customBgHex}
                                        onChange={(e) => setCustomBgHex(e.target.value)}
                                        placeholder="#0f172a"
                                        className={cn(
                                            "flex-1 rounded-lg border bg-slate-50 px-3 py-2 font-mono text-xs text-[#0F172A] outline-none",
                                            isBgValid
                                                ? "border-slate-200 focus:border-slate-400"
                                                : "border-red-300 focus:border-red-500"
                                        )}
                                    />
                                </div>
                            )}
                        </div>

                        {/* Padding Slider */}
                        <div>
                            <div className="flex items-center justify-between mb-2">
                                <label
                                    htmlFor="favicon-padding"
                                    className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B]"
                                >
                                    Inner Padding
                                </label>
                                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#0F172A]">
                                    {padding}%
                                </span>
                            </div>
                            <input
                                id="favicon-padding"
                                type="range"
                                min={0}
                                max={30}
                                step={1}
                                value={padding}
                                onChange={(e) => setPadding(Number(e.target.value))}
                                className="w-full accent-[#111111] cursor-pointer"
                            />
                            <div className="mt-1 flex justify-between text-[11px] text-[#64748B] tabular-nums">
                                <span>0% (Full bleed)</span>
                                <span>15%</span>
                                <span>30%</span>
                            </div>
                        </div>

                        {/* App Metadata */}
                        <div className="space-y-3 border-t border-slate-100 pt-5">
                            <p className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B]">
                                Web Manifest Metadata
                            </p>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label
                                        htmlFor="app-name"
                                        className="block text-xs font-medium text-[#475569] mb-1"
                                    >
                                        Application Name
                                    </label>
                                    <input
                                        id="app-name"
                                        type="text"
                                        maxLength={80}
                                        value={appName}
                                        onChange={(e) => setAppName(e.target.value)}
                                        placeholder="My App"
                                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-[#0F172A] outline-none focus:border-slate-400"
                                    />
                                </div>
                                <div>
                                    <label
                                        htmlFor="short-name"
                                        className="block text-xs font-medium text-[#475569] mb-1"
                                    >
                                        Short Name
                                    </label>
                                    <input
                                        id="short-name"
                                        type="text"
                                        maxLength={30}
                                        value={shortName}
                                        onChange={(e) => setShortName(e.target.value)}
                                        placeholder="App"
                                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-[#0F172A] outline-none focus:border-slate-400"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label
                                        htmlFor="theme-color"
                                        className="block text-xs font-medium text-[#475569] mb-1"
                                    >
                                        Theme Color
                                    </label>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="color"
                                            aria-label="Theme color picker"
                                            value={
                                                HEX_COLOR_RE.test(themeColor)
                                                    ? themeColor
                                                    : "#ffffff"
                                            }
                                            onChange={(e) => setThemeColor(e.target.value)}
                                            className="h-8 w-9 cursor-pointer rounded-md border border-slate-200 bg-white p-0.5"
                                        />
                                        <input
                                            id="theme-color"
                                            type="text"
                                            value={themeColor}
                                            onChange={(e) => setThemeColor(e.target.value)}
                                            className={cn(
                                                "w-full rounded-lg border bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-[#0F172A] outline-none",
                                                isThemeColorValid
                                                    ? "border-slate-200 focus:border-slate-400"
                                                    : "border-red-300 focus:border-red-500"
                                            )}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label
                                        htmlFor="manifest-bg-color"
                                        className="block text-xs font-medium text-[#475569] mb-1"
                                    >
                                        Background Color
                                    </label>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="color"
                                            aria-label="Manifest background color picker"
                                            value={
                                                HEX_COLOR_RE.test(backgroundColor)
                                                    ? backgroundColor
                                                    : "#ffffff"
                                            }
                                            onChange={(e) =>
                                                setBackgroundColor(e.target.value)
                                            }
                                            className="h-8 w-9 cursor-pointer rounded-md border border-slate-200 bg-white p-0.5"
                                        />
                                        <input
                                            id="manifest-bg-color"
                                            type="text"
                                            value={backgroundColor}
                                            onChange={(e) =>
                                                setBackgroundColor(e.target.value)
                                            }
                                            className={cn(
                                                "w-full rounded-lg border bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-[#0F172A] outline-none",
                                                isManifestBgValid
                                                    ? "border-slate-200 focus:border-slate-400"
                                                    : "border-red-300 focus:border-red-500"
                                            )}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Output Options */}
                        <div className="space-y-3 border-t border-slate-100 pt-5">
                            <p className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B]">
                                Output Options
                            </p>

                            <div>
                                <label
                                    htmlFor="zip-filename"
                                    className="block text-xs font-medium text-[#475569] mb-1"
                                >
                                    ZIP Filename
                                </label>
                                <div className="flex items-center">
                                    <input
                                        id="zip-filename"
                                        type="text"
                                        maxLength={64}
                                        value={outputFilename}
                                        onChange={(e) => setOutputFilename(e.target.value)}
                                        placeholder="favicon-pack"
                                        className="w-full rounded-l-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-[#0F172A] outline-none focus:border-slate-400"
                                    />
                                    <span className="rounded-r-lg border border-l-0 border-slate-200 bg-slate-100 px-3 py-2 font-mono text-xs text-[#64748B]">
                                        .zip
                                    </span>
                                </div>
                            </div>

                            <div className="flex flex-col gap-2 pt-1">
                                <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium text-[#0F172A]">
                                    <input
                                        type="checkbox"
                                        checked={includeManifest}
                                        onChange={(e) =>
                                            setIncludeManifest(e.target.checked)
                                        }
                                        className="h-4 w-4 rounded border-slate-300 accent-[#111111]"
                                    />
                                    <span>
                                        Include{" "}
                                        <code className="font-mono text-[11px] text-[#475569]">
                                            site.webmanifest
                                        </code>
                                    </span>
                                </label>
                                <label className="flex items-center gap-2.5 cursor-pointer text-xs font-medium text-[#0F172A]">
                                    <input
                                        type="checkbox"
                                        checked={includeReadme}
                                        onChange={(e) => setIncludeReadme(e.target.checked)}
                                        className="h-4 w-4 rounded border-slate-300 accent-[#111111]"
                                    />
                                    <span>
                                        Include{" "}
                                        <code className="font-mono text-[11px] text-[#475569]">
                                            README.txt
                                        </code>{" "}
                                        installation guide
                                    </span>
                                </label>
                            </div>
                        </div>
                    </section>
                </div>

                {/* RIGHT COLUMN: Live Preview + Generate Action */}
                <div className="lg:col-span-7 space-y-6">
                    <section className="rounded-[20px] border border-transparent bg-white p-5 sm:p-6 shadow-[var(--shadow-surface)]">
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                            <div>
                                <h2 className="text-sm font-bold tracking-tight text-[#0F172A]">
                                    Live Icon Preview
                                </h2>
                                <p className="text-xs text-[#64748B] mt-0.5">
                                    Reflects background and {padding}% padding across target sizes.
                                </p>
                            </div>
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-[11px] font-medium text-[#475569]">
                                {resolvedBackground === "transparent"
                                    ? "transparent"
                                    : resolvedBackground}
                            </span>
                        </div>

                        {/* Browser Tab Mockup */}
                        <div className="mb-5 rounded-xl border border-slate-200/80 bg-slate-100/80 p-2.5">
                            <div className="flex items-center gap-2">
                                <div className="flex items-center gap-1.5 px-1.5">
                                    <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                                    <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                                    <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
                                </div>
                                <div className="flex items-center gap-2 rounded-lg bg-white px-3 py-1.5 shadow-2xs border border-slate-200/70 max-w-[220px]">
                                    <div
                                        className="h-4 w-4 shrink-0 overflow-hidden rounded-[3px] flex items-center justify-center"
                                        style={{
                                            ...(resolvedBackground === "transparent"
                                                ? CHECKERBOARD_STYLE
                                                : { backgroundColor: resolvedBackground }),
                                            padding: `${padding}%`,
                                        }}
                                    >
                                        {previewUrl ? (
                                            <img
                                                src={previewUrl}
                                                alt=""
                                                className="h-full w-full object-contain"
                                            />
                                        ) : (
                                            <div className="h-2.5 w-2.5 rounded-xs bg-slate-300" />
                                        )}
                                    </div>
                                    <span className="truncate text-xs font-medium text-[#0F172A]">
                                        {appName.trim() || "My App"}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* 6 Preview Tiles */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                            {PREVIEW_TILES.map((tile) => (
                                <div
                                    key={tile.size}
                                    className="flex flex-col items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/50 p-4"
                                >
                                    <div className="flex h-24 w-full items-center justify-center">
                                        <div
                                            className="overflow-hidden rounded-lg border border-slate-200/90 shadow-2xs flex items-center justify-center transition-[padding,background-color] duration-150"
                                            style={{
                                                width: tile.displayPx,
                                                height: tile.displayPx,
                                                padding: `${padding}%`,
                                                ...(resolvedBackground === "transparent"
                                                    ? CHECKERBOARD_STYLE
                                                    : { backgroundColor: resolvedBackground }),
                                            }}
                                        >
                                            {previewUrl ? (
                                                <img
                                                    src={previewUrl}
                                                    alt={`${tile.label} preview`}
                                                    className="h-full w-full object-contain"
                                                />
                                            ) : (
                                                <div className="h-1/2 w-1/2 rounded-sm bg-slate-300/80" />
                                            )}
                                        </div>
                                    </div>

                                    <div className="mt-3 text-center">
                                        <p className="font-mono text-xs font-semibold text-[#0F172A] tabular-nums">
                                            {tile.label}
                                        </p>
                                        <p className="text-[11px] text-[#64748B]">
                                            {tile.role}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {apiError && (
                            <div className="mt-5 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                                <span>{apiError}</span>
                            </div>
                        )}

                        {/* Generate CTA */}
                        <div className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-slate-100 pt-5">
                            <p className="text-xs text-[#64748B]">
                                Generates 10 PNGs, multi-res ICO
                                {includeManifest ? ", manifest" : ""}
                                {includeReadme ? ", & README" : ""} in memory.
                            </p>
                            <button
                                type="button"
                                onClick={handleGenerate}
                                disabled={!canGenerate}
                                className={cn(
                                    "inline-flex h-11 items-center justify-center gap-2 rounded-full px-7 text-sm font-semibold transition-[transform,background-color] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500 shrink-0",
                                    "bg-[#A3E635] text-[#0F172A] hover:bg-[#BEF264] active:scale-[0.97]",
                                    "disabled:bg-slate-100 disabled:text-slate-400 disabled:cursor-not-allowed"
                                )}
                            >
                                <Sparkles className="h-4 w-4" />
                                <span>Generate Icon Pack</span>
                            </button>
                        </div>
                    </section>
                </div>
            </div>

            {/* RESULTS SECTION */}
            {result && (
                <motion.section
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
                    className="mt-8 rounded-[20px] border border-transparent bg-white p-5 sm:p-7 shadow-[var(--shadow-surface)]"
                >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                        <div className="flex items-start gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lime-100 text-lime-800 border border-lime-200/80">
                                <PackageCheck className="h-5 w-5" />
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <h2 className="text-base font-bold text-[#0F172A]">
                                        Icon Pack Ready
                                    </h2>
                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                        <CheckCircle2 className="h-3 w-3" />
                                        {result.assetCount} files
                                    </span>
                                </div>
                                <p className="mt-0.5 font-mono text-xs text-[#64748B]">
                                    {result.zipFilename}
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() =>
                                triggerDownload(result.zipUrl, result.zipFilename)
                            }
                            className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-[#111111] px-5 text-xs font-semibold text-white hover:bg-neutral-800 active:scale-[0.97] transition-[transform,background-color] duration-150"
                        >
                            <Download className="h-3.5 w-3.5" />
                            Download ZIP
                        </button>
                    </div>

                    <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                        {/* Generated File Manifest */}
                        <div className="lg:col-span-5">
                            <h3 className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] mb-3">
                                Generated File Manifest
                            </h3>
                            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 bg-slate-50/50">
                                {result.assets.map((item) => (
                                    <div
                                        key={item.filename}
                                        className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs"
                                    >
                                        <span className="font-mono font-medium text-[#0F172A] truncate">
                                            {item.filename}
                                        </span>
                                        <span className="shrink-0 text-[#64748B] tabular-nums">
                                            {item.detail}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* HTML Integration Snippet */}
                        <div className="lg:col-span-7 flex flex-col">
                            <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-1.5">
                                    <FileCode2 className="h-3.5 w-3.5 text-[#64748B]" />
                                    <h3 className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B]">
                                        HTML Integration Snippet
                                    </h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleCopySnippet}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-slate-50 active:scale-[0.97] transition-[transform,background-color] duration-150"
                                >
                                    {copied ? (
                                        <>
                                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                                            <span>Copied</span>
                                        </>
                                    ) : (
                                        <>
                                            <Copy className="h-3.5 w-3.5 text-[#64748B]" />
                                            <span>Copy snippet</span>
                                        </>
                                    )}
                                </button>
                            </div>

                            <pre className="flex-1 overflow-x-auto rounded-xl border border-slate-800 bg-[#0F172A] p-4 font-mono text-xs leading-relaxed text-slate-100">
                                <code>{result.htmlSnippet}</code>
                            </pre>
                        </div>
                    </div>
                </motion.section>
            )}
        </div>
    );
}
