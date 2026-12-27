import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import http from "node:http";
import { PassThrough } from "node:stream";
import { after, before, describe, it } from "node:test";
import zlib from "node:zlib";
import express from "express";
import sharp from "sharp";
import app from "../src/app";
import {
    buildUniqueZipFilename,
    createBulkProcessor,
} from "../src/controllers/bulk.controller";

interface ZipEntry {
    name: string;
    data: Buffer;
}

/**
 * Minimal ZIP parser reading the Central Directory + Local File Headers.
 */
function parseZipEntries(zipBuf: Buffer): ZipEntry[] {
    // Find End of Central Directory (PK\x05\x06)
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

async function postBulk(
    baseUrl: string,
    query: string,
    files: Array<{ name: string; buffer: Buffer; type: string }>
): Promise<{
    status: number;
    contentType: string | null;
    disposition: string | null;
    body: Buffer;
}> {
    const form = new FormData();
    for (const f of files) {
        form.append(
            "images",
            new Blob([new Uint8Array(f.buffer)], { type: f.type }),
            f.name
        );
    }

    const res = await fetch(`${baseUrl}/api/bulk${query}`, {
        method: "POST",
        body: form,
    });

    return {
        status: res.status,
        contentType: res.headers.get("content-type"),
        disposition: res.headers.get("content-disposition"),
        body: Buffer.from(await res.arrayBuffer()),
    };
}

describe("Bulk Tool API (/api/bulk)", () => {
    let server: http.Server;
    let baseUrl: string;
    let png100: Buffer;
    let jpeg100: Buffer;

    before(async () => {
        png100 = await sharp({
            create: {
                width: 100,
                height: 100,
                channels: 4,
                background: { r: 50, g: 150, b: 220, alpha: 1 },
            },
        })
            .png()
            .toBuffer();

        jpeg100 = await sharp({
            create: {
                width: 100,
                height: 100,
                channels: 3,
                background: { r: 220, g: 80, b: 60 },
            },
        })
            .jpeg()
            .toBuffer();

        server = http.createServer(app);
        await new Promise<void>((resolve) =>
            server.listen(0, "127.0.0.1", resolve)
        );
        const addr = server.address();
        if (!addr || typeof addr === "string") {
            throw new Error("Invalid test server address");
        }
        baseUrl = `http://127.0.0.1:${addr.port}`;
    });

    after(async () => {
        await new Promise<void>((resolve) => server.close(() => resolve()));
    });

    describe("Filename helper", () => {
        it("preserves multi-dot stems, sanitizes traversal, and deduplicates", () => {
            const used = new Set<string>();
            assert.equal(
                buildUniqueZipFilename(
                    "Screenshot 2026.12.27 at 11.20.01.png",
                    "webp",
                    used
                ),
                "Screenshot 2026.12.27 at 11.20.01.webp"
            );
            assert.equal(
                buildUniqueZipFilename("../../evil.png", "jpeg", used),
                "evil.jpg"
            );
            assert.equal(
                buildUniqueZipFilename("evil.jpg", "jpeg", used),
                "evil (1).jpg"
            );
        });
    });

    describe("Bulk conversion", () => {
        it("converts 7 uniquely named PNG files to 7 WebP files in the ZIP", async () => {
            const files = Array.from({ length: 7 }, (_, i) => ({
                name: `image-${i + 1}.png`,
                buffer: png100,
                type: "image/png",
            }));

            const res = await postBulk(
                baseUrl,
                "?operation=convert&format=webp",
                files
            );
            assert.equal(res.status, 200);
            assert.match(res.contentType ?? "", /application\/zip/);
            assert.match(res.disposition ?? "", /loomi-bulk-output\.zip/);

            const entries = parseZipEntries(res.body);
            assert.equal(entries.length, 7);

            for (let i = 0; i < 7; i++) {
                assert.equal(entries[i].name, `image-${i + 1}.webp`);
                const meta = await sharp(entries[i].data).metadata();
                assert.equal(meta.format, "webp");
            }
        });

        it("retains all outputs when multiple files have identical basenames", async () => {
            const files = [
                { name: "photo.png", buffer: png100, type: "image/png" },
                { name: "photo.jpg", buffer: jpeg100, type: "image/jpeg" },
                { name: "photo.png", buffer: png100, type: "image/png" },
            ];

            const res = await postBulk(
                baseUrl,
                "?operation=convert&format=webp",
                files
            );
            assert.equal(res.status, 200);

            const entries = parseZipEntries(res.body);
            assert.equal(entries.length, 3);
            assert.deepEqual(
                entries.map((e) => e.name),
                ["photo.webp", "photo (1).webp", "photo (2).webp"]
            );
            for (const entry of entries) {
                const meta = await sharp(entry.data).metadata();
                assert.equal(meta.format, "webp");
            }
        });

        it("preserves multi-dot filenames (e.g. macOS screenshots) without collapsing", async () => {
            const files = Array.from({ length: 7 }, (_, i) => ({
                name: `Screenshot 2026-12-27 at 11.20.0${i + 1}.png`,
                buffer: png100,
                type: "image/png",
            }));

            const res = await postBulk(
                baseUrl,
                "?operation=convert&format=webp",
                files
            );
            assert.equal(res.status, 200);

            const entries = parseZipEntries(res.body);
            assert.equal(entries.length, 7);
            assert.equal(
                entries[0].name,
                "Screenshot 2026-12-27 at 11.20.01.webp"
            );
            assert.equal(
                entries[6].name,
                "Screenshot 2026-12-27 at 11.20.07.webp"
            );
        });

        it("converts mixed PNG and JPEG inputs to JPEG (.jpg)", async () => {
            const files = [
                { name: "one.png", buffer: png100, type: "image/png" },
                { name: "two.jpeg", buffer: jpeg100, type: "image/jpeg" },
            ];

            const res = await postBulk(
                baseUrl,
                "?operation=convert&format=jpeg",
                files
            );
            assert.equal(res.status, 200);

            const entries = parseZipEntries(res.body);
            assert.equal(entries.length, 2);
            assert.deepEqual(
                entries.map((e) => e.name),
                ["one.jpg", "two.jpg"]
            );
            for (const entry of entries) {
                const meta = await sharp(entry.data).metadata();
                assert.equal(meta.format, "jpeg");
            }
        });

        it("rejects a batch containing a corrupt image among valid images", async () => {
            const files = [
                { name: "valid.png", buffer: png100, type: "image/png" },
                {
                    name: "corrupt.png",
                    buffer: Buffer.from("not-an-image"),
                    type: "image/png",
                },
            ];

            const res = await postBulk(
                baseUrl,
                "?operation=convert&format=webp",
                files
            );
            assert.equal(res.status, 400);
            const json = JSON.parse(res.body.toString("utf8"));
            assert.match(json.error, /corrupt\.png/i);
        });
    });

    describe("Bulk resizing", () => {
        it("applies default 800x600 fit:inside without enlargement across landscape, portrait, square, and small images", async () => {
            const landscape = await sharp({
                create: {
                    width: 1600,
                    height: 1200,
                    channels: 3,
                    background: { r: 10, g: 20, b: 30 },
                },
            })
                .png()
                .toBuffer();

            const portrait = await sharp({
                create: {
                    width: 1200,
                    height: 1600,
                    channels: 3,
                    background: { r: 20, g: 30, b: 40 },
                },
            })
                .png()
                .toBuffer();

            const square = await sharp({
                create: {
                    width: 1200,
                    height: 1200,
                    channels: 3,
                    background: { r: 30, g: 40, b: 50 },
                },
            })
                .png()
                .toBuffer();

            const small = await sharp({
                create: {
                    width: 400,
                    height: 300,
                    channels: 3,
                    background: { r: 40, g: 50, b: 60 },
                },
            })
                .png()
                .toBuffer();

            const res = await postBulk(baseUrl, "?operation=resize", [
                { name: "landscape.png", buffer: landscape, type: "image/png" },
                { name: "portrait.png", buffer: portrait, type: "image/png" },
                { name: "square.png", buffer: square, type: "image/png" },
                { name: "small.png", buffer: small, type: "image/png" },
            ]);

            assert.equal(res.status, 200);
            const entries = parseZipEntries(res.body);
            assert.equal(entries.length, 4);

            const m0 = await sharp(entries[0].data).metadata();
            assert.equal(m0.width, 800);
            assert.equal(m0.height, 600);

            const m1 = await sharp(entries[1].data).metadata();
            assert.equal(m1.width, 450);
            assert.equal(m1.height, 600);

            const m2 = await sharp(entries[2].data).metadata();
            assert.equal(m2.width, 600);
            assert.equal(m2.height, 600);

            const m3 = await sharp(entries[3].data).metadata();
            assert.equal(m3.width, 400);
            assert.equal(m3.height, 300);
        });

        it("rejects invalid dimensions (0, negative, float)", async () => {
            for (const q of [
                "?operation=resize&width=800&height=0",
                "?operation=resize&width=-10&height=600",
                "?operation=resize&width=800.5&height=600",
            ]) {
                const res = await postBulk(baseUrl, q, [
                    { name: "a.png", buffer: png100, type: "image/png" },
                ]);
                assert.equal(res.status, 400, `Expected 400 for ${q}`);
            }
        });
    });

    describe("Bulk compress & stripMetadata", () => {
        it("compresses with matching .jpg extension", async () => {
            const res = await postBulk(
                baseUrl,
                "?operation=compress&format=jpeg&quality=75",
                [{ name: "photo.png", buffer: png100, type: "image/png" }]
            );
            assert.equal(res.status, 200);
            const entries = parseZipEntries(res.body);
            assert.equal(entries.length, 1);
            assert.equal(entries[0].name, "photo.jpg");
            const meta = await sharp(entries[0].data).metadata();
            assert.equal(meta.format, "jpeg");
        });

        it("strips metadata while retaining all files", async () => {
            const res = await postBulk(baseUrl, "?operation=stripMetadata", [
                { name: "one.jpg", buffer: jpeg100, type: "image/jpeg" },
                { name: "two.png", buffer: png100, type: "image/png" },
            ]);
            assert.equal(res.status, 200);
            const entries = parseZipEntries(res.body);
            assert.equal(entries.length, 2);
            assert.deepEqual(
                entries.map((e) => e.name),
                ["one.jpg", "two.png"]
            );
        });
    });

    describe("Error handling & limits", () => {
        it("rejects invalid operation, invalid quality, unsupported format, and empty upload", async () => {
            const cases: Array<{ q: string; files: Array<{ name: string; buffer: Buffer; type: string }> }> = [
                {
                    q: "?operation=unknown",
                    files: [{ name: "a.png", buffer: png100, type: "image/png" }],
                },
                {
                    q: "?operation=compress&quality=150",
                    files: [{ name: "a.png", buffer: png100, type: "image/png" }],
                },
                {
                    q: "?operation=compress&quality=0",
                    files: [{ name: "a.png", buffer: png100, type: "image/png" }],
                },
                {
                    q: "?operation=convert&format=bmp",
                    files: [{ name: "a.png", buffer: png100, type: "image/png" }],
                },
                {
                    q: "?operation=convert&format=webp",
                    files: [],
                },
            ];

            for (const c of cases) {
                const res = await postBulk(baseUrl, c.q, c.files);
                assert.equal(res.status, 400, `Expected 400 for ${c.q}`);
                const json = JSON.parse(res.body.toString("utf8"));
                assert.ok(typeof json.error === "string" && json.error.length > 0);
            }
        });

        it("rejects >10MB file with 413 JSON", async () => {
            const big = Buffer.alloc(10 * 1024 * 1024 + 1024, 0);
            const res = await postBulk(
                baseUrl,
                "?operation=convert&format=webp",
                [{ name: "huge.png", buffer: big, type: "image/png" }]
            );
            assert.equal(res.status, 413);
            const json = JSON.parse(res.body.toString("utf8"));
            assert.match(json.error, /10 MB/i);
        });

        it("rejects >20 files with 400 JSON", async () => {
            const files = Array.from({ length: 21 }, (_, i) => ({
                name: `f${i + 1}.png`,
                buffer: png100,
                type: "image/png",
            }));
            const res = await postBulk(
                baseUrl,
                "?operation=convert&format=webp",
                files
            );
            assert.equal(res.status, 400);
        });

        it("handles ZIP generation failure without throwing uncaught error", async () => {
            class FailingArchive extends EventEmitter {
                pipe(dest: NodeJS.WritableStream) {
                    return dest;
                }
                append() {}
                abort() {}
                async finalize() {
                    this.emit("error", new Error("Simulated archiver failure"));
                }
            }

            const testApp = express();
            testApp.post("/test-bulk", (req, res) => {
                req.files = [
                    {
                        originalname: "a.png",
                        buffer: png100,
                    } as Express.Multer.File,
                ];
                const handler = createBulkProcessor(
                    () => new FailingArchive() as unknown as ReturnType<Parameters<typeof createBulkProcessor>[0] & ((...args: never[]) => never)>
                );
                void handler(req, res);
            });

            const failServer = http.createServer(testApp);
            await new Promise<void>((resolve) =>
                failServer.listen(0, "127.0.0.1", resolve)
            );
            const addr = failServer.address();
            if (!addr || typeof addr === "string") throw new Error("Bad addr");

            try {
                const res = await fetch(
                    `http://127.0.0.1:${addr.port}/test-bulk?operation=convert&format=webp`,
                    { method: "POST" }
                );
                assert.equal(res.status, 500);
                const json = (await res.json()) as { error: string };
                assert.equal(json.error, "Bulk processing failed");
            } finally {
                await new Promise<void>((resolve) =>
                    failServer.close(() => resolve())
                );
            }
        });

        it("handles client disconnect during processing cleanly", async () => {
            const controller = new AbortController();
            const form = new FormData();
            for (let i = 0; i < 5; i++) {
                form.append(
                    "images",
                    new Blob([new Uint8Array(png100)], { type: "image/png" }),
                    `d${i}.png`
                );
            }

            const promise = fetch(`${baseUrl}/api/bulk?operation=convert&format=webp`, {
                method: "POST",
                body: form,
                signal: controller.signal,
            });
            setTimeout(() => controller.abort(), 5);

            await assert.rejects(promise, (err: Error) => err.name === "AbortError");
            // Ensure server remains healthy afterwards
            const health = await fetch(`${baseUrl}/`);
            assert.equal(health.status, 200);
            void PassThrough;
        });
    });
});
