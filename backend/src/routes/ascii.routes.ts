import express, { NextFunction, Request, Response } from "express";
import multer from "multer";
import { asciiController } from "../controllers/ascii.controller";
import { upload } from "../middleware/upload.middleware";

const router = express.Router();

const uploadAsciiImage = upload.single("image");

function handleAsciiUpload(req: Request, res: Response, next: NextFunction) {
    uploadAsciiImage(req, res, (err: unknown) => {
        if (!err) {
            return next();
        }

        if (err instanceof multer.MulterError) {
            if (err.code === "LIMIT_FILE_SIZE") {
                return res.status(413).json({ error: "Image must be under 5 MB" });
            }
            return res.status(400).json({ error: err.message });
        }

        return res.status(400).json({ error: "Invalid upload request" });
    });
}

router.post("/", handleAsciiUpload, asciiController);

export default router;
