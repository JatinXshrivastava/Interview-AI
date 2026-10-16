import { useState } from "react";
import { ArrowUpRight, Check, ChevronDown, CircleHelp, FileCheck2, Sparkles, Target } from "lucide-react";
import type { AnalysisResponse, PracticeQuestion } from "../services/interview.api";
function QuestionGroup({ title, questions }: { title: string; questions: PracticeQuestion[] }) {
    return <section className="question-group"><h3>{title}<span>{questions.length} questions</span></h3>
        {questions.map((item, index) => <details className="practice-question" key={index}>
            <summary><span className="question-number">{String(index + 1).padStart(2, "0")}</span><span>{item.question}</span><ChevronDown size={17} /></summary>
            <div className="question-answer"><strong>What the interviewer is looking for</strong><p>{item.intention}</p><strong>How to approach your answer</strong><p>{item.answer}</p></div>
        </details>)}
    </section>;
}
export function AnalysisResults({ result }: { result: AnalysisResponse }) {
    const [view, setView] = useState("compatibility");
    const report = result.interviewReport;
    const tabs = [{ id: "compatibility", label: "Job compatibility", icon: Target }, { id: "improvements", label: "Resume improvements", icon: FileCheck2 }, { id: "questions", label: "Interview practice", icon: CircleHelp }];
    return <section className="analysis-results" aria-label="Your interview preparation report">
        <div className="results-heading"><div><p className="workspace-eyebrow">YOUR PERSONALIZED REPORT</p><h2>A clearer picture. A better next step.</h2><p>{result.resume.fileName} · {result.resume.pageCount} {result.resume.pageCount === 1 ? "page" : "pages"} analyzed</p></div><span className="ready-badge"><Check size={14} />Analysis complete</span></div>
        <nav className="report-navigation" aria-label="Report sections">{tabs.map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-pressed={view === id} className={view === id ? "active" : ""} onClick={() => setView(id)}><Icon size={16} />{label}</button>)}</nav>
        {view === "compatibility" && <div className="compatibility-grid">
            <section className="score-card"><p className="card-kicker">JOB COMPATIBILITY</p><div className="score-orbit" style={{ background: "conic-gradient(#a69aff " + report.matchScore * 3.6 + "deg, #293047 0deg)" }}><div><strong>{report.matchScore}</strong><span>out of 100</span></div></div><h3>{report.matchScore >= 80 ? "A strong starting point" : report.matchScore >= 60 ? "Potential to build on" : "Room to strengthen your fit"}</h3><p>A preparation estimate based on the evidence in your resume—not a hiring prediction.</p></section>
            <section className="match-details"><h3>How your experience aligns</h3><p className="match-summary">{report.matchSummary}</p><h4><Check size={16} />Skills with supporting evidence</h4>{report.matchedSkills.length ? <div className="skill-tags">{report.matchedSkills.map((skill, i) => <span key={i}>{skill}</span>)}</div> : <p className="muted-copy">No clear matching skills were evidenced in the resume.</p>}
            <h4><ArrowUpRight size={16} />Areas to strengthen or clarify</h4>{report.skillGaps.length ? <ul className="gap-list">{report.skillGaps.map((gap, i) => <li key={i}><span>{gap.skill}</span><span className={"priority priority-" + gap.severity}>{gap.severity}</span></li>)}</ul> : <p className="muted-copy">No specific gaps were identified from the supplied information.</p>}</section>
        </div>}
        {view === "improvements" && <section className="improvements-list"><div className="section-description"><Sparkles size={19} /><p>Practical edits tailored to the role. Keep every claim accurate and replace any placeholders with verified details.</p></div>{report.resumeImprovements.map((item, i) => <article className="improvement-card" key={i}><div className="improvement-heading"><span className="improvement-number">{String(i + 1).padStart(2, "0")}</span><h3>{item.area}</h3><span className={"priority priority-" + item.priority}>{item.priority} priority</span></div><p className="improvement-issue">{item.issue}</p><p>{item.suggestion}</p><div className="rewrite-example"><span>SUGGESTED REWRITE</span><p>{item.example}</p></div></article>)}</section>}
        {view === "questions" && <div className="questions-list"><p className="muted-copy">Try answering out loud first, then expand each question for the reasoning and answer guidance.</p><QuestionGroup title="Role-specific questions" questions={report.technicalQuestions} /><QuestionGroup title="Behavioral questions" questions={report.behaviouralQuestions} /></div>}
    </section>;
}
