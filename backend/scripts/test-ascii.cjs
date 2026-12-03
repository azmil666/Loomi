const assert = require("node:assert/strict");
const sharp = require("sharp");

require("ts-node").register({
    files: true,
    compilerOptions: {
        module: "CommonJS",
    },
});

const app = require("../src/app").default;
const { CELL_ASPECT, CHARSETS } = require("../src/services/ascii/constants");

function renderedAspectRatio(cols, rows, cellW, cellAspect) {
    const cellH = cellW / cellAspect;
    return (cols * cellW) / (rows * cellH);
}

async function postAscii(baseUrl, buf, filename, mime, fields = {}) {
    const fd = new FormData();
    fd.append("image", new Blob([new Uint8Array(buf)], { type: mime }), filename);
    for (const [k, v] of Object.entries(fields)) {
        fd.append(k, v);
    }
    return fetch(`${baseUrl}/api/ascii`, { method: "POST", body: fd });
}

async function run() {
    const server = app.listen(0);
    const addr = server.address();
    const baseUrl = `http://127.0.0.1:${addr.port}`;

    try {
        const circleSvg = `<svg width="1000" height="1000" xmlns="http://www.w3.org/2000/svg"><rect width="1000" height="1000" fill="black"/><circle cx="500" cy="500" r="400" fill="white"/></svg>`;
        const circlePng = await sharp(Buffer.from(circleSvg)).png().toBuffer();

        const resCircle = await postAscii(baseUrl, circlePng, "circle.png", "image/png", {
            width: "100",
            charset: "standard",
        });
        assert.equal(resCircle.status, 200);
        const circleData = await resCircle.json();
        assert.equal(circleData.width, 100);
        assert.equal(circleData.height, 50);
        assert.equal(circleData.cellAspect, CELL_ASPECT);
        const circleRatio = renderedAspectRatio(
            circleData.width,
            circleData.height,
            8.4,
            circleData.cellAspect
        );
        assert.ok(
            Math.abs(circleRatio - 1.0) <= 0.03,
            `Circle aspect ratio ${circleRatio} outside 3% of 1.0`
        );

        const portraitPng = await sharp({
            create: {
                width: 200,
                height: 400,
                channels: 3,
                background: { r: 180, g: 180, b: 180 },
            },
        })
            .png()
            .toBuffer();
        const resPortrait = await postAscii(
            baseUrl,
            portraitPng,
            "portrait.png",
            "image/png",
            { width: "100" }
        );
        assert.equal(resPortrait.status, 200);
        const portraitData = await resPortrait.json();
        const portraitRatio = renderedAspectRatio(
            portraitData.width,
            portraitData.height,
            8.4,
            portraitData.cellAspect
        );
        assert.ok(
            Math.abs(portraitRatio / 0.5 - 1.0) <= 0.03,
            `Portrait ratio ${portraitRatio} outside 3% of 0.5`
        );

        const landscapePng = await sharp({
            create: {
                width: 400,
                height: 200,
                channels: 3,
                background: { r: 180, g: 180, b: 180 },
            },
        })
            .png()
            .toBuffer();
        const resLandscape = await postAscii(
            baseUrl,
            landscapePng,
            "landscape.png",
            "image/png",
            { width: "100" }
        );
        assert.equal(resLandscape.status, 200);
        const landscapeData = await resLandscape.json();
        const landscapeRatio = renderedAspectRatio(
            landscapeData.width,
            landscapeData.height,
            8.4,
            landscapeData.cellAspect
        );
        assert.ok(
            Math.abs(landscapeRatio / 2.0 - 1.0) <= 0.03,
            `Landscape ratio ${landscapeRatio} outside 3% of 2.0`
        );

        const exifSvg = `<svg width="400" height="200" xmlns="http://www.w3.org/2000/svg"><rect width="200" height="200" fill="white"/><rect x="200" width="200" height="200" fill="black"/></svg>`;
        const exifJpg = await sharp(Buffer.from(exifSvg))
            .withMetadata({ orientation: 6 })
            .jpeg({ quality: 95 })
            .toBuffer();
        const resExif = await postAscii(baseUrl, exifJpg, "exif6.jpg", "image/jpeg", {
            width: "80",
            charset: "blocks",
            autoLevels: "true",
        });
        assert.equal(resExif.status, 200);
        const exifData = await resExif.json();
        assert.equal(exifData.width, 80);
        assert.equal(exifData.height, 80);
        const exifLines = exifData.ascii.split("\n");
        const topRowFilled = exifLines[2].replace(/ /g, "").length;
        const bottomRowFilled = exifLines[exifLines.length - 3].replace(/ /g, "").length;
        assert.ok(
            topRowFilled > bottomRowFilled,
            `EXIF orientation 6 should place white half on top: top=${topRowFilled}, bottom=${bottomRowFilled}`
        );

        const transparentSvg = `<svg width="200" height="200" xmlns="http://www.w3.org/2000/svg"><rect x="60" y="60" width="80" height="80" fill="white"/></svg>`;
        const transparentPng = await sharp(Buffer.from(transparentSvg)).png().toBuffer();
        const resTrans = await postAscii(
            baseUrl,
            transparentPng,
            "trans.png",
            "image/png",
            { width: "60", dither: "floyd", edge: "25", invert: "true" }
        );
        assert.equal(resTrans.status, 200);
        const transData = await resTrans.json();
        const transLines = transData.ascii.split("\n");
        assert.equal(transLines[0].trim(), "");
        assert.equal(transLines[transLines.length - 1].trim(), "");

        const sixMbBuf = Buffer.alloc(6 * 1024 * 1024, 1);
        const res413 = await postAscii(baseUrl, sixMbBuf, "huge.png", "image/png");
        assert.equal(res413.status, 413);
        const j413 = await res413.json();
        assert.equal(j413.error, "Image must be under 5 MB");

        const res400 = await postAscii(
            baseUrl,
            Buffer.from("plain text pretending to be png"),
            "fake.png",
            "image/png"
        );
        assert.equal(res400.status, 400);
        const j400 = await res400.json();
        assert.equal(j400.error, "Unsupported or corrupt image");

        const gradW = 280;
        const gradH = 40;
        const gradPixels = Buffer.alloc(gradW * gradH * 3);
        for (let y = 0; y < gradH; y++) {
            for (let x = 0; x < gradW; x++) {
                const v = Math.round((x / (gradW - 1)) * 255);
                const off = (y * gradW + x) * 3;
                gradPixels[off] = v;
                gradPixels[off + 1] = v;
                gradPixels[off + 2] = v;
            }
        }
        const gradPng = await sharp(gradPixels, {
            raw: { width: gradW, height: gradH, channels: 3 },
        })
            .png()
            .toBuffer();

        for (const charsetName of ["standard", "detailed", "blocks"]) {
            const resGrad = await postAscii(baseUrl, gradPng, "grad.png", "image/png", {
                width: "80",
                charset: charsetName,
                autoLevels: "false",
            });
            assert.equal(resGrad.status, 200);
            const gradData = await resGrad.json();
            const middleRow = gradData.ascii.split("\n")[
                Math.floor(gradData.height / 2)
            ];
            const ramp = CHARSETS[charsetName];
            let prevIdx = -1;
            for (const ch of middleRow) {
                const idx = ramp.indexOf(ch);
                assert.ok(idx >= 0, `Unexpected char ${ch} for ${charsetName}`);
                assert.ok(
                    idx >= prevIdx,
                    `Non-monotonic ramp in ${charsetName}: ${prevIdx} -> ${idx}`
                );
                prevIdx = idx;
            }
        }

        const resDetA = await postAscii(baseUrl, circlePng, "c.png", "image/png", {
            width: "100",
            charset: "detailed",
            dither: "bayer",
            color: "true",
        });
        const resDetB = await postAscii(baseUrl, circlePng, "c.png", "image/png", {
            width: "100",
            charset: "detailed",
            dither: "bayer",
            color: "true",
        });
        assert.deepEqual(await resDetA.json(), await resDetB.json());

        console.log("ALL_7_ACCEPTANCE_TESTS_PASSED");
    } finally {
        server.close();
    }
}

run().catch((err) => {
    console.error(err);
    process.exit(1);
});
