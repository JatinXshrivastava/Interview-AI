import { z } from "zod";
const question = z.object({
    question: z.string().min(1).max(1000),
    intention: z.string().min(1).max(1000),
    answer: z.string().min(1).max(2500),
});
export const interviewInputSchema = z.object({
    jobDescription: z.string().trim().min(30, "Add a job description with at least 30 characters.").max(20000, "Keep the job description under 20,000 characters."),
    selfDescription: z.string().trim().max(5000, "Keep your self-description under 5,000 characters.").optional().default(""),
});
export const interviewReportSchemaZod = z.object({
    matchScore: z.number().int().min(0).max(100).describe("Evidence-based job compatibility score, from 0 to 100; not a hiring probability."),
    matchSummary: z.string().min(1).max(2500).describe("Explain the score using job requirements and evidence from the resume. Mention uncertainty."),
    matchedSkills: z.array(z.string().min(1).max(200)).max(12),
    skillGaps: z.array(z.object({ skill: z.string().min(1).max(300), severity: z.enum(["low", "medium", "high"]) })).max(10),
    resumeImprovements: z.array(z.object({
        area: z.string().min(1).max(200),
        priority: z.enum(["low", "medium", "high"]),
        issue: z.string().min(1).max(1000),
        suggestion: z.string().min(1).max(1500),
        example: z.string().min(1).max(1500).describe("A suggested rewrite grounded in the resume, with explicit placeholders for facts not provided."),
    })).min(3).max(6),
    technicalQuestions: z.array(question).min(3).max(6).describe("Practical, role-specific interview questions based on the job and resume."),
    behaviouralQuestions: z.array(question).min(2).max(4),
});
export type InterviewAnalysis = z.infer<typeof interviewReportSchemaZod>;
