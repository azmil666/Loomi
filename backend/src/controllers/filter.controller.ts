import { Request, Response } from "express";
import { applyImageFilter } from "../services/filter.service";

export const handleFilter = async (
    req: Request,
    res: Response
): Promise<void> => {
    try {
        if (!req.file) {
            res.status(400).json({ error: "No file uploaded" });
            return;
        }

        const { filter } = req.body;

        if (!filter || typeof filter !== "string") {
            res.status(400).json({ error: "Filter is required" });
            return;
        }

        const filteredBuffer = await applyImageFilter(req.file.buffer, filter);

        res.set({
            "Content-Type": "image/png",
            "Content-Disposition": "attachment; filename=filtered.png",
        });

        res.send(filteredBuffer);
    } catch (error: any) {
        if (error.message === "Invalid filter selected") {
            res.status(400).json({ error: error.message });
            return;
        }

        console.error(error);
        res.status(500).json({ error: "Image filtering failed" });
    }
};
