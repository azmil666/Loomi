"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ArrowUpRight, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

const GITHUB_DOCS_URL = "https://github.com/azmil666/Loomi";

export default function Navbar() {
    const pathname = usePathname();
    const [mobileOpen, setMobileOpen] = useState(false);

    const isHome = pathname === "/";
    const isTools = pathname.startsWith("/tools");

    return (
        <header className="sticky top-0 z-40 w-full border-b border-slate-900/[0.08] bg-white/85 backdrop-blur-md">
            <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
                {/* Left: Logo / Wordmark */}
                <Link
                    href="/"
                    className="flex items-center gap-2.5 text-[#0F172A] hover:opacity-85 transition-opacity duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-400 rounded-lg"
                >
                    <img
                        src="/loomi-icon.webp"
                        alt="Loomi"
                        className="h-7 w-7 rounded-lg object-contain bg-[#111111] p-1"
                    />
                    <span className="text-[15px] font-bold tracking-[-0.02em]">
                        Loomi
                    </span>
                </Link>

                {/* Center: Minimal Navigation Links */}
                <nav
                    aria-label="Primary"
                    className="hidden md:flex items-center gap-1"
                >
                    <Link
                        href="/"
                        className={cn(
                            "px-3.5 py-1.5 rounded-full text-sm font-medium transition-[color,background-color] duration-150",
                            isHome
                                ? "bg-slate-100 text-[#0F172A]"
                                : "text-[#475569] hover:text-[#0F172A] hover:bg-slate-100/70"
                        )}
                    >
                        Home
                    </Link>
                    <Link
                        href="/tools"
                        className={cn(
                            "px-3.5 py-1.5 rounded-full text-sm font-medium transition-[color,background-color] duration-150",
                            isTools
                                ? "bg-slate-100 text-[#0F172A]"
                                : "text-[#475569] hover:text-[#0F172A] hover:bg-slate-100/70"
                        )}
                    >
                        Tools
                    </Link>
                    <a
                        href={GITHUB_DOCS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 ps-3.5 pe-3 py-1.5 rounded-full text-sm font-medium text-[#475569] hover:text-[#0F172A] hover:bg-slate-100/70 transition-[color,background-color] duration-150"
                    >
                        Docs
                        <ArrowUpRight className="w-3.5 h-3.5 text-[#64748B]" />
                    </a>
                </nav>

                {/* Right: Primary CTA (optical padding: ps-4 pe-3.5) */}
                <div className="hidden md:flex items-center">
                    <Link
                        href="/tools"
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#A3E635] ps-4 pe-3.5 py-2 text-sm font-semibold text-[#0F172A] shadow-xs hover:bg-[#BEF264] active:scale-[0.97] transition-[transform,background-color] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500"
                    >
                        <span>Get Started</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                </div>

                {/* Mobile Menu Button */}
                <button
                    type="button"
                    aria-label={mobileOpen ? "Close menu" : "Open menu"}
                    aria-expanded={mobileOpen}
                    onClick={() => setMobileOpen((prev) => !prev)}
                    className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#475569] hover:bg-slate-100 hover:text-[#0F172A] active:scale-[0.97] transition-[transform,background-color,color] duration-150"
                >
                    {mobileOpen ? (
                        <X className="w-5 h-5" />
                    ) : (
                        <Menu className="w-5 h-5" />
                    )}
                </button>
            </div>

            {/* Mobile Drawer */}
            {mobileOpen && (
                <div className="md:hidden border-t border-slate-900/[0.08] bg-white px-4 py-4 space-y-1.5">
                    <Link
                        href="/"
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                            "block rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150",
                            isHome
                                ? "bg-slate-100 text-[#0F172A]"
                                : "text-[#475569] hover:bg-slate-50"
                        )}
                    >
                        Home
                    </Link>
                    <Link
                        href="/tools"
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                            "block rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150",
                            isTools
                                ? "bg-slate-100 text-[#0F172A]"
                                : "text-[#475569] hover:bg-slate-50"
                        )}
                    >
                        Tools
                    </Link>
                    <a
                        href={GITHUB_DOCS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setMobileOpen(false)}
                        className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-[#475569] hover:bg-slate-50 transition-colors duration-150"
                    >
                        <span>Docs</span>
                        <ArrowUpRight className="w-4 h-4 text-[#64748B]" />
                    </a>
                    <div className="pt-2">
                        <Link
                            href="/tools"
                            onClick={() => setMobileOpen(false)}
                            className="flex w-full items-center justify-center gap-1.5 rounded-full bg-[#A3E635] px-4 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-[#BEF264] active:scale-[0.98] transition-[transform,background-color] duration-150"
                        >
                            <span>Get Started</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                    </div>
                </div>
            )}
        </header>
    );
}
