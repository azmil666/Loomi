import { NextFunction, Request, Response, Router } from "express";
import multer from "multer";
import { bulkProcess } from "../controllers/bulk.controller";

const router = Router();

export const MAX_BULK_FILES = 20;
export const MAX_BULK_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const storage = multer.memoryStorage();

const upload = multer({
    storage,
    limits: {
        fileSize: MAX_BULK_FILE_SIZE_BYTES,
        files: MAX_BULK_FILES,
    },
});

const uploadBulkImages = upload.array("images", MAX_BULK_FILES);

function handleBulkUpload(req: Request, res: Response, next: NextFunction) {
    uploadBulkImages(req, res, (err: unknown) => {
        if (!err) {
            return next();
        }

        if (err instanceof multer.MulterError) {
            if (err.code === "LIMIT_FILE_SIZE") {
                return res
                    .status(413)
                    .json({ error: "Each image must be under 10 MB" });
            }
            if (
                err.code === "LIMIT_FILE_COUNT" ||
                err.code === "LIMIT_UNEXPECTED_FILE"
            ) {
                return res.status(400).json({
                    error: `Maximum ${MAX_BULK_FILES} images allowed per batch`,
                });
            }
            return res.status(400).json({ error: err.message });
        }

        return res.status(400).json({ error: "Invalid upload request" });
    });
}

router.post("/", handleBulkUpload, bulkProcess);

export default router;
