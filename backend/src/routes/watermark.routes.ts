import express, { NextFunction, Request, Response } from "express";
import multer from "multer";
import { watermarkController } from "../controllers/watermark.controller";
import { upload } from "../middleware/upload.middleware";

const router = express.Router();

const uploadWatermarkFiles = upload.fields([
    { name: "image", maxCount: 1 },
    { name: "logo", maxCount: 1 },
]);

function handleWatermarkUpload(req: Request, res: Response, next: NextFunction) {
    uploadWatermarkFiles(req, res, (err: unknown) => {
        if (!err) {
            return next();
        }

        if (err instanceof multer.MulterError) {
            if (err.code === "LIMIT_FILE_SIZE") {
                return res.status(413).json({ error: "File must be under 5 MB" });
            }
            return res.status(400).json({ error: err.message });
        }

        return res.status(400).json({ error: "Invalid upload request" });
    });
}

router.post("/", handleWatermarkUpload, watermarkController);

export default router;
