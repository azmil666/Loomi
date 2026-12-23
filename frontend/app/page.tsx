"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
    ArrowRight,
    ArrowUpRight,
    Crop,
    Grid3x3,
    Image as ImageIcon,
    Layers,
    Minimize2,
    Search,
    Sparkles,
    Stamp,
    Wand2,
} from "lucide-react";
import WakeBackend from "@/components/WakeBackend";

const GITHUB_DOCS_URL = "https://github.com/azmil666/Loomi";

const PREVIEW_TOOLS = [
    {
        name: "Image Compressor",
        category: "Optimize",
        description: "Shrink PNG, JPEG, WebP, and AVIF file sizes with live savings.",
        href: "/tools/compressor",
        icon: Minimize2,
        tint: "bg-lime-100/90 text-lime-800",
    },
    {
        name: "Background Removal",
        category: "Edit",
        description: "Extract subjects cleanly with ML-powered transparent PNG output.",
        href: "/tools/background-removal",
        icon: Wand2,
        tint: "bg-sky-100/90 text-sky-800",
    },
    {
        name: "Image Splitter",
        category: "Edit",
        description: "Slice photos into pixel-exact grids for carousels and feeds.",
        href: "/tools/splitter",
        icon: Grid3x3,
        tint: "bg-emerald-100/90 text-emerald-800",
    },
    {
        name: "Watermark Studio",
        category: "Edit",
        description: "Stamp text or logos with rotation, opacity, and tiled layouts.",
        href: "/tools/watermark",
        icon: Stamp,
        tint: "bg-amber-100/90 text-amber-800",
    },
];

export default function Home() {
    return (
        <div className="relative overflow-hidden bg-gradient-to-b from-sky-100/80 via-[#F8FAFC] to-lime-50/40">
            <WakeBackend />

            {/* Subtle Organic Horizon Backdrop */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[340px] sm:h-[420px] overflow-hidden"
            >
                <svg
                    viewBox="0 0 1440 420"
                    fill="none"
                    preserveAspectRatio="none"
                    className="h-full w-full"
                >
                    <path
                        d="M0 240 C320 140 620 310 980 210 C1210 145 1350 185 1440 215 L1440 420 L0 420 Z"
                        fill="url(#hillBack)"
                        opacity="0.45"
                    />
                    <path
                        d="M0 285 C280 205 560 350 920 265 C1180 205 1330 240 1440 265 L1440 420 L0 420 Z"
                        fill="url(#hillMid)"
                        opacity="0.7"
                    />
                    <path
                        d="M0 335 C360 270 720 390 1120 305 C1290 270 1380 295 1440 310 L1440 420 L0 420 Z"
                        fill="url(#hillFront)"
                    />
                    <defs>
                        <linearGradient
                            id="hillBack"
                            x1="720"
                            y1="140"
                            x2="720"
                            y2="420"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop stopColor="#94A3B8" stopOpacity="0.35" />
                            <stop offset="1" stopColor="#ECFCCB" stopOpacity="0.2" />
                        </linearGradient>
                        <linearGradient
                            id="hillMid"
                            x1="720"
                            y1="205"
                            x2="720"
                            y2="420"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop stopColor="#84CC16" stopOpacity="0.32" />
                            <stop offset="1" stopColor="#65A30D" stopOpacity="0.55" />
                        </linearGradient>
                        <linearGradient
                            id="hillFront"
                            x1="720"
                            y1="270"
                            x2="720"
                            y2="420"
                            gradientUnits="userSpaceOnUse"
                        >
                            <stop stopColor="#A3E635" stopOpacity="0.55" />
                            <stop offset="1" stopColor="#65A30D" stopOpacity="0.85" />
                        </linearGradient>
                    </defs>
                </svg>
            </div>

            {/* Hero Section */}
            <section className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 pt-16 sm:pt-24 pb-20 sm:pb-28">
                <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                    className="mx-auto max-w-3xl text-center"
                >
                    <h1 className="text-4xl sm:text-6xl font-extrabold tracking-[-0.03em] text-[#0F172A] leading-[1.06]">
                        The fastest toolkit to transform and optimize images
                    </h1>

                    <p className="mt-5 text-base sm:text-lg text-[#475569] max-w-2xl mx-auto leading-relaxed">
                        Convert formats, compress payloads, strip metadata, remove backgrounds,
                        and frame mockups in one calm, distraction-free workspace.
                    </p>

                    <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
                        <Link
                            href="/tools"
                            className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#A3E635] ps-7 pe-6 py-3 text-sm font-semibold text-[#0F172A] shadow-xs hover:bg-[#BEF264] active:scale-[0.97] transition-[transform,background-color] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500"
                        >
                            <span>Get Started</span>
                            <ArrowRight className="w-4 h-4" />
                        </Link>

                        <a
                            href={GITHUB_DOCS_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-full bg-[#111111] ps-7 pe-6 py-3 text-sm font-semibold text-white shadow-xs hover:bg-neutral-800 active:scale-[0.97] transition-[transform,background-color] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                        >
                            <span>Documentation</span>
                            <ArrowUpRight className="w-4 h-4 text-neutral-300" />
                        </a>
                    </div>
                </motion.div>

                {/* Elevated SaaS Workspace Preview Card */}
                <motion.div
                    initial={{ opacity: 0, y: 14, scale: 0.985 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{
                        duration: 0.34,
                        delay: 0.06,
                        ease: [0.23, 1, 0.32, 1],
                    }}
                    className="mt-14 sm:mt-16 mx-auto max-w-5xl rounded-[20px] border border-transparent bg-white/95 backdrop-blur-md shadow-[var(--shadow-elevated)] overflow-hidden"
                >
                    <div className="grid grid-cols-1 md:grid-cols-[216px_1fr]">
                        {/* Mock Sidebar */}
                        <aside className="hidden md:flex flex-col justify-between border-r border-slate-900/[0.06] bg-slate-50/70 p-4">
                            <div>
                                <div className="flex items-center gap-2 px-2 py-1.5 mb-5">
                                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#A3E635] text-xs font-bold text-[#0F172A]">
                                        L
                                    </span>
                                    <span className="text-sm font-semibold tracking-tight text-[#0F172A]">
                                        Loomi Studio
                                    </span>
                                </div>

                                <p className="px-2 text-[11px] font-semibold text-[#64748B] mb-2">
                                    Workspace
                                </p>
                                <div className="space-y-1 text-xs font-medium">
                                    <Link
                                        href="/tools"
                                        className="flex items-center gap-2.5 rounded-lg bg-white px-2.5 py-2 text-[#0F172A] shadow-[var(--shadow-surface)]"
                                    >
                                        <Sparkles className="w-3.5 h-3.5 text-[#65A30D]" />
                                        All Tools
                                    </Link>
                                    <Link
                                        href="/tools/converter"
                                        className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[#475569] hover:bg-white/80 hover:text-[#0F172A] transition-colors duration-150"
                                    >
                                        <ImageIcon className="w-3.5 h-3.5" />
                                        Converter
                                    </Link>
                                    <Link
                                        href="/tools/crop"
                                        className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[#475569] hover:bg-white/80 hover:text-[#0F172A] transition-colors duration-150"
                                    >
                                        <Crop className="w-3.5 h-3.5" />
                                        Cropper
                                    </Link>
                                    <Link
                                        href="/tools/bulk"
                                        className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[#475569] hover:bg-white/80 hover:text-[#0F172A] transition-colors duration-150"
                                    >
                                        <Layers className="w-3.5 h-3.5" />
                                        Bulk Processor
                                    </Link>
                                </div>
                            </div>

                            <div className="rounded-xl bg-white p-3 shadow-[var(--shadow-surface)]">
                                <p className="text-[11px] font-semibold text-[#0F172A] tabular-nums">
                                    15 Tools Ready
                                </p>
                                <p className="text-[11px] text-[#64748B] mt-0.5">
                                    Sharp + FastAPI + Canvas
                                </p>
                            </div>
                        </aside>

                        {/* Mock Main Workspace */}
                        <div className="p-5 sm:p-7">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-slate-900/[0.06]">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-lg font-bold tracking-[-0.02em] text-[#0F172A]">
                                            Toolbox
                                        </h2>
                                        <span className="rounded-full bg-[#111111] px-2.5 py-0.5 text-[11px] font-semibold text-white tabular-nums">
                                            15 tools
                                        </span>
                                        <span className="rounded-full bg-lime-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-[#0F172A]">
                                            In-Memory
                                        </span>
                                    </div>
                                    <p className="text-xs text-[#64748B] mt-1">
                                        Pick a utility to process images instantly.
                                    </p>
                                </div>

                                <Link
                                    href="/tools"
                                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-[#64748B] hover:border-slate-300 hover:text-[#0F172A] transition-[border-color,color] duration-150"
                                >
                                    <Search className="w-3.5 h-3.5" />
                                    Search 15 tools...
                                </Link>
                            </div>

                            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                {PREVIEW_TOOLS.map((tool) => {
                                    const Icon = tool.icon;
                                    return (
                                        <Link
                                            key={tool.href}
                                            href={tool.href}
                                            className="group rounded-xl border border-transparent bg-white p-4 shadow-[var(--shadow-surface)] hover:shadow-[var(--shadow-surface-hover)] active:scale-[0.99] transition-[transform,box-shadow] duration-150 ease-[var(--ease-out)]"
                                        >
                                            <div className="flex items-start justify-between gap-3">
                                                <div className="flex items-center gap-3">
                                                    <div
                                                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tool.tint}`}
                                                    >
                                                        <Icon className="w-4 h-4" />
                                                    </div>
                                                    <div>
                                                        <h3 className="text-sm font-semibold text-[#0F172A]">
                                                            {tool.name}
                                                        </h3>
                                                        <span className="text-[11px] font-medium text-[#64748B]">
                                                            {tool.category}
                                                        </span>
                                                    </div>
                                                </div>
                                                <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-[#0F172A] group-hover:translate-x-0.5 transition-[transform,color] duration-150" />
                                            </div>
                                            <p className="mt-2.5 text-xs text-[#475569] leading-relaxed">
                                                {tool.description}
                                            </p>
                                        </Link>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </motion.div>
            </section>
        </div>
    );
}
