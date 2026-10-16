import type { Request, Response } from "express";
import { aiGenerateInterviewReport } from "../services/ai.service";
import { interviewReportModel } from "../models/interviewReport.model";
import { interviewInputSchema } from "../zod.schema/interviewReport.schema";
import { parseResume } from "../services/resume.service";
import { createInterviewInput, withTemporaryInterviewInput } from "../services/interview-input.service";
import { InterviewError } from "../services/interview-error";
export async function generateInterviewReport(req: Request, res: Response) {
    if (!req.userId) return res.status(401).json({ message: "Please sign in to analyze your resume." });
    const validated = interviewInputSchema.safeParse(req.body);
    if (!validated.success) return res.status(400).json({ message: validated.error.issues[0]?.message || "Check the form and try again." });
    if (!req.file) return res.status(400).json({ message: "Upload a PDF resume to continue." });
    try {
        const resume = await parseResume(req.file);
        const { jobDescription, selfDescription } = validated.data;
        const input = createInterviewInput(jobDescription, selfDescription, resume);
        const analysis = await withTemporaryInterviewInput(input, aiGenerateInterviewReport);
        const interviewReport = await interviewReportModel.create({ user: req.userId, resumeText: resume.text,
            selfDescription, jobDescription, ...analysis });
        return res.status(201).json({ message: "Your analysis is ready.", interviewReport,
            resume: { fileName: resume.fileName, pageCount: resume.pageCount }, requestId: input.requestId });
    } catch (error) {
        if (error instanceof InterviewError) return res.status(error.status).json({ message: error.message });
        console.error("Interview report could not be saved.");
        return res.status(500).json({ message: "We couldn't save your report. Please try again." });
    }
}
