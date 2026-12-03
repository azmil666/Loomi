import { Router } from "express";
import { upload } from "../middleware/upload.middleware";
import { handleFilter } from "../controllers/filter.controller";

const router = Router();

router.post("/", upload.single("image"), handleFilter);

export default router;
