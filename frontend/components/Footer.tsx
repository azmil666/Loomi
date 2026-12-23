import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

export default function Footer() {
    return (
        <footer className="border-t border-slate-900/[0.08] bg-white/70">
            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#64748B]">
                <p>© {new Date().getFullYear()} Loomi. All rights reserved.</p>
                <div className="flex items-center gap-5">
                    <Link
                        href="/tools"
                        className="hover:text-[#0F172A] transition-colors"
                    >
                        Toolbox
                    </Link>
                    <a
                        href="https://github.com/azmil666/Loomi"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 hover:text-[#0F172A] transition-colors"
                    >
                        GitHub
                        <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                </div>
            </div>
        </footer>
    );
}
