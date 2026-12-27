import type { Metadata } from "next";
import localFont from "next/font/local";
import { JetBrains_Mono } from "next/font/google";
import { MotionConfig } from "framer-motion";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import WakeBackend from "@/components/WakeBackend";
import { Toaster } from "sonner";

const plusJakarta = localFont({
    src: "./fonts/PlusJakartaSans-Variable-Latin.woff2",
    variable: "--font-jakarta",
    weight: "200 800",
    display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
    subsets: ["latin"],
    variable: "--font-jetbrains-mono",
    weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
    title: "Loomi | High-Performance Image Tools",
    description:
        "Convert, compress, split, watermark, and optimize images instantly with Loomi.",
    icons: {
        icon: "/loomi-icon.webp",
    },
};

export default function RootLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <html
            lang="en"
            className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
        >
            <body
                className={`${plusJakarta.className} bg-[#F8FAFC] text-[#0F172A] antialiased min-h-screen flex flex-col selection:bg-lime-300/60 selection:text-slate-900`}
            >
                <MotionConfig reducedMotion="user">
                    <Navbar />

                    <Toaster
                        theme="light"
                        position="bottom-right"
                        richColors
                        toastOptions={{
                            style: {
                                background: "#FFFFFF",
                                border: "1px solid rgba(15, 23, 42, 0.08)",
                                color: "#0F172A",
                            },
                        }}
                    />

                    <main className="flex-1 w-full">{children}</main>

                    <WakeBackend />

                    <Footer />
                </MotionConfig>
            </body>
        </html>
    );
}
