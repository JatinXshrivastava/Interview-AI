import axios from "axios";
export type PracticeQuestion = { question: string; intention: string; answer: string };
export type InterviewReport = {
    _id: string; matchScore: number; matchSummary: string; matchedSkills: string[];
    skillGaps: { skill: string; severity: "low" | "medium" | "high" }[];
    resumeImprovements: { area: string; priority: "low" | "medium" | "high"; issue: string; suggestion: string; example: string }[];
    technicalQuestions: PracticeQuestion[]; behaviouralQuestions: PracticeQuestion[];
};
export type AnalysisResponse = { interviewReport: InterviewReport; resume: { fileName: string; pageCount: number }; requestId: string };
const api = axios.create({ baseURL: (import.meta.env.VITE_API_URL || "").replace(/\/$/, ""), withCredentials: true, timeout: 120000 });
export async function analyzeApplication(data: { jobDescription: string; selfDescription: string; resume: File }, onUpload: (percent: number) => void): Promise<AnalysisResponse> {
    const form = new FormData();
    form.append("jobDescription", data.jobDescription.trim());
    form.append("selfDescription", data.selfDescription.trim());
    form.append("resume", data.resume);
    return (await api.post("/api/interview", form, { onUploadProgress: event => {
        if (event.total) onUpload(Math.round(event.loaded / event.total * 100));
    } })).data;
}
export function analysisError(error: unknown): string {
    if (axios.isAxiosError(error)) {
        if (error.response?.status === 401) return "Your session has expired. Sign in again before starting your analysis.";
        if (typeof error.response?.data?.message === "string") return error.response.data.message;
        if (error.code === "ECONNABORTED") return "The analysis timed out. Please try again; your inputs are still here.";
        if (!error.response || error.response.status === 502 || error.response.status === 504) return "We couldn't reach the analysis service. Please try again in a moment.";
    }
    return "Something went wrong with your analysis. Your inputs are still here, so you can try again.";
}
