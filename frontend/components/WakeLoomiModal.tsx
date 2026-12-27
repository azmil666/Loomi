"use client";

import { useEffect, useId, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, X } from "lucide-react";
import { cn } from "../lib/utils";
import type { BackendStatus } from "../lib/backend-health";

export interface WakeLoomiModalProps {
    open: boolean;
    status: BackendStatus;
    onWakeUp: () => void;
    onDismiss: () => void;
}

const FOCUSABLE_SELECTOR =
    'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function WakeLoomiModal({
    open,
    status,
    onWakeUp,
    onDismiss,
}: WakeLoomiModalProps) {
    const titleId = useId();
    const descriptionId = useId();
    const dialogRef = useRef<HTMLDivElement | null>(null);
    const primaryButtonRef = useRef<HTMLButtonElement | null>(null);
    const closeButtonRef = useRef<HTMLButtonElement | null>(null);
    const previousFocusRef = useRef<HTMLElement | null>(null);

    const isWaking = status === "waking";
    const isTimedOut = status === "timed_out";

    const heading = isTimedOut
        ? "Loomi is taking a little longer..."
        : "Loomi is taking a little nap!";

    const description = isTimedOut
        ? "The image engine hasn't woken up yet. You can give it another try in a moment."
        : "Loomi's image engine runs on Render, which occasionally lets the backend rest when nobody is using it. Give it a little moment and we'll wake everything up for you.";

    const buttonLabel = isWaking
        ? "Waking Loomi up..."
        : isTimedOut
          ? "Try again"
          : "Wake Loomi up";

    useEffect(() => {
        if (!open) return;

        previousFocusRef.current =
            document.activeElement instanceof HTMLElement
                ? document.activeElement
                : null;

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const focusTarget =
            primaryButtonRef.current && !primaryButtonRef.current.disabled
                ? primaryButtonRef.current
                : closeButtonRef.current ?? dialogRef.current;

        const focusTimer = window.setTimeout(() => {
            focusTarget?.focus();
        }, 0);

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") {
                event.preventDefault();
                onDismiss();
                return;
            }

            if (event.key !== "Tab" || !dialogRef.current) return;

            const focusable = Array.from(
                dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
            );
            if (!focusable.length) {
                event.preventDefault();
                dialogRef.current.focus();
                return;
            }

            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            const active = document.activeElement;

            if (event.shiftKey) {
                if (active === first || !dialogRef.current.contains(active)) {
                    event.preventDefault();
                    last.focus();
                }
            } else if (active === last || !dialogRef.current.contains(active)) {
                event.preventDefault();
                first.focus();
            }
        };

        document.addEventListener("keydown", handleKeyDown);

        return () => {
            window.clearTimeout(focusTimer);
            document.removeEventListener("keydown", handleKeyDown);
            document.body.style.overflow = previousOverflow;

            if (
                previousFocusRef.current &&
                document.contains(previousFocusRef.current)
            ) {
                previousFocusRef.current.focus();
            }
        };
    }, [open, onDismiss]);

    return (
        <AnimatePresence>
            {open && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                    onClick={onDismiss}
                    className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-sm"
                >
                    <motion.div
                        ref={dialogRef}
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby={titleId}
                        aria-describedby={descriptionId}
                        aria-busy={isWaking}
                        tabIndex={-1}
                        initial={{ opacity: 0, scale: 0.96, y: 8 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.97, y: 6 }}
                        transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                        onClick={(event) => event.stopPropagation()}
                        className="relative w-full max-w-[420px] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-[24px] border border-slate-900/[0.08] bg-white p-6 sm:p-8 text-center shadow-[var(--shadow-elevated)] outline-none"
                    >
                        <button
                            ref={closeButtonRef}
                            type="button"
                            onClick={onDismiss}
                            aria-label="Dismiss wake-up dialog"
                            className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full text-[#64748B] transition-colors duration-150 hover:bg-slate-100 hover:text-[#0F172A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500"
                        >
                            <X className="h-4 w-4" aria-hidden="true" />
                        </button>

                        <div className="flex flex-col items-center">
                            <div className="mb-4 flex items-center justify-center">
                                <img
                                    src="/mascot.webp"
                                    alt="Loomi mascot"
                                    width={2456}
                                    height={2562}
                                    className="h-auto w-[128px] max-h-[136px] sm:w-[156px] sm:max-h-[168px] object-contain select-none"
                                />
                            </div>

                            <h2
                                id={titleId}
                                className="text-xl sm:text-[22px] font-bold tracking-[-0.02em] text-[#0F172A]"
                            >
                                {heading}
                            </h2>

                            <p
                                id={descriptionId}
                                className="mt-2.5 text-sm leading-relaxed text-[#475569]"
                            >
                                {description}
                            </p>

                            <div className="mt-6 flex w-full flex-col items-center gap-2.5">
                                <button
                                    ref={primaryButtonRef}
                                    type="button"
                                    onClick={onWakeUp}
                                    disabled={isWaking}
                                    className={cn(
                                        "inline-flex h-11 w-full sm:w-auto sm:min-w-[200px] items-center justify-center gap-2 rounded-full px-7 text-sm font-semibold transition-[transform,background-color,opacity] duration-150 ease-[var(--ease-out)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lime-500 focus-visible:ring-offset-2",
                                        "bg-[#A3E635] text-[#0F172A] hover:bg-[#BEF264] active:scale-[0.97]",
                                        "disabled:cursor-not-allowed disabled:bg-[#BEF264]/80 disabled:text-[#0F172A]/80 disabled:active:scale-100"
                                    )}
                                >
                                    {isWaking && (
                                        <Loader2
                                            className="h-4 w-4 animate-spin motion-reduce:animate-none"
                                            aria-hidden="true"
                                        />
                                    )}
                                    <span>{buttonLabel}</span>
                                </button>

                                {!isTimedOut && (
                                    <p className="text-xs text-[#64748B]">
                                        This usually takes a little while.
                                    </p>
                                )}
                            </div>

                            <div className="sr-only" aria-live="polite" role="status">
                                {isWaking
                                    ? "Waking Loomi up. Checking backend availability."
                                    : isTimedOut
                                      ? "Loomi is taking a little longer. The image engine has not woken up yet. You can try again."
                                      : ""}
                            </div>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
