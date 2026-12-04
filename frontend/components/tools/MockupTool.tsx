"use client";

import ArrowNarrowLeftIcon from "@/components/ui/arrow-narrow-left-icon";
import { useRouter } from "next/navigation";

export default function MockupTool() {
    const router = useRouter();

    return (
        <main className="min-h-screen bg-neutral-950 text-neutral-50 py-35 px-6">
            <div className="mx-auto w-full max-w-6xl">
                <header className="mb-12 flex items-start gap-4">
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
                            Mockup Framer
                        </h1>
                        <p className="mt-2 text-neutral-400">
                            Frame screenshots in browser, macOS, or iPhone mockups with custom gradients, shadows, and Retina-sharp export.
                        </p>
                    </div>
                </header>

                <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-6 shadow-2xl">
                    <p className="text-sm text-neutral-400">
                        Mockup Framer workspace initializing...
                    </p>
                </div>
            </div>
        </main>
    );
}
