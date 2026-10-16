import { mkdtemp, writeFile, readFile, rm, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import type { ParsedResume } from "./resume.service";
export type InterviewInput = { version: 1; requestId: string; createdAt: string; jobDescription: string; selfDescription: string; resume: ParsedResume };
export function createInterviewInput(jobDescription: string, selfDescription: string, resume: ParsedResume): InterviewInput {
    return { version: 1, requestId: randomUUID(), createdAt: new Date().toISOString(), jobDescription, selfDescription, resume };
}
export async function withTemporaryInterviewInput<T>(input: InterviewInput, analyze: (saved: InterviewInput) => Promise<T>): Promise<T> {
    const directory = await mkdtemp(join(tmpdir(), "interview-ai-"));
    const filePath = join(directory, "input.json");
    try {
        await writeFile(filePath, JSON.stringify(input, null, 2), { encoding: "utf8", mode: 0o600, flag: "wx" });
        // The model receives the exact JSON snapshot saved to disk, rather than a separate in-memory copy.
        const saved = JSON.parse(await readFile(filePath, "utf8")) as InterviewInput;
        return await analyze(saved);
    } finally {
        await rm(filePath, { force: true });
        await rmdir(directory);
    }
}
