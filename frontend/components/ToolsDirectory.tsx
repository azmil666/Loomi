"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
    AppWindow,
    ArrowRight,
    Crop,
    Frame,
    Grid3x3,
    Image as ImageIcon,
    ImageOff,
    Layers,
    Maximize2,
    Minimize2,
    Palette,
    QrCode,
    Search,
    ShieldOff,
    SlidersHorizontal,
    Stamp,
    Type,
    Wand2,
} from "lucide-react";
import { cn } from "@/lib/utils";

type ToolCategory =
    | "All"
    | "Optimize"
    | "Edit"
    | "Convert"
    | "Utilities"
    | "Developer Utilities";

interface ToolItem {
    label: string;
    description: string;
    href: string;
    category: Exclude<ToolCategory, "All">;
    iconName:
        | "converter"
        | "compressor"
        | "bg"
        | "crop"
        | "resizer"
        | "metadata"
        | "bulk"
        | "blur"
        | "filters"
        | "ascii"
        | "qr"
        | "palette"
        | "mockup"
        | "splitter"
        | "watermark"
        | "favicon";
    tint: string;
}

const CATEGORIES: ToolCategory[] = [
    "All",
    "Optimize",
    "Edit",
    "Convert",
    "Utilities",
    "Developer Utilities",
];

const TOOLS: ToolItem[] = [
    {
        label: "Image Converter",
        description: "Convert between PNG, JPEG, WebP, AVIF, GIF, and TIFF.",
        href: "/tools/converter",
        category: "Convert",
        iconName: "converter",
        tint: "bg-sky-50 text-sky-700 border-sky-200/70",
    },
    {
        label: "Image Compressor",
        description: "Reduce image file size with adjustable quality savings.",
        href: "/tools/compressor",
        category: "Optimize",
        iconName: "compressor",
        tint: "bg-lime-50 text-lime-700 border-lime-200/80",
    },
    {
        label: "Background Removal",
        description: "AI-powered subject extraction with transparent PNG output.",
        href: "/tools/background-removal",
        category: "Edit",
        iconName: "bg",
        tint: "bg-emerald-50 text-emerald-700 border-emerald-200/70",
    },
    {
        label: "Image Crop",
        description: "Precisely crop images to any custom aspect or region.",
        href: "/tools/crop",
        category: "Edit",
        iconName: "crop",
        tint: "bg-amber-50 text-amber-700 border-amber-200/70",
    },
    {
        label: "Image Resizer",
        description: "Scale images to exact pixel dimensions without distortion.",
        href: "/tools/resizer",
        category: "Edit",
        iconName: "resizer",
        tint: "bg-indigo-50 text-indigo-700 border-indigo-200/70",
    },
    {
        label: "Metadata Stripper",
        description: "Remove EXIF, GPS, and camera metadata for privacy.",
        href: "/tools/strip-metadata",
        category: "Optimize",
        iconName: "metadata",
        tint: "bg-slate-100 text-slate-700 border-slate-200/80",
    },
    {
        label: "Bulk Processor",
        description: "Compress, resize, convert, or strip up to 20 images as ZIP.",
        href: "/tools/bulk",
        category: "Optimize",
        iconName: "bulk",
        tint: "bg-teal-50 text-teal-700 border-teal-200/70",
    },
    {
        label: "Blur Brush",
        description: "Selectively blur sensitive areas using an interactive brush.",
        href: "/tools/blur",
        category: "Edit",
        iconName: "blur",
        tint: "bg-rose-50 text-rose-700 border-rose-200/70",
    },
    {
        label: "Filter Tool",
        description: "Apply tonal and color filters with instant live preview.",
        href: "/tools/filters",
        category: "Edit",
        iconName: "filters",
        tint: "bg-violet-50 text-violet-700 border-violet-200/70",
    },
    {
        label: "Image → ASCII",
        description: "Transform images into calibrated monochrome or color ASCII art.",
        href: "/tools/ascii",
        category: "Convert",
        iconName: "ascii",
        tint: "bg-zinc-100 text-zinc-700 border-zinc-200/80",
    },
    {
        label: "Image → QR",
        description: "Host an image and generate a scannable, shareable QR code.",
        href: "/tools/image-to-qr",
        category: "Utilities",
        iconName: "qr",
        tint: "bg-cyan-50 text-cyan-700 border-cyan-200/70",
    },
    {
        label: "Palette Generator",
        description: "Extract dominant hex color swatches from any uploaded image.",
        href: "/tools/palette",
        category: "Utilities",
        iconName: "palette",
        tint: "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200/70",
    },
    {
        label: "Mockup Framer",
        description: "Frame screenshots in browser, macOS, or iPhone mockups.",
        href: "/tools/mockup",
        category: "Utilities",
        iconName: "mockup",
        tint: "bg-blue-50 text-blue-700 border-blue-200/70",
    },
    {
        label: "Image Splitter",
        description: "Slice images into pixel-exact grids for carousels and feeds.",
        href: "/tools/splitter",
        category: "Edit",
        iconName: "splitter",
        tint: "bg-lime-50 text-lime-700 border-lime-200/80",
    },
    {
        label: "Watermark Studio",
        description: "Add text or logo stamps with opacity, rotation, and tiling.",
        href: "/tools/watermark",
        category: "Edit",
        iconName: "watermark",
        tint: "bg-orange-50 text-orange-700 border-orange-200/70",
    },
    {
        label: "Favicon & App Icon Generator",
        description: "Generate a complete favicon and app icon pack from a single logo.",
        href: "/tools/favicon-generator",
        category: "Developer Utilities",
        iconName: "favicon",
        tint: "bg-lime-50 text-lime-700 border-lime-200/80",
    },
];

function renderToolIcon(name: ToolItem["iconName"]) {
    const cls = "w-5 h-5";
    switch (name) {
        case "converter":
            return <ImageIcon className={cls} />;
        case "compressor":
            return <Minimize2 className={cls} />;
        case "bg":
            return <Wand2 className={cls} />;
        case "crop":
            return <Crop className={cls} />;
        case "resizer":
            return <Maximize2 className={cls} />;
        case "metadata":
            return <ShieldOff className={cls} />;
        case "bulk":
            return <Layers className={cls} />;
        case "blur":
            return <ImageOff className={cls} />;
        case "filters":
            return <SlidersHorizontal className={cls} />;
        case "ascii":
            return <Type className={cls} />;
        case "qr":
            return <QrCode className={cls} />;
        case "palette":
            return <Palette className={cls} />;
        case "mockup":
            return <Frame className={cls} />;
        case "splitter":
            return <Grid3x3 className={cls} />;
        case "watermark":
            return <Stamp className={cls} />;
        case "favicon":
            return <AppWindow className={cls} />;
    }
}

export default function ToolsDirectory() {
    const [query, setQuery] = useState("");
    const [activeCategory, setActiveCategory] = useState<ToolCategory>("All");

    const filteredTools = useMemo(() => {
        const q = query.trim().toLowerCase();
        return TOOLS.filter((tool) => {
            const matchesCategory =
                activeCategory === "All" || tool.category === activeCategory;
            const matchesQuery =
                q.length === 0 ||
                tool.label.toLowerCase().includes(q) ||
                tool.description.toLowerCase().includes(q) ||
                tool.category.toLowerCase().includes(q);
            return matchesCategory && matchesQuery;
        });
    }, [query, activeCategory]);

    return (
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
                <div>
                    <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.03em] text-[#0F172A]">
                        Image Toolbox
                    </h1>
                    <p className="mt-2 text-base text-[#475569] max-w-xl">
                        16 fast image transformation, compression, and developer utilities.
                    </p>
                </div>

                {/* Search (inset input) */}
                <div className="relative w-full md:w-72">
                    <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
                    <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Search tools..."
                        aria-label="Search tools"
                        className="w-full rounded-xl border border-slate-200/90 bg-white pl-10 pr-4 py-2.5 text-sm text-[#0F172A] placeholder:text-[#64748B] shadow-2xs focus:border-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-lime-400/70 transition-[border-color,box-shadow] duration-150"
                    />
                </div>
            </div>

            {/* Category Pills */}
            <div className="flex flex-wrap items-center gap-2 mb-8">
                {CATEGORIES.map((category) => {
                    const active = activeCategory === category;
                    return (
                        <button
                            key={category}
                            type="button"
                            onClick={() => setActiveCategory(category)}
                            className={cn(
                                "rounded-full px-4 py-1.5 text-xs font-semibold border active:scale-[0.97] transition-[transform,background-color,color,border-color] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500",
                                active
                                    ? "bg-[#111111] text-white border-[#111111] shadow-xs"
                                    : "bg-white text-[#475569] border-slate-200/80 hover:text-[#0F172A] hover:border-slate-300"
                            )}
                        >
                            {category}
                        </button>
                    );
                })}
            </div>

            {/* Grid */}
            {filteredTools.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredTools.map((tool) => (
                        <Link
                            key={tool.href}
                            href={tool.href}
                            className="group flex flex-col justify-between rounded-2xl border border-transparent bg-white p-5 shadow-[var(--shadow-surface)] hover:shadow-[var(--shadow-surface-hover)] hover:-translate-y-0.5 active:scale-[0.99] transition-[transform,box-shadow] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500"
                        >
                            <div>
                                <div className="flex items-start justify-between gap-3">
                                    <div
                                        className={cn(
                                            "flex h-11 w-11 items-center justify-center rounded-xl border",
                                            tool.tint
                                        )}
                                    >
                                        {renderToolIcon(tool.iconName)}
                                    </div>
                                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-[#475569]">
                                        {tool.category}
                                    </span>
                                </div>

                                <h2 className="mt-4 text-base font-semibold tracking-tight text-[#0F172A]">
                                    {tool.label}
                                </h2>
                                <p className="mt-1.5 text-sm text-[#475569] leading-relaxed">
                                    {tool.description}
                                </p>
                            </div>

                            <div className="mt-5 flex items-center gap-1.5 text-xs font-semibold text-[#0F172A] opacity-75 group-hover:opacity-100 transition-opacity duration-150">
                                <span>Open tool</span>
                                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform duration-150 ease-[var(--ease-out)]" />
                            </div>
                        </Link>
                    ))}
                </div>
            ) : (
                <div className="rounded-2xl border border-transparent bg-white p-12 text-center shadow-[var(--shadow-surface)]">
                    <p className="text-sm font-semibold text-[#0F172A]">
                        No tools match &ldquo;{query}&rdquo;
                    </p>
                    <p className="text-xs text-[#64748B] mt-1">
                        Try clearing your search or switching category.
                    </p>
                    <button
                        type="button"
                        onClick={() => {
                            setQuery("");
                            setActiveCategory("All");
                        }}
                        className="mt-4 rounded-full bg-[#111111] px-4 py-2 text-xs font-semibold text-white hover:bg-neutral-800 active:scale-[0.97] transition-[transform,background-color] duration-150"
                    >
                        Reset filters
                    </button>
                </div>
            )}
        </div>
    );
}
