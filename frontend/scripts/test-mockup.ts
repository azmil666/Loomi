import assert from "node:assert/strict";
import { resolveOpaqueFallbackColor } from "../components/tools/mockup/backgrounds";
import { getFrameRenderer } from "../components/tools/mockup/frames";
import { MAX_EXPORT_PIXELS, MAX_EXPORT_SIDE } from "../components/tools/mockup/helpers";
import { computeLayout } from "../components/tools/mockup/layout";
import { DEFAULT_MOCKUP_OPTIONS } from "../components/tools/mockup/presets";
import { renderMockup } from "../components/tools/mockup/render";
import { CanvasPreset, MockupOptions } from "../components/tools/mockup/types";

function makeMockCtx() {
    const ops: Array<{ op: string; args: unknown[] }> = [];
    const ctx: Record<string, unknown> = {
        fillStyle: "#000000",
        strokeStyle: "#000000",
        lineWidth: 1,
        shadowColor: "transparent",
        shadowBlur: 0,
        shadowOffsetX: 0,
        shadowOffsetY: 0,
        globalAlpha: 1,
        globalCompositeOperation: "source-over",
        imageSmoothingEnabled: true,
        imageSmoothingQuality: "high",
        font: "",
        textAlign: "left",
        textBaseline: "alphabetic",
    };

    const methods = [
        "save",
        "restore",
        "beginPath",
        "closePath",
        "moveTo",
        "lineTo",
        "quadraticCurveTo",
        "arc",
        "rect",
        "clip",
        "fill",
        "stroke",
        "fillRect",
        "clearRect",
        "drawImage",
        "fillText",
    ];
    for (const m of methods) {
        ctx[m] = (...args: unknown[]) => {
            ops.push({ op: m, args });
        };
    }
    ctx.createLinearGradient = () => ({
        addColorStop: () => {},
    });
    ctx.createPattern = () => ({});

    return { ctx: ctx as unknown as CanvasRenderingContext2D, ops };
}

// 1. Auto preset canvas = image + 2*padding (+ chrome insets)
{
    const opts: MockupOptions = {
        ...DEFAULT_MOCKUP_OPTIONS,
        frame: "none",
        canvasPreset: "auto",
        padding: 50,
        scale: 1,
    };
    const layout = computeLayout(1000, 600, opts, 1);
    assert.equal(layout.canvasW, 1100);
    assert.equal(layout.canvasH, 700);

    const browserOpts: MockupOptions = { ...opts, frame: "browser", hideUrlBar: false };
    const insets = getFrameRenderer("browser").getChromeInsets(browserOpts, 1);
    const browserLayout = computeLayout(1000, 600, browserOpts, 1);
    assert.equal(browserLayout.canvasW, 1000 + 2 * 50 + insets.left + insets.right);
    assert.equal(browserLayout.canvasH, 600 + 2 * 50 + insets.top + insets.bottom);
}

// 2. Fixed presets hit exact target ratio within 1px
{
    const expectedRatios: Record<Exclude<CanvasPreset, "auto">, number> = {
        "1:1": 1,
        "4:5": 4 / 5,
        "16:9": 16 / 9,
        "1.91:1": 1.91,
        "9:16": 9 / 16,
    };
    for (const [preset, targetRatio] of Object.entries(expectedRatios)) {
        const opts: MockupOptions = {
            ...DEFAULT_MOCKUP_OPTIONS,
            canvasPreset: preset as CanvasPreset,
        };
        const layout = computeLayout(1200, 800, opts, 1);
        const expectedHFromW = layout.canvasW / targetRatio;
        assert.ok(
            Math.abs(layout.canvasH - expectedHFromW) <= 1,
            `Preset ${preset} ratio mismatch: ${layout.canvasW}x${layout.canvasH}`
        );
    }
}

// 3. contain vs cover & aspect preservation
{
    const containOpts: MockupOptions = {
        ...DEFAULT_MOCKUP_OPTIONS,
        canvasPreset: "1:1",
        frame: "iphone",
        fit: "contain",
    };
    const contain = computeLayout(1600, 900, containOpts, 1);
    assert.ok(contain.imageRect.w <= contain.screenRect.w + 1e-6);
    assert.ok(contain.imageRect.h <= contain.screenRect.h + 1e-6);
    const imgAspect = contain.imageRect.w / contain.imageRect.h;
    assert.ok(Math.abs(imgAspect - 1600 / 900) / (1600 / 900) < 0.005);

    const coverOpts: MockupOptions = { ...containOpts, fit: "cover" };
    const cover = computeLayout(1600, 900, coverOpts, 1);
    assert.ok(cover.imageRect.w >= cover.screenRect.w - 1e-6);
    assert.ok(cover.imageRect.h >= cover.screenRect.h - 1e-6);
}

// 4. iPhone frame with 9:19.5 screenshot fits without distortion
{
    const opts: MockupOptions = {
        ...DEFAULT_MOCKUP_OPTIONS,
        frame: "iphone",
        canvasPreset: "1:1",
        fit: "contain",
    };
    const layout = computeLayout(900, 1950, opts, 1);
    const scrAspect = layout.screenRect.w / layout.screenRect.h;
    const imgAspect = layout.imageRect.w / layout.imageRect.h;
    assert.ok(Math.abs(scrAspect - 9 / 19.5) < 0.001);
    assert.ok(Math.abs(imgAspect - 9 / 19.5) < 0.001);
    assert.ok(Math.abs(layout.imageRect.w - layout.screenRect.w) < 0.5);
    assert.ok(Math.abs(layout.imageRect.h - layout.screenRect.h) < 0.5);
}

// 5. Export scale 2x yields exact 2x dimensions of 1x
{
    const opts: MockupOptions = {
        ...DEFAULT_MOCKUP_OPTIONS,
        canvasPreset: "auto",
        padding: 40,
    };
    const l1 = computeLayout(800, 600, opts, 1);
    const l2 = computeLayout(800, 600, opts, 2);
    assert.equal(l2.clamped, false);
    assert.equal(l2.canvasW, l1.canvasW * 2);
    assert.equal(l2.canvasH, l1.canvasH * 2);
}

// 6. Clamping huge image + 3x export
{
    const opts: MockupOptions = {
        ...DEFAULT_MOCKUP_OPTIONS,
        canvasPreset: "auto",
        padding: 100,
    };
    const huge = computeLayout(12000, 8000, opts, 3);
    assert.equal(huge.clamped, true);
    assert.ok(huge.canvasW <= MAX_EXPORT_SIDE);
    assert.ok(huge.canvasH <= MAX_EXPORT_SIDE);
    assert.ok(huge.canvasW * huge.canvasH <= MAX_EXPORT_PIXELS);
}

// 7. Deterministic render output & transparent vs JPEG opaque fallback
{
    const fakeImg = { width: 800, height: 600 } as HTMLCanvasElement;
    const opts: MockupOptions = {
        ...DEFAULT_MOCKUP_OPTIONS,
        background: { type: "transparent" },
        grain: 0,
    };
    const r1 = makeMockCtx();
    const r2 = makeMockCtx();
    renderMockup(r1.ctx, fakeImg, opts, 1, { isPreview: false });
    renderMockup(r2.ctx, fakeImg, opts, 1, { isPreview: false });
    assert.deepEqual(r1.ops, r2.ops);
    assert.equal(r1.ops[0]?.op, "clearRect");

    assert.equal(
        resolveOpaqueFallbackColor({ type: "transparent" }),
        "#ffffff"
    );
}

console.log("All mockup tests passed!");
