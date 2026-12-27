import assert from "node:assert/strict";
import http from "node:http";
import { after, before, describe, it } from "node:test";
import zlib from "node:zlib";
import sharp from "sharp";
import app from "../src/app";
import {
    encodeIco,
    sanitizeOutputFilename,
} from "../src/services/favicon.service";

interface ZipEntry {
    name: string;
    data: Buffer;
}

function parseZipEntries(zipBuf: Buffer): ZipEntry[] {
    let eocdOffset = -1;
    for (let i = zipBuf.length - 22; i >= 0; i--) {
        if (
            zipBuf[i] === 0x50 &&
            zipBuf[i + 1] === 0x4b &&
            zipBuf[i + 2] === 0x05 &&
            zipBuf[i + 3] === 0x06
        ) {
            eocdOffset = i;
            break;
        }
    }
    assert.ok(eocdOffset !== -1, "Valid ZIP EOCD record not found");

    const totalEntries = zipBuf.readUInt16LE(eocdOffset + 10);
    const cdOffset = zipBuf.readUInt32LE(eocdOffset + 16);

    const entries: ZipEntry[] = [];
    let ptr = cdOffset;

    for (let i = 0; i < totalEntries; i++) {
        assert.equal(zipBuf.readUInt32LE(ptr), 0x02014b50, "Expected CD header");
        const compressionMethod = zipBuf.readUInt16LE(ptr + 10);
        const compressedSize = zipBuf.readUInt32LE(ptr + 20);
        const fileNameLen = zipBuf.readUInt16LE(ptr + 28);
        const extraLen = zipBuf.readUInt16LE(ptr + 30);
        const commentLen = zipBuf.readUInt16LE(ptr + 32);
        const localHeaderOffset = zipBuf.readUInt32LE(ptr + 42);

        const name = zipBuf
            .subarray(ptr + 46, ptr + 46 + fileNameLen)
            .toString("utf8");

        assert.equal(
            zipBuf.readUInt32LE(localHeaderOffset),
            0x04034b50,
            "Expected local file header"
        );
        const localNameLen = zipBuf.readUInt16LE(localHeaderOffset + 26);
        const localExtraLen = zipBuf.readUInt16LE(localHeaderOffset + 28);
        const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
        const rawSlice = zipBuf.subarray(dataStart, dataStart + compressedSize);

        let data: Buffer;
        if (compressionMethod === 0) {
            data = rawSlice;
        } else if (compressionMethod === 8) {
            data = zlib.inflateRawSync(rawSlice);
        } else {
            throw new Error(`Unsupported ZIP compression method: ${compressionMethod}`);
        }

        entries.push({ name, data });
        ptr += 46 + fileNameLen + extraLen + commentLen;
    }

    return entries;
}

async function postFavicon(
    baseUrl: string,
    file: { name: string; buffer: Buffer; type: string } | null,
    fields: Record<string, string> = {}
): Promise<{
    status: number;
    contentType: string | null;
    disposition: string | null;
    body: Buffer;
}> {
    const form = new FormData();
    if (file) {
        form.append(
            "image",
            new Blob([new Uint8Array(file.buffer)], { type: file.type }),
            file.name
        );
    }
    for (const [key, value] of Object.entries(fields)) {
        form.append(key, value);
    }

    const res = await fetch(`${baseUrl}/api/favicon`, {
        method: "POST",
        body: form,
    });
    const arrayBuffer = await res.arrayBuffer();
    return {
        status: res.status,
        contentType: res.headers.get("content-type"),
        disposition: res.headers.get("content-disposition"),
        body: Buffer.from(arrayBuffer),
    };
}

async function makeSquarePng(
    size: number,
    rgba: { r: number; g: number; b: number; alpha: number }
): Promise<Buffer> {
    return sharp({
        create: {
            width: size,
            height: size,
            channels: 4,
            background: rgba,
        },
    })
        .png()
        .toBuffer();
}

describe("POST /api/favicon", () => {
    let server: http.Server;
    let baseUrl: string;

    before(async () => {
        server = http.createServer(app);
        await new Promise<void>((resolve) => {
            server.listen(0, "127.0.0.1", () => resolve());
        });
        const addr = server.address();
        assert.ok(addr && typeof addr === "object");
        baseUrl = `http://127.0.0.1:${addr.port}`;
    });

    after(async () => {
        await new Promise<void>((resolve, reject) => {
            server.close((err) => (err ? reject(err) : resolve()));
        });
    });

    it("generates complete favicon-pack ZIP from square PNG with transparent background", async () => {
        // Create a 256x256 PNG with transparent outer border and solid red center
        const center = await makeSquarePng(128, { r: 220, g: 38, b: 38, alpha: 1 });
        const pngBuf = await sharp({
            create: {
                width: 256,
                height: 256,
                channels: 4,
                background: { r: 0, g: 0, b: 0, alpha: 0 },
            },
        })
            .composite([{ input: center, left: 64, top: 64 }])
            .png()
            .toBuffer();

        const res = await postFavicon(baseUrl, {
            name: "logo.png",
            buffer: pngBuf,
            type: "image/png",
        });

        assert.equal(res.status, 200);
        assert.ok(res.contentType?.includes("application/zip"));
        assert.ok(res.disposition?.includes('filename="favicon-pack.zip"'));

        const entries = parseZipEntries(res.body);
        const names = entries.map((e) => e.name).sort();

        assert.deepEqual(
            names,
            [
                "favicon-pack/README.txt",
                "favicon-pack/apple-touch-icon.png",
                "favicon-pack/favicon-128x128.png",
                "favicon-pack/favicon-16x16.png",
                "favicon-pack/favicon-192x192.png",
                "favicon-pack/favicon-256x256.png",
                "favicon-pack/favicon-32x32.png",
                "favicon-pack/favicon-48x48.png",
                "favicon-pack/favicon-512x512.png",
                "favicon-pack/favicon-64x64.png",
                "favicon-pack/favicon-96x96.png",
                "favicon-pack/favicon-integration.html",
                "favicon-pack/favicon.ico",
                "favicon-pack/site.webmanifest",
            ].sort()
        );

        // Verify dimensions & transparency preservation on 64x64 PNG
        const png64 = entries.find(
            (e) => e.name === "favicon-pack/favicon-64x64.png"
        )!;
        const meta64 = await sharp(png64.data).metadata();
        assert.equal(meta64.width, 64);
        assert.equal(meta64.height, 64);
        assert.equal(meta64.hasAlpha, true);

        const raw64 = await sharp(png64.data).raw().toBuffer();
        // Top-left corner pixel (0,0) should remain transparent (alpha === 0)
        assert.equal(raw64[3], 0);

        // Verify 512x512 and 180x180 dimensions
        const meta512 = await sharp(
            entries.find((e) => e.name === "favicon-pack/favicon-512x512.png")!.data
        ).metadata();
        assert.equal(meta512.width, 512);
        assert.equal(meta512.height, 512);

        const metaApple = await sharp(
            entries.find((e) => e.name === "favicon-pack/apple-touch-icon.png")!.data
        ).metadata();
        assert.equal(metaApple.width, 180);
        assert.equal(metaApple.height, 180);

        // Verify multi-resolution ICO structure (16x16 and 32x32)
        const ico = entries.find((e) => e.name === "favicon-pack/favicon.ico")!.data;
        assert.equal(ico.readUInt16LE(0), 0); // Reserved
        assert.equal(ico.readUInt16LE(2), 1); // Type = ICO
        assert.equal(ico.readUInt16LE(4), 2); // Count = 2

        assert.equal(ico.readUInt8(6), 16);
        assert.equal(ico.readUInt8(7), 16);
        const size16 = ico.readUInt32LE(14);
        const off16 = ico.readUInt32LE(18);
        const icoPng16 = ico.subarray(off16, off16 + size16);
        const icoMeta16 = await sharp(icoPng16).metadata();
        assert.equal(icoMeta16.format, "png");
        assert.equal(icoMeta16.width, 16);
        assert.equal(icoMeta16.height, 16);

        assert.equal(ico.readUInt8(22), 32);
        assert.equal(ico.readUInt8(23), 32);
        const size32 = ico.readUInt32LE(30);
        const off32 = ico.readUInt32LE(34);
        const icoPng32 = ico.subarray(off32, off32 + size32);
        const icoMeta32 = await sharp(icoPng32).metadata();
        assert.equal(icoMeta32.format, "png");
        assert.equal(icoMeta32.width, 32);
        assert.equal(icoMeta32.height, 32);

        // Verify webmanifest JSON
        const manifest = JSON.parse(
            entries
                .find((e) => e.name === "favicon-pack/site.webmanifest")!
                .data.toString("utf8")
        );
        assert.equal(manifest.name, "My App");
        assert.equal(manifest.icons.length, 2);
        assert.equal(manifest.icons[0].purpose, "any");

        // Verify HTML document in ZIP
        const htmlEntry = entries.find(
            (e) => e.name === "favicon-pack/favicon-integration.html"
        )!;
        assert.ok(htmlEntry.data.length > 0, "favicon-integration.html must not be empty");
        const html = htmlEntry.data.toString("utf8");
        assert.ok(html.startsWith("<!DOCTYPE html>"), "Expected HTML5 doctype");
        assert.ok(html.includes('<meta charset="UTF-8">'));
        assert.ok(html.includes('<meta name="viewport" content="width=device-width, initial-scale=1.0">'));
        assert.ok(html.includes("<title>My App</title>"));
        assert.ok(html.includes('href="/favicon.ico"'));
        assert.ok(html.includes('href="/favicon-16x16.png"'));
        assert.ok(html.includes('href="/favicon-32x32.png"'));
        assert.ok(html.includes('href="/favicon-48x48.png"'));
        assert.ok(html.includes('href="/favicon-96x96.png"'));
        assert.ok(html.includes('href="/favicon-192x192.png"'));
        assert.ok(html.includes('href="/apple-touch-icon.png"'));
        assert.ok(html.includes('href="/site.webmanifest"'));
        assert.ok(html.includes('<meta name="theme-color" content="#ffffff">'));
        assert.ok(html.includes("</head>") && html.includes("<body>") && html.includes("</body>") && html.includes("</html>"));
    });

    it("accepts valid square JPEG and WebP inputs", async () => {
        const jpegBuf = await sharp({
            create: {
                width: 128,
                height: 128,
                channels: 3,
                background: { r: 16, g: 185, b: 129 },
            },
        })
            .jpeg()
            .toBuffer();

        const jpegRes = await postFavicon(baseUrl, {
            name: "logo.jpg",
            buffer: jpegBuf,
            type: "image/jpeg",
        });
        assert.equal(jpegRes.status, 200);
        assert.equal(parseZipEntries(jpegRes.body).length, 14);

        const webpBuf = await sharp({
            create: {
                width: 128,
                height: 128,
                channels: 4,
                background: { r: 59, g: 130, b: 246, alpha: 1 },
            },
        })
            .webp()
            .toBuffer();

        const webpRes = await postFavicon(baseUrl, {
            name: "logo.webp",
            buffer: webpBuf,
            type: "image/webp",
        });
        assert.equal(webpRes.status, 200);
        assert.equal(parseZipEntries(webpRes.body).length, 14);
    });

    it("applies custom background color and padding consistently", async () => {
        // Solid red 200x200 image, with 25% padding and #112233 background
        const redPng = await makeSquarePng(200, { r: 255, g: 0, b: 0, alpha: 1 });

        const res = await postFavicon(
            baseUrl,
            {
                name: "red.png",
                buffer: redPng,
                type: "image/png",
            },
            {
                background: "#112233",
                padding: "25",
                appName: "Loomi Studio",
                shortName: "Loomi",
                themeColor: "#a3e635",
                backgroundColor: "#0f172a",
                filename: "../../evil/my-brand.zip",
                includeManifest: "true",
                includeReadme: "false",
            }
        );

        assert.equal(res.status, 200);
        assert.ok(res.disposition?.includes('filename="my-brand.zip"'));

        const entries = parseZipEntries(res.body);
        assert.equal(entries.length, 13); // README excluded
        assert.ok(
            !entries.some((e) => e.name.endsWith("README.txt")),
            "README.txt should be excluded when includeReadme=false"
        );

        const png128 = entries.find(
            (e) => e.name === "favicon-pack/favicon-128x128.png"
        )!;
        const { data: raw, info } = await sharp(png128.data)
            .ensureAlpha()
            .raw()
            .toBuffer({ resolveWithObject: true });

        // Corner pixel (0,0) should be background #112233 (17, 34, 51, 255)
        assert.equal(raw[0], 0x11);
        assert.equal(raw[1], 0x22);
        assert.equal(raw[2], 0x33);
        assert.equal(raw[3], 255);

        // Center pixel (64,64) should be red (255, 0, 0, 255)
        const centerIdx = (64 * info.width + 64) * 4;
        assert.equal(raw[centerIdx], 255);
        assert.equal(raw[centerIdx + 1], 0);
        assert.equal(raw[centerIdx + 2], 0);

        const manifest = JSON.parse(
            entries
                .find((e) => e.name === "favicon-pack/site.webmanifest")!
                .data.toString("utf8")
        );
        assert.equal(manifest.name, "Loomi Studio");
        assert.equal(manifest.short_name, "Loomi");
        assert.equal(manifest.theme_color, "#a3e635");
        assert.equal(manifest.background_color, "#0f172a");

        const customHtml = entries
            .find((e) => e.name === "favicon-pack/favicon-integration.html")!
            .data.toString("utf8");
        assert.ok(customHtml.includes("<title>Loomi Studio</title>"));
        assert.ok(customHtml.includes('<meta name="theme-color" content="#a3e635">'));
        assert.ok(customHtml.includes('href="/site.webmanifest"'));
    });

    it("omits manifest link from favicon-integration.html when includeManifest=false and escapes title", async () => {
        const pngBuf = await makeSquarePng(64, { r: 0, g: 128, b: 255, alpha: 1 });
        const res = await postFavicon(
            baseUrl,
            {
                name: "logo.png",
                buffer: pngBuf,
                type: "image/png",
            },
            {
                includeManifest: "false",
                includeReadme: "false",
                appName: "Acme <Docs> & Co",
                themeColor: "#123",
            }
        );

        assert.equal(res.status, 200);
        const entries = parseZipEntries(res.body);
        assert.ok(!entries.some((e) => e.name.endsWith("site.webmanifest")));

        const htmlEntry = entries.find(
            (e) => e.name === "favicon-pack/favicon-integration.html"
        )!;
        assert.ok(htmlEntry.data.length > 0);
        const html = htmlEntry.data.toString("utf8");
        assert.ok(!html.includes('href="/site.webmanifest"'));
        assert.ok(html.includes("<title>Acme &lt;Docs&gt; &amp; Co</title>"));
        assert.ok(html.includes('<meta name="theme-color" content="#112233">'));
    });

    it("rejects non-square images with a clear message", async () => {
        const rectBuf = await sharp({
            create: {
                width: 200,
                height: 100,
                channels: 4,
                background: { r: 0, g: 0, b: 0, alpha: 1 },
            },
        })
            .png()
            .toBuffer();

        const res = await postFavicon(baseUrl, {
            name: "rect.png",
            buffer: rectBuf,
            type: "image/png",
        });

        assert.equal(res.status, 400);
        const json = JSON.parse(res.body.toString("utf8"));
        assert.ok(json.error.toLowerCase().includes("square"));
    });

    it("rejects unsupported formats (GIF) and corrupted buffers", async () => {
        const gifBuf = await sharp({
            create: {
                width: 64,
                height: 64,
                channels: 4,
                background: { r: 0, g: 0, b: 0, alpha: 1 },
            },
        })
            .gif()
            .toBuffer();

        const gifRes = await postFavicon(baseUrl, {
            name: "fake.png",
            buffer: gifBuf,
            type: "image/png", // Spoofed MIME type
        });
        assert.equal(gifRes.status, 400);

        const corruptRes = await postFavicon(baseUrl, {
            name: "corrupt.png",
            buffer: Buffer.from("not-an-image-at-all"),
            type: "image/png",
        });
        assert.equal(corruptRes.status, 400);
    });

    it("rejects oversized uploads (> 5 MB) with 413", async () => {
        const oversized = Buffer.alloc(5 * 1024 * 1024 + 1024, 0xff);
        const res = await postFavicon(baseUrl, {
            name: "huge.png",
            buffer: oversized,
            type: "image/png",
        });
        assert.equal(res.status, 413);
    });

    it("rejects invalid HEX colors and invalid metadata", async () => {
        const validPng = await makeSquarePng(64, { r: 0, g: 0, b: 0, alpha: 1 });

        const badBg = await postFavicon(
            baseUrl,
            { name: "ok.png", buffer: validPng, type: "image/png" },
            { background: "not-a-hex" }
        );
        assert.equal(badBg.status, 400);

        const badPadding = await postFavicon(
            baseUrl,
            { name: "ok.png", buffer: validPng, type: "image/png" },
            { padding: "45" }
        );
        assert.equal(badPadding.status, 400);

        const badTheme = await postFavicon(
            baseUrl,
            { name: "ok.png", buffer: validPng, type: "image/png" },
            { themeColor: "red" }
        );
        assert.equal(badTheme.status, 400);

        const longAppName = await postFavicon(
            baseUrl,
            { name: "ok.png", buffer: validPng, type: "image/png" },
            { appName: "A".repeat(100) }
        );
        assert.equal(longAppName.status, 400);
    });

    it("sanitizes filenames against path traversal and unsafe characters", () => {
        assert.equal(sanitizeOutputFilename("../../etc/passwd"), "passwd");
        assert.equal(sanitizeOutputFilename("my-pack.zip"), "my-pack");
        assert.equal(sanitizeOutputFilename("..."), "favicon-pack");
        assert.equal(sanitizeOutputFilename(""), "favicon-pack");
    });

    it("encodeIco writes valid ICO headers for 16 and 32 entries", () => {
        const buf16 = Buffer.from([1, 2, 3, 4]);
        const buf32 = Buffer.from([5, 6, 7, 8, 9]);
        const ico = encodeIco([
            { size: 16, pngBuffer: buf16 },
            { size: 32, pngBuffer: buf32 },
        ]);
        assert.equal(ico.length, 6 + 32 + 4 + 5);
        assert.equal(ico.readUInt16LE(4), 2);
        assert.equal(ico.readUInt32LE(18), 38);
        assert.equal(ico.readUInt32LE(34), 42);
    });
});
