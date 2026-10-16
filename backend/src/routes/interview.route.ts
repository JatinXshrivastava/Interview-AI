import express, { type Request, type Response, type NextFunction } from "express";
import multer from "multer";
import { authMiddleware } from "../middlewares/auth.middleware";
import { generateInterviewReport } from "../controller/interview.controller";
import { upload } from "../middlewares/file.middleware";
export const interviewRouter = express.Router();
interviewRouter.post("/", authMiddleware, upload.single("resume"), generateInterviewReport);
interviewRouter.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) { next(error); return; }
    if (error instanceof multer.MulterError) {
        res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({ message: error.code === "LIMIT_FILE_SIZE"
            ? "Choose a PDF smaller than 3 MB." : "Upload one PDF with a job description and an optional self-description." });
        return;
    }
    if (error instanceof Error && error.message === "Only PDF resumes are supported.") {
        res.status(400).json({ message: error.message }); return;
    }
    next(error);
});
