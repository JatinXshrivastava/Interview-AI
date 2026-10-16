import { PDFParse } from "pdf-parse";
import { InterviewError } from "./interview-error";
export const MAX_RESUME_BYTES = 3 * 1024 * 1024;
export type ParsedResume = { fileName: string; sizeBytes: number; pageCount: number; text: string; pages: { page: number; text: string }[] };
export async function parseResume(file: Express.Multer.File): Promise<ParsedResume> {
    if (file.size > MAX_RESUME_BYTES) throw new InterviewError(413, "Choose a PDF smaller than 3 MB.");
    if (!file.buffer.subarray(0, 1024).includes(Buffer.from("%PDF-"))) throw new InterviewError(400, "This file is not a valid PDF. Please upload a PDF resume.");
    const parser = new PDFParse({ data: new Uint8Array(file.buffer) });
    try {
        const info = await parser.getInfo();
        if (info.total > 20) throw new InterviewError(400, "Please upload a resume with 20 pages or fewer.");
        const result = await parser.getText();
        const text = result.text.replace(/\u0000/g, "").trim();
        if (text.length < 40) throw new InterviewError(422, "We couldn't read enough text from this PDF. Upload a text-based resume; scanned images need OCR first.");
        if (text.length > 100000) throw new InterviewError(400, "This resume contains too much text. Please upload a shorter version.");
        return { fileName: file.originalname, sizeBytes: file.size, pageCount: result.total, text,
            pages: result.pages.map(page => ({ page: page.num, text: page.text.trim() })) };
    } catch (error) {
        if (error instanceof InterviewError) throw error;
        throw new InterviewError(422, "We couldn't read this PDF. Check that it isn't damaged or password-protected, then try again.");
    } finally { await parser.destroy(); }
}
