"use client";

import { GRADIENT_PRESETS } from "./backgrounds";
import { STYLE_PRESETS } from "./presets";
import {
    AlignMode,
    BackgroundConfig,
    CanvasPreset,
    FitMode,
    FrameTheme,
    FrameType,
    MockupOptions,
} from "./types";

interface ControlsPanelProps {
    options: MockupOptions;
    onChange: (next: MockupOptions) => void;
    onReset: () => void;
}

const FRAME_OPTIONS: { value: FrameType; label: string }[] = [
    { value: "browser", label: "Browser" },
    { value: "macos", label: "macOS" },
    { value: "iphone", label: "iPhone" },
    { value: "none", label: "None" },
];

const CANVAS_PRESETS: { value: CanvasPreset; label: string }[] = [
    { value: "auto", label: "Auto" },
    { value: "1:1", label: "1:1" },
    { value: "4:5", label: "4:5" },
    { value: "16:9", label: "16:9" },
    { value: "1.91:1", label: "1.91:1" },
    { value: "9:16", label: "9:16" },
];

const ALIGN_GRID: { value: AlignMode; label: string }[] = [
    { value: "top-left", label: "Align top left" },
    { value: "top", label: "Align top center" },
    { value: "top-right", label: "Align top right" },
    { value: "left", label: "Align middle left" },
    { value: "center", label: "Align center" },
    { value: "right", label: "Align middle right" },
    { value: "bottom-left", label: "Align bottom left" },
    { value: "bottom", label: "Align bottom center" },
    { value: "bottom-right", label: "Align bottom right" },
];

export default function ControlsPanel({
    options,
    onChange,
    onReset,
}: ControlsPanelProps) {
    const update = <K extends keyof MockupOptions>(
        key: K,
        value: MockupOptions[K]
    ) => {
        onChange({ ...options, [key]: value });
    };

    const updateShadow = <K extends keyof MockupOptions["shadow"]>(
        key: K,
        value: MockupOptions["shadow"][K]
    ) => {
        onChange({
            ...options,
            shadow: { ...options.shadow, [key]: value },
        });
    };

    const setBgType = (type: BackgroundConfig["type"]) => {
        if (type === "preset") {
            update("background", { type: "preset", presetId: "ocean" });
        } else if (type === "solid") {
            update("background", { type: "solid", color: "#18181b" });
        } else if (type === "transparent") {
            update("background", { type: "transparent" });
        } else {
            update("background", {
                type: "gradient",
                from: "#6366f1",
                to: "#ec4899",
                angle: 135,
            });
        }
    };

    return (
        <aside className="flex flex-col gap-6 rounded-2xl border border-neutral-800 bg-neutral-900/40 p-5">
            {/* Style Presets */}
            <section>
                <div className="flex items-center justify-between mb-2.5">
                    <span className="text-[10px] uppercase tracking-widest font-bold text-neutral-500">
                        Style Presets
                    </span>
                    <button
                        type="button"
                        onClick={onReset}
                        className="text-[11px] text-neutral-400 hover:text-white transition-colors"
                    >
                        Reset
                    </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                    {STYLE_PRESETS.map((preset) => (
                        <button
                            key={preset.id}
                            type="button"
                            onClick={() =>
                                onChange({ ...options, ...preset.options })
                            }
                            className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-neutral-900 border border-neutral-800 text-neutral-300 hover:bg-neutral-800 hover:text-white transition"
                        >
                            {preset.label}
                        </button>
                    ))}
                </div>
            </section>

            {/* Canvas Size */}
            <section>
                <span className="block text-[10px] uppercase tracking-widest font-bold text-neutral-500 mb-2.5">
                    Canvas Size
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                    {CANVAS_PRESETS.map((preset) => {
                        const active = options.canvasPreset === preset.value;
                        return (
                            <button
                                key={preset.value}
                                type="button"
                                onClick={() =>
                                    update("canvasPreset", preset.value)
                                }
                                aria-pressed={active}
                                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${
                                    active
                                        ? "bg-white text-neutral-950 border-white"
                                        : "bg-neutral-900 text-neutral-300 border-neutral-800 hover:bg-neutral-800"
                                }`}
                            >
                                {preset.label}
                            </button>
                        );
                    })}
                </div>
            </section>

            {/* Frame */}
            <section className="flex flex-col gap-3">
                <span className="text-[10px] uppercase tracking-widest font-bold text-neutral-500">
                    Frame
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                    {FRAME_OPTIONS.map((f) => {
                        const active = options.frame === f.value;
                        return (
                            <button
                                key={f.value}
                                type="button"
                                onClick={() => update("frame", f.value)}
                                aria-pressed={active}
                                className={`px-2 py-1.5 rounded-lg text-xs font-medium border transition ${
                                    active
                                        ? "bg-white text-neutral-950 border-white"
                                        : "bg-neutral-900 text-neutral-300 border-neutral-800 hover:bg-neutral-800"
                                }`}
                            >
                                {f.label}
                            </button>
                        );
                    })}
                </div>

                {options.frame !== "none" && (
                    <div className="flex items-center gap-2">
                        <span className="text-xs text-neutral-400">Theme</span>
                        <div className="flex gap-1.5 ml-auto">
                            {(["dark", "light"] as FrameTheme[]).map((t) => (
                                <button
                                    key={t}
                                    type="button"
                                    onClick={() => update("theme", t)}
                                    aria-pressed={options.theme === t}
                                    className={`px-3 py-1 rounded-md text-xs font-medium border capitalize transition ${
                                        options.theme === t
                                            ? "bg-neutral-200 text-neutral-950 border-neutral-200"
                                            : "bg-neutral-900 text-neutral-400 border-neutral-800 hover:text-white"
                                    }`}
                                >
                                    {t}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {options.frame === "browser" && (
                    <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                            <label
                                htmlFor="mockup-url-input"
                                className="text-xs text-neutral-400"
                            >
                                Address Bar URL
                            </label>
                            <label className="flex items-center gap-1.5 text-xs text-neutral-400 cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={options.hideUrlBar}
                                    onChange={(e) =>
                                        update("hideUrlBar", e.target.checked)
                                    }
                                    className="accent-white rounded"
                                />
                                Hide bar
                            </label>
                        </div>
                        {!options.hideUrlBar && (
                            <input
                                id="mockup-url-input"
                                type="text"
                                value={options.urlText}
                                onChange={(e) =>
                                    update("urlText", e.target.value)
                                }
                                placeholder="loomi.app"
                                className="bg-neutral-950 border border-neutral-800 text-xs rounded-lg px-3 py-2 text-neutral-200 focus:ring-1 focus:ring-neutral-700 outline-none"
                            />
                        )}
                    </div>
                )}

                {options.frame === "macos" && (
                    <div className="flex flex-col gap-1.5">
                        <label
                            htmlFor="mockup-title-input"
                            className="text-xs text-neutral-400"
                        >
                            Window Title
                        </label>
                        <input
                            id="mockup-title-input"
                            type="text"
                            value={options.titleText}
                            onChange={(e) =>
                                update("titleText", e.target.value)
                            }
                            placeholder="Window title"
                            className="bg-neutral-950 border border-neutral-800 text-xs rounded-lg px-3 py-2 text-neutral-200 focus:ring-1 focus:ring-neutral-700 outline-none"
                        />
                    </div>
                )}
            </section>

            {/* Background */}
            <section className="flex flex-col gap-3">
                <span className="text-[10px] uppercase tracking-widest font-bold text-neutral-500">
                    Background
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                    {(
                        [
                            { id: "preset", label: "Presets" },
                            { id: "gradient", label: "Custom" },
                            { id: "solid", label: "Solid" },
                            { id: "transparent", label: "Alpha" },
                        ] as const
                    ).map((tab) => {
                        const active = options.background.type === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setBgType(tab.id)}
                                aria-pressed={active}
                                className={`px-2 py-1.5 rounded-lg text-xs font-medium border transition ${
                                    active
                                        ? "bg-white text-neutral-950 border-white"
                                        : "bg-neutral-900 text-neutral-300 border-neutral-800 hover:bg-neutral-800"
                                }`}
                            >
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                {options.background.type === "preset" && (
                    <div className="grid grid-cols-4 gap-2">
                        {GRADIENT_PRESETS.map((p) => {
                            const selected =
                                options.background.type === "preset" &&
                                options.background.presetId === p.id;
                            return (
                                <button
                                    key={p.id}
                                    type="button"
                                    aria-label={`Background ${p.name}`}
                                    aria-pressed={selected}
                                    onClick={() =>
                                        update("background", {
                                            type: "preset",
                                            presetId: p.id,
                                        })
                                    }
                                    style={{
                                        background: `linear-gradient(${p.angle}deg, ${p.from}, ${p.to})`,
                                    }}
                                    className={`h-8 rounded-lg border transition ${
                                        selected
                                            ? "border-white ring-2 ring-white/40"
                                            : "border-neutral-700 hover:border-neutral-500"
                                    }`}
                                />
                            );
                        })}
                    </div>
                )}

                {options.background.type === "gradient" && (
                    <div className="flex flex-col gap-2.5">
                        <div className="grid grid-cols-2 gap-2">
                            <label className="flex items-center justify-between bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-neutral-300">
                                From
                                <input
                                    type="color"
                                    value={options.background.from}
                                    onChange={(e) => {
                                        if (
                                            options.background.type ===
                                            "gradient"
                                        ) {
                                            update("background", {
                                                ...options.background,
                                                from: e.target.value,
                                            });
                                        }
                                    }}
                                    className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                                />
                            </label>
                            <label className="flex items-center justify-between bg-neutral-950 border border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-neutral-300">
                                To
                                <input
                                    type="color"
                                    value={options.background.to}
                                    onChange={(e) => {
                                        if (
                                            options.background.type ===
                                            "gradient"
                                        ) {
                                            update("background", {
                                                ...options.background,
                                                to: e.target.value,
                                            });
                                        }
                                    }}
                                    className="w-6 h-6 bg-transparent border-0 cursor-pointer"
                                />
                            </label>
                        </div>
                        <div className="flex flex-col">
                            <label
                                htmlFor="mockup-bg-angle"
                                className="text-xs text-neutral-400 mb-1"
                            >
                                Angle: {options.background.angle}°
                            </label>
                            <input
                                id="mockup-bg-angle"
                                type="range"
                                min={0}
                                max={360}
                                step={5}
                                value={options.background.angle}
                                onChange={(e) => {
                                    if (
                                        options.background.type === "gradient"
                                    ) {
                                        update("background", {
                                            ...options.background,
                                            angle: Number(e.target.value),
                                        });
                                    }
                                }}
                                className="w-full accent-white cursor-pointer"
                            />
                        </div>
                    </div>
                )}

                {options.background.type === "solid" && (
                    <label className="flex items-center justify-between bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-2 text-xs text-neutral-300">
                        Solid Colour
                        <input
                            type="color"
                            value={options.background.color}
                            onChange={(e) =>
                                update("background", {
                                    type: "solid",
                                    color: e.target.value,
                                })
                            }
                            className="w-7 h-7 bg-transparent border-0 cursor-pointer"
                        />
                    </label>
                )}

                <div className="flex flex-col">
                    <label
                        htmlFor="mockup-grain"
                        className="text-xs text-neutral-400 mb-1"
                    >
                        Grain: {options.grain}%
                    </label>
                    <input
                        id="mockup-grain"
                        type="range"
                        min={0}
                        max={100}
                        step={2}
                        value={options.grain}
                        onChange={(e) =>
                            update("grain", Number(e.target.value))
                        }
                        className="w-full accent-white cursor-pointer"
                    />
                </div>
            </section>

            {/* Layout & Style */}
            <section className="flex flex-col gap-3">
                <span className="text-[10px] uppercase tracking-widest font-bold text-neutral-500">
                    Layout & Style
                </span>

                <div className="flex flex-col">
                    <label
                        htmlFor="mockup-padding"
                        className="text-xs text-neutral-400 mb-1"
                    >
                        Padding: {options.padding}px
                    </label>
                    <input
                        id="mockup-padding"
                        type="range"
                        min={0}
                        max={200}
                        step={4}
                        value={options.padding}
                        onChange={(e) =>
                            update("padding", Number(e.target.value))
                        }
                        className="w-full accent-white cursor-pointer"
                    />
                </div>

                <div className="flex flex-col">
                    <label
                        htmlFor="mockup-scale"
                        className="text-xs text-neutral-400 mb-1"
                    >
                        Scale: {Math.round(options.scale * 100)}%
                    </label>
                    <input
                        id="mockup-scale"
                        type="range"
                        min={0.4}
                        max={1.2}
                        step={0.05}
                        value={options.scale}
                        onChange={(e) =>
                            update("scale", Number(e.target.value))
                        }
                        className="w-full accent-white cursor-pointer"
                    />
                </div>

                <div className="flex flex-col">
                    <label
                        htmlFor="mockup-radius"
                        className="text-xs text-neutral-400 mb-1"
                    >
                        Corner Radius: {options.radius}px
                    </label>
                    <input
                        id="mockup-radius"
                        type="range"
                        min={0}
                        max={60}
                        step={2}
                        value={options.radius}
                        onChange={(e) =>
                            update("radius", Number(e.target.value))
                        }
                        className="w-full accent-white cursor-pointer"
                    />
                </div>

                <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-col gap-1 flex-1">
                        <span className="text-xs text-neutral-400">
                            Image Fit
                        </span>
                        <div className="grid grid-cols-2 gap-1.5">
                            {(["contain", "cover"] as FitMode[]).map((m) => (
                                <button
                                    key={m}
                                    type="button"
                                    onClick={() => update("fit", m)}
                                    aria-pressed={options.fit === m}
                                    className={`px-2 py-1.5 rounded-lg text-xs font-medium border capitalize transition ${
                                        options.fit === m
                                            ? "bg-white text-neutral-950 border-white"
                                            : "bg-neutral-900 text-neutral-300 border-neutral-800 hover:bg-neutral-800"
                                    }`}
                                >
                                    {m}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex flex-col gap-1">
                        <span className="text-xs text-neutral-400">Align</span>
                        <div
                            className="grid grid-cols-3 gap-1 bg-neutral-950 p-1 rounded-lg border border-neutral-800"
                            role="group"
                            aria-label="Frame alignment"
                        >
                            {ALIGN_GRID.map((cell) => {
                                const active = options.align === cell.value;
                                return (
                                    <button
                                        key={cell.value}
                                        type="button"
                                        aria-label={cell.label}
                                        aria-pressed={active}
                                        onClick={() =>
                                            update("align", cell.value)
                                        }
                                        className={`w-4 h-4 rounded-sm transition ${
                                            active
                                                ? "bg-white"
                                                : "bg-neutral-800 hover:bg-neutral-600"
                                        }`}
                                    />
                                );
                            })}
                        </div>
                    </div>
                </div>
            </section>

            {/* Shadow */}
            <section className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase tracking-widest font-bold text-neutral-500">
                        Shadow
                    </span>
                    <input
                        type="color"
                        aria-label="Shadow colour"
                        value={options.shadow.color}
                        onChange={(e) => updateShadow("color", e.target.value)}
                        className="w-5 h-5 bg-transparent border-0 cursor-pointer"
                    />
                </div>

                <div className="flex flex-col">
                    <label
                        htmlFor="mockup-shadow-blur"
                        className="text-xs text-neutral-400 mb-1"
                    >
                        Blur: {options.shadow.blur}px
                    </label>
                    <input
                        id="mockup-shadow-blur"
                        type="range"
                        min={0}
                        max={120}
                        step={4}
                        value={options.shadow.blur}
                        onChange={(e) =>
                            updateShadow("blur", Number(e.target.value))
                        }
                        className="w-full accent-white cursor-pointer"
                    />
                </div>

                <div className="flex flex-col">
                    <label
                        htmlFor="mockup-shadow-y"
                        className="text-xs text-neutral-400 mb-1"
                    >
                        Offset Y: {options.shadow.offsetY}px
                    </label>
                    <input
                        id="mockup-shadow-y"
                        type="range"
                        min={-40}
                        max={80}
                        step={2}
                        value={options.shadow.offsetY}
                        onChange={(e) =>
                            updateShadow("offsetY", Number(e.target.value))
                        }
                        className="w-full accent-white cursor-pointer"
                    />
                </div>

                <div className="flex flex-col">
                    <label
                        htmlFor="mockup-shadow-opacity"
                        className="text-xs text-neutral-400 mb-1"
                    >
                        Opacity: {Math.round(options.shadow.opacity * 100)}%
                    </label>
                    <input
                        id="mockup-shadow-opacity"
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={options.shadow.opacity}
                        onChange={(e) =>
                            updateShadow("opacity", Number(e.target.value))
                        }
                        className="w-full accent-white cursor-pointer"
                    />
                </div>
            </section>
        </aside>
    );
}
