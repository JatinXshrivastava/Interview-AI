
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const { RunnableLambda } = require('@langchain/core/runnables');
const { ChatGoogleGenerativeAI } = require('@langchain/google-genai');
const { interviewRouter } = require('../src/routes/interview.route.ts');
const { interviewReportModel } = require('../src/models/interviewReport.model.ts');
const { tokenBlackListModel } = require('../src/models/tokenBlakclist.model.ts');
const { parseResume } = require('../src/services/resume.service.ts');
const { createInterviewInput, withTemporaryInterviewInput } = require('../src/services/interview-input.service.ts');
const { interviewReportSchemaZod } = require('../src/zod.schema/interviewReport.schema.ts');
function makePdf(text) {
    const content = 'BT /F1 11 Tf 50 740 Td (' + text.replace(/[\\()]/g, '\\$&') + ') Tj ET';
    const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>', '<< /Length ' + Buffer.byteLength(content) + ' >>\nstream\n' + content + '\nendstream', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
    let pdf = '%PDF-1.4\n'; const offsets = [0];
    objects.forEach((value, i) => { offsets.push(Buffer.byteLength(pdf)); pdf += (i + 1) + ' 0 obj\n' + value + '\nendobj\n'; });
    const xref = Buffer.byteLength(pdf);
    pdf += 'xref\n0 6\n0000000000 65535 f \n' + offsets.slice(1).map(offset => String(offset).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    return Buffer.from(pdf);
}
const resumeText = 'Synthetic Candidate - Software Engineer. Skills: TypeScript, React and Node.js. Built a tested task management API. Education: Computer Science degree.';
const pdf = makePdf(resumeText);
const file = { originalname: 'resume.pdf', buffer: pdf, size: pdf.length, mimetype: 'application/pdf' };
const question = { question: 'How would you test the API?', intention: 'Evaluate practical testing skills.', answer: 'Explain unit and integration tests using your actual project.' };
const report = { matchScore: 76, matchSummary: 'React and API experience match. Deployment experience is not evidenced.', matchedSkills: ['React', 'TypeScript'], skillGaps: [{ skill: 'Deployment experience not evidenced', severity: 'medium' }], resumeImprovements: Array.from({ length: 3 }, (_, i) => ({ area: 'Project detail ' + i, priority: 'high', issue: 'Impact is not explained.', suggestion: 'Describe your contribution and verified outcome.', example: 'Built a tested API for [verified use case].' })), technicalQuestions: [question, question, question], behaviouralQuestions: [question, question] };
async function temporaryFiles() {
    const paths = [];
    for (const name of await fs.readdir(tmpdir())) if (name.startsWith('interview-ai-')) {
        const path = join(tmpdir(), name, 'input.json');
        try { paths.push({ path, data: JSON.parse(await fs.readFile(path, 'utf8')) }); } catch { /* unrelated concurrent or already cleaned request */ }
    }
    return paths;
}
let count = 0;
async function check(name, action) { await action(); count++; console.log('PASS ' + name); }
let server;
const originalStructured = ChatGoogleGenerativeAI.prototype.withStructuredOutput;
const originalCreate = interviewReportModel.create;
const originalBlacklist = tokenBlackListModel.findOne;
(async () => {
    await check('PDF is parsed to a plain JSON-compatible object with pages', async () => {
        const parsed = await parseResume(file); assert.equal(parsed.pageCount, 1); assert.ok(parsed.text.includes('Synthetic Candidate')); assert.equal(parsed.pages[0].page, 1); assert.deepEqual(JSON.parse(JSON.stringify(parsed)), parsed);
    });
    await check('Invalid PDF content is rejected', async () => { await assert.rejects(parseResume({ ...file, buffer: Buffer.from('not a pdf') }), error => error.status === 400); });
    await check('Scanned or empty PDF text is rejected without contacting the model', async () => { const empty = makePdf(''); await assert.rejects(parseResume({ ...file, buffer: empty, size: empty.length }), error => error.status === 422); });
    const input = createInterviewInput('A role needing React, TypeScript, Node.js and API testing.', '', await parseResume(file));
    await check('Temporary JSON exists before analysis, and is removed on success', async () => {
        let savedPath; const value = await withTemporaryInterviewInput(input, async saved => { const entries = await temporaryFiles(); const entry = entries.find(item => item.data.requestId === saved.requestId); assert.ok(entry); savedPath = entry.path; assert.deepEqual(saved, input); return 42; }); assert.equal(value, 42); await assert.rejects(fs.access(savedPath));
    });
    await check('Temporary JSON is removed after model failure', async () => {
        let savedPath; await assert.rejects(withTemporaryInterviewInput(input, async saved => { savedPath = (await temporaryFiles()).find(item => item.data.requestId === saved.requestId).path; throw Error('simulated model failure'); })); await assert.rejects(fs.access(savedPath));
    });
    await check('Concurrent requests get separate input snapshots', async () => {
        const other = createInterviewInput('A different job requiring Python and SQL skills.', 'Optional context.', input.resume);
        await Promise.all([input, other].map(item => withTemporaryInterviewInput(item, async saved => { assert.equal(saved.jobDescription, item.jobDescription); const snapshots = await temporaryFiles(); assert.ok(snapshots.some(snapshot => snapshot.data.requestId === item.requestId)); })));
    });
    await check('Analysis schema rejects out-of-range scores and incomplete reports', () => { assert.equal(interviewReportSchemaZod.safeParse({ ...report, matchScore: 101 }).success, false); assert.equal(interviewReportSchemaZod.safeParse({ matchScore: 50 }).success, false); });
    process.env.JWT_SECRET = 'interview-tests-only'; process.env.GOOGLE_GENAI_API_KEY = 'synthetic-test-key';
    tokenBlackListModel.findOne = async () => null;
    let modelCalls = 0; let shouldFail = false; let failureStatus = 429; let expectedSelf = "";
    ChatGoogleGenerativeAI.prototype.withStructuredOutput = function (_schema, options) {
        assert.equal(options.method, 'jsonSchema');
        return RunnableLambda.from(async prompt => {
            modelCalls++; const messages = prompt.toChatMessages(); const jsonText = String(messages.at(-1).content).split('\n').slice(1).join('\n'); const saved = JSON.parse(jsonText);
            assert.ok(saved.resume.text.includes('Synthetic Candidate')); assert.ok(saved.resume.pages.length); assert.equal(saved.selfDescription, expectedSelf);
            const snapshot = (await temporaryFiles()).find(entry => entry.data.requestId === saved.requestId); assert.ok(snapshot, 'Input snapshot must exist before model invocation'); assert.deepEqual(snapshot.data, saved);
            if (shouldFail) throw Object.assign(Error('rate limited'), { status: failureStatus });
            return report;
        });
    };
    let persisted;
    interviewReportModel.create = async data => { persisted = data; const document = new interviewReportModel(data); await document.validate(); return document; };
    const app = express(); app.use(express.json()); app.use(cookieParser()); app.use('/api/interview', interviewRouter);
    server = await new Promise(resolve => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); });
    const url = 'http://127.0.0.1:' + server.address().port + '/api/interview';
    const token = jwt.sign({ id: '000000000000000000000001', username: 'testuser' }, process.env.JWT_SECRET);
    async function send(options = {}) {
        const form = new FormData(); form.append('jobDescription', options.job === undefined ? input.jobDescription : options.job);
        if (options.self !== undefined) form.append('selfDescription', options.self);
        if (!options.noFile) form.append('resume', new Blob([options.data || pdf], { type: options.type || 'application/pdf' }), options.name || 'resume.pdf');
        return fetch(url, { method: 'POST', body: form, headers: options.anonymous ? {} : { Cookie: 'token=' + token } });
    }
    await check('Unauthenticated uploads are rejected before model work', async () => { const res = await send({ anonymous: true }); assert.equal(res.status, 401); assert.equal(modelCalls, 0); });
    await check('Job description is required and validated', async () => { const res = await send({ job: ' ' }); assert.equal(res.status, 400); assert.equal(modelCalls, 0); });
    await check('A resume is required', async () => { const res = await send({ noFile: true }); assert.equal(res.status, 400); assert.equal(modelCalls, 0); });
    await check('Non-PDF uploads return a readable error', async () => { const res = await send({ name: 'resume.txt', type: 'text/plain' }); assert.equal(res.status, 400); assert.ok((await res.json()).message.includes('PDF')); });
    await check('Oversized uploads are rejected before parsing or AI', async () => { const res = await send({ data: Buffer.alloc(3 * 1024 * 1024 + 1) }); assert.equal(res.status, 413); assert.equal(modelCalls, 0); });
    await check('Full multipart pipeline works with optional self-description omitted', async () => {
        const res = await send(); assert.equal(res.status, 201); const body = await res.json(); assert.equal(body.interviewReport.matchScore, 76); assert.equal(body.interviewReport.resumeImprovements.length, 3); assert.equal(body.interviewReport.technicalQuestions.length, 3); assert.equal(persisted.user, '000000000000000000000001'); assert.equal(persisted.selfDescription, ''); assert.ok(persisted.resumeText.includes('Synthetic Candidate')); assert.equal(body.resume.pageCount, 1); assert.equal(body.requestId.length, 36); assert.ok(!(await temporaryFiles()).some(entry => entry.data.requestId === body.requestId));
    });
    await check('Browser form succeeds when self-description is sent as an empty field', async () => {
        expectedSelf = ''; const res = await send({ self: '' });
        assert.equal(res.status, 201, JSON.stringify(await res.json()));
        assert.equal(persisted.selfDescription, '');
    });
    await check('Browser form succeeds with all three inputs populated', async () => {
        expectedSelf = 'I enjoy building accessible interfaces and reliable APIs.';
        const res = await send({ self: expectedSelf });
        assert.equal(res.status, 201, JSON.stringify(await res.json()));
        assert.equal(persisted.selfDescription, expectedSelf); expectedSelf = '';
    });
    await check('Model quota errors return JSON without persisting a report', async () => { shouldFail = true; persisted = undefined; const res = await send(); assert.equal(res.status, 429); assert.ok((await res.json()).message.includes('quota')); assert.equal(persisted, undefined); });
    await check('Persistent Gemini overload reaches the browser as a specific 503 error', async () => {
        shouldFail = true; failureStatus = 503; persisted = undefined; const previousCalls = modelCalls;
        const res = await send(); assert.equal(res.status, 503); const body = await res.json();
        assert.ok(body.message.includes('high demand')); assert.equal(modelCalls - previousCalls, 3);
        assert.equal(persisted, undefined);
    });
    console.log(count + ' interview pipeline checks passed. Provider and database writes were mocked.');
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
    ChatGoogleGenerativeAI.prototype.withStructuredOutput = originalStructured;
    interviewReportModel.create = originalCreate; tokenBlackListModel.findOne = originalBlacklist;
    if (server) await new Promise(resolve => server.close(resolve));
});
