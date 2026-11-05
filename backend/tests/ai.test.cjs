
const assert = require('node:assert/strict');
const { RunnableLambda } = require('@langchain/core/runnables');
const { ChatGoogleGenerativeAI } = require('@langchain/google-genai');
const { aiGenerateInterviewReport } = require('../src/services/ai.service.ts');
const { classifyAIError } = require('../src/services/ai-failure.ts');
const originalStructured = ChatGoogleGenerativeAI.prototype.withStructuredOutput;
const originalLog = { info: console.info, warn: console.warn, error: console.error };
const events = [];
for (const level of ['info', 'warn', 'error']) console[level] = (...args) => events.push(args);
process.env.GOOGLE_GENAI_API_KEY = 'test-secret-never-log';
process.env.GEMINI_MODEL = 'primary-test-model';
process.env.GEMINI_FALLBACK_MODEL = 'fallback-test-model';
const question = { question: 'Explain your approach.', intention: 'Assess skills.', answer: 'Use evidence from your project.' };
const report = { matchScore: 70, matchSummary: 'Some relevant evidence.', matchedSkills: ['Testing'], skillGaps: [], resumeImprovements: Array.from({ length: 3 }, () => ({ area: 'Projects', priority: 'medium', issue: 'Unclear outcome.', suggestion: 'Explain the outcome.', example: 'Built [verified feature].' })), technicalQuestions: [question, question, question], behaviouralQuestions: [question, question] };
const input = { requestId: 'test-request', version: 1, createdAt: '2026-11-05', jobDescription: 'A synthetic role requiring software testing.', selfDescription: '', resume: { text: 'private-resume-marker', pages: [], fileName: 'test.pdf', sizeBytes: 100, pageCount: 1 } };
let count = 0;
async function check(name, fn) { await fn(); count++; originalLog.info('PASS ' + name); }
function mock(attempt) {
    const models = [];
    ChatGoogleGenerativeAI.prototype.withStructuredOutput = function () { const model = this.model; models.push(model); return RunnableLambda.from(() => attempt(models.length, model)); };
    return models;
}
(async () => {
    await check('Provider 503 is classified as retryable overload', () => { const f = classifyAIError({ status: 503, message: 'High demand' }); assert.equal(f.category, 'overloaded'); assert.equal(f.status, 503); assert.equal(f.retryable, true); });
    await check('Nested provider status is preserved', () => { assert.equal(classifyAIError({ cause: { response: { status: 503 } } }).category, 'overloaded'); });
    await check('Quota and credentials are not retried', () => { for (const status of [429, 401, 403]) assert.equal(classifyAIError({ status }).retryable, false); assert.equal(classifyAIError({ status: 400, message: 'API key not valid' }).category, 'credentials'); });
    await check('Validation, timeout and network failures remain distinct', () => { assert.equal(classifyAIError({ name: 'ZodError' }).category, 'invalid_report'); assert.equal(classifyAIError({ name: 'AbortError' }).status, 504); assert.equal(classifyAIError({ cause: { code: 'ECONNRESET' } }).category, 'network'); });
    await check('Temporary overload retries the primary and recovers', async () => { const models = mock(n => { if (n === 1) throw Object.assign(Error('High demand'), { status: 503 }); return report; }); const value = await aiGenerateInterviewReport(input); assert.equal(value.matchScore, 70); assert.deepEqual(models, ['primary-test-model', 'primary-test-model']); });
    await check('Persistent overload switches to configured Gemini fallback', async () => { const models = mock(n => { if (n < 3) throw Object.assign(Error('High demand'), { status: 503 }); return report; }); assert.equal((await aiGenerateInterviewReport(input)).matchScore, 70); assert.deepEqual(models, ['primary-test-model', 'primary-test-model', 'fallback-test-model']); });
    await check('Exhausted retries return a specific overload error', async () => { const models = mock(() => { throw Object.assign(Error('High demand'), { status: 503 }); }); await assert.rejects(aiGenerateInterviewReport(input), e => e.status === 503 && /high demand/.test(e.message)); assert.equal(models.length, 3); });
    await check('Quota failure does not retry or switch models', async () => { const models = mock(() => { throw Object.assign(Error('Quota'), { status: 429 }); }); await assert.rejects(aiGenerateInterviewReport(input), e => e.status === 429); assert.equal(models.length, 1); });
    await check('Invalid key and configuration failures are actionable', async () => { for (const failure of [{ status: 400, message: 'API key not valid' }, { status: 404, message: 'Model not found' }, { status: 400, message: 'Invalid schema' }]) { const models = mock(() => { throw Object.assign(Error(failure.message), { status: failure.status }); }); await assert.rejects(aiGenerateInterviewReport(input), e => e.status === 503); assert.equal(models.length, 1); } });
    await check('Invalid reports are rejected without inventing fallback results', async () => { const models = mock(() => ({ ...report, matchScore: 150 })); await assert.rejects(aiGenerateInterviewReport(input), e => e.status === 502 && /invalid report/.test(e.message)); assert.equal(models.length, 1); });
    await check('Diagnostics never include raw SDK errors, secrets or resume data', async () => { mock(() => { throw Object.assign(Error('API key not valid: test-secret-never-log private-resume-marker'), { status: 400 }); }); await assert.rejects(aiGenerateInterviewReport(input)); const logged = JSON.stringify(events); assert.ok(!logged.includes('test-secret-never-log')); assert.ok(!logged.includes('private-resume-marker')); assert.ok(logged.includes('test-request')); });
    originalLog.info(count + ' Gemini recovery and error-classification checks passed. No external API calls.');
})().catch(error => { originalLog.error(error); process.exitCode = 1; }).finally(() => { ChatGoogleGenerativeAI.prototype.withStructuredOutput = originalStructured; Object.assign(console, originalLog); });
