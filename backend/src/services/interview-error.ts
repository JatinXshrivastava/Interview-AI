export class InterviewError extends Error {
    constructor(public status: number, message: string) { super(message); this.name = "InterviewError"; }
}
