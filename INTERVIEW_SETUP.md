# Interview AI — resume analysis

## What is implemented

The protected home page has a required job-description box, optional self-description box, and a PDF resume upload. It supports file selection and drag/drop, validates input, shows upload/analysis feedback, preserves inputs after failures, and presents the generated report in three sections:

1. Job compatibility: integer score from 0 to 100, supporting explanation, matched skills and requirements not evidenced in the resume.
2. Resume improvements: prioritized issues, specific suggestions and example rewrites.
3. Interview practice: role-specific and behavioral questions, interviewer intention, and expandable answer guidance.

## Processing order

Authenticated multipart POST /api/interview follows this order:

1. Validate the job description and optional self-description, upload size and type.
2. Check the PDF signature, parse its text and pages using pdf-parse v2, and release the PDF worker.
3. Construct a plain JSON object containing a version, random request ID, timestamp, both descriptions, and resume filename, size, page count, full text and per-page text.
4. Write that object to input.json in a unique interview-ai-* directory under the operating-system temporary directory. Read the file back before invoking the model.
5. Invoke Gemini through LangChain ChatPromptTemplate + ChatGoogleGenerativeAI with structured JSON output. Validate the returned report with Zod, including the 0–100 score constraint.
6. Remove the temporary input.json and its directory after the model call, including normal failure paths.
7. Save the generated report and source descriptions/resume text to the existing MongoDB interview-report collection, and return the report to the frontend.

Temporary snapshots are not exposed by an HTTP route. Reports and their source text continue to be stored in MongoDB, matching the project's existing persistence behavior. Each concurrent request uses its own temporary directory.

## Configuration

Keep your existing backend/.env values:

~~~dotenv
GOOGLE_GENAI_API_KEY=your-existing-gemini-api-key
# Optional override; this default was verified with a live synthetic-data request.
GEMINI_MODEL=gemini-3.5-flash-lite
~~~

GOOGLE_API_KEY is accepted as a fallback when GOOGLE_GENAI_API_KEY is not set. The model is constructed at request time, after environment loading. Keep keys only in the backend environment. Existing authentication still uses MONGO_DB_URI, JWT_SECRET and FRONTEND_URL.

The frontend Vite config proxies /api/interview to http://127.0.0.1:3000 with a longer timeout for analysis. The model call has a 90-second deadline; the client allows 120 seconds and the proxy 125 seconds. Temporary provider failures are retried with bounded exponential backoff. After two provider failures, the third and final attempt uses GEMINI_FALLBACK_MODEL (default gemini-3.1-flash-lite). Set GEMINI_FALLBACK_MODEL=none to keep all attempts on the primary model. All attempts share the original 90-second deadline. Quota, credential, request-configuration and report-validation errors are not automatically retried. Provider quota, configuration, unavailable-model and timeout errors produce readable JSON responses.

For local development, run npm run dev or bun run dev in backend and frontend in separate terminals. Restart both servers after installing the new dependencies or changing backend/environment/proxy configuration. Open http://localhost:5173 and sign in.

## Input limits

- One text-based PDF, up to 3 MB and 20 pages.
- At least 40 extracted text characters, at most 100,000.
- Job description: 30–20,000 characters after trimming.
- Optional self-description: up to 5,000 characters.
- Scanned/image-only, damaged or password-protected PDFs receive an actionable error; OCR is not included.

## Verification completed

- Full frontend npm run build: passed.
- Frontend npm run lint: passed.
- Backend TypeScript diagnostics: zero.
- npm run test:auth: 11 checks passed.
- npm run test:interview: 17 checks passed, including real PDF extraction, invalid/empty PDFs, temporary-file ordering and cleanup, concurrent snapshots, report constraints, authenticated multipart handling, upload limits, persistence shape and provider-failure handling. Provider responses and database writes are mocked in this suite.
- Live Gemini integration: passed using a synthetic candidate; returned score 75, three improvements, three role-specific questions and two behavioral questions. No real user resume was sent for this check.
- Workspace server rendering: passed. Browser visual verification was unavailable because the browser could not reach the local preview server.

The score is a model-generated preparation estimate, not a hiring probability. Suggestions are instructed to use only provided facts and explicit placeholders for missing metrics. The score may vary between requests.

## Implementation references

- [LangChain Google integration](https://reference.langchain.com/javascript/langchain-google-genai/ChatGoogleGenerativeAI)
- [LangChain structured output](https://reference.langchain.com/javascript/langchain-google-genai/ChatGoogleGenerativeAI/withStructuredOutput)
- [Gemini models](https://ai.google.dev/gemini-api/docs/models)
- [pdf-parse](https://github.com/mehmet-kozan/pdf-parse)

## Gemini overload recovery

A live diagnostic reproduced HTTP 503 high-demand responses from gemini-3.5-flash-lite. The updated flow retried that model once, then successfully generated a complete structured report using gemini-3.1-flash-lite. The existing API key was valid and was not changed. Failures are now classified by overload, quota, credentials, model/configuration, timeout, network and invalid-report categories. Backend diagnostics contain request ID, model, attempt and category, without raw provider errors, prompts, responses or API keys.

Run npm run test:ai in backend for 11 recovery/error-classification checks. Restart the backend to activate the updated service.
