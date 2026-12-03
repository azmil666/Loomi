import { Request, Response } from "express";
import {
    allowedCharsets,
    AsciiCharset,
    generateAsciiFromBuffer,
} from "../services/ascii.service";

export async function asciiController(req: Request, res: Response) {
    try {
        if (!req.file) {
            return res.status(400).json({ error: "No image uploaded" });
        }

        const rawWidth = req.body?.width ?? req.query?.width;
        let width = 100;
        if (rawWidth !== undefined && rawWidth !== "") {
            const parsedWidth = Number(rawWidth);
            if (!Number.isFinite(parsedWidth)) {
                return res.status(400).json({ error: "Invalid width value" });
            }
            width = Math.max(40, Math.min(240, Math.round(parsedWidth)));
        }

        const rawCharset = req.body?.charset ?? req.query?.charset;
        let charset: AsciiCharset = "standard";
        if (rawCharset !== undefined && rawCharset !== "") {
            if (
                typeof rawCharset !== "string" ||
                !allowedCharsets.includes(rawCharset as AsciiCharset)
            ) {
                return res.status(400).json({ error: "Invalid charset selected" });
            }
            charset = rawCharset as AsciiCharset;
        }

        const rawInvert = req.body?.invert ?? req.query?.invert;
        let invert = false;
        if (rawInvert !== undefined && rawInvert !== "") {
            if (rawInvert === true || rawInvert === "true") {
                invert = true;
            } else if (rawInvert === false || rawInvert === "false") {
                invert = false;
            } else {
                return res.status(400).json({ error: "Invalid invert value" });
            }
        }

        const rawContrast = req.body?.contrast ?? req.query?.contrast;
        let contrast = 1.0;
        if (rawContrast !== undefined && rawContrast !== "") {
            const parsedContrast = Number(rawContrast);
            if (!Number.isFinite(parsedContrast)) {
                return res.status(400).json({ error: "Invalid contrast value" });
            }
            contrast = Math.max(0.5, Math.min(2.0, parsedContrast));
        }

        const result = await generateAsciiFromBuffer(req.file.buffer, {
            width,
            charset,
            invert,
            contrast,
        });

        return res.json(result);
    } catch (error: any) {
        console.error(error);

        if (error?.message === "Invalid image") {
            return res.status(400).json({ error: "Invalid image file" });
        }

        return res.status(500).json({ error: "ASCII conversion failed" });
    }
}
