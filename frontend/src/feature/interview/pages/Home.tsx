import { useRef, useState, type DragEvent, type FormEvent } from "react";
import { AudioLines, ArrowRight, Check, CheckCheck, FileText, LoaderCircle, LogOut, Paperclip, ShieldCheck, Sparkles, Target, Upload, X } from "lucide-react";
import { useNavigate } from "react-router";
import { useAuth } from "../../auth/hooks/useAuth";
import { analyzeApplication, analysisError, type AnalysisResponse } from "../services/interview.api";
import { AnalysisResults } from "../components/AnalysisResults";
import "../interview.css";
const MAX_FILE_SIZE = 3 * 1024 * 1024;
export default function Home() {
    const { user, handleLogout } = useAuth();
    const navigate = useNavigate();
    const [jobDescription, setJobDescription] = useState("");
    const [selfDescription, setSelfDescription] = useState("");
    const [resume, setResume] = useState<File | null>(null);
    const [busy, setBusy] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);
    const [uploadPercent, setUploadPercent] = useState(0);
    const [dragging, setDragging] = useState(false);
    const [error, setError] = useState("");
    const [result, setResult] = useState<AnalysisResponse | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const reportRef = useRef<HTMLDivElement>(null);
    function chooseFile(file?: File) {
        if (!file || busy) return;
        if (!file.name.toLowerCase().endsWith(".pdf") || (file.type && file.type !== "application/pdf")) { setError("Please choose a PDF resume."); return; }
        if (file.size > MAX_FILE_SIZE) { setError("Your resume must be smaller than 3 MB."); return; }
        if (file.size === 0) { setError("This file is empty. Please choose another PDF."); return; }
        setResume(file); setError("");
    }
    function drop(event: DragEvent<HTMLLabelElement>) { event.preventDefault(); setDragging(false); if (event.dataTransfer.files.length > 1) { setError("Please upload one PDF at a time."); return; } chooseFile(event.dataTransfer.files[0]); }
    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault(); if (busy) return;
        if (jobDescription.trim().length < 30) { setError("Add a job description with at least 30 characters."); return; }
        if (!resume) { setError("Upload your PDF resume to continue."); inputRef.current?.focus(); return; }
        setBusy(true); setError(""); setResult(null); setUploadPercent(0);
        try {
            const response = await analyzeApplication({ jobDescription, selfDescription, resume }, setUploadPercent);
            setResult(response);
            requestAnimationFrame(() => reportRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }));
        } catch (err) { setError(analysisError(err)); }
        finally { setBusy(false); }
    }
    async function signOut() {
        if (busy || loggingOut) return;
        setLoggingOut(true);
        try { await handleLogout(); navigate("/login", { replace: true }); }
        catch { setError("We couldn't sign you out. Please try again."); }
        finally { setLoggingOut(false); }
    }
    return <div className="interview-app">
        <header className="workspace-header"><a href="/" className="workspace-brand"><span><AudioLines size={21} /></span>Interview<b>AI</b></a><span className="workspace-nav-label">Your preparation space</span><div className="workspace-account"><span className="user-avatar" aria-hidden="true">{user?.username.charAt(0).toUpperCase()}</span><span className="workspace-username">{user?.username}</span><button type="button" className="signout-button" onClick={signOut} disabled={busy || loggingOut} aria-label="Sign out">{loggingOut ? <LoaderCircle size={18} className="workspace-spinner" /> : <LogOut size={18} />}</button></div></header>
        <main className="workspace-main"><div className="workspace-hero"><div><p className="workspace-eyebrow"><span />MAKE YOUR NEXT MOVE COUNT</p><h1>Your experience.<br />Your next <span>opportunity.</span></h1><p>Connect your resume to the role. Discover your strengths,<br className="desktop-break" /> sharpen your story, and practice with purpose.</p></div><div className="hero-note"><Sparkles size={17} /><span>One resume.<br /><strong>A more focused next step.</strong></span></div></div>
        <div className="workspace-grid"><form className="preparation-form" onSubmit={submit} aria-busy={busy}>
            <div className="form-card-heading"><div><h2>Let's get you ready</h2><p>Tell us about the role and bring your experience.</p></div><span className="form-step-count">3 simple inputs</span></div>
            <fieldset disabled={busy || loggingOut}>
                <div className="description-grid"><div className="workspace-field"><label htmlFor="job-description"><span className="field-number">01</span>Job description <span className="field-required">Required</span></label><p id="job-hint">Paste the role, responsibilities, and requirements.</p><textarea id="job-description" name="jobDescription" required minLength={30} maxLength={20000} value={jobDescription} onChange={event => setJobDescription(event.target.value)} placeholder={"We're looking for…\n\nResponsibilities\n• …\n\nSkills and experience\n• …"} aria-describedby="job-hint job-count" /><span className="character-count" id="job-count">{jobDescription.length.toLocaleString()} / 20,000</span></div>
                <div className="workspace-field"><label htmlFor="self-description"><span className="field-number">02</span>About you <span className="optional-label">Optional</span></label><p id="self-hint">Add context your resume might not capture.</p><textarea id="self-description" name="selfDescription" maxLength={5000} value={selfDescription} onChange={event => setSelfDescription(event.target.value)} placeholder={"What are you working toward?\n\nShare your strengths, career goals, or the experience you'd like to highlight."} aria-describedby="self-hint self-count" /><span className="character-count" id="self-count">{selfDescription.length.toLocaleString()} / 5,000</span></div></div>
                <div className="resume-section"><div className="resume-label"><span className="field-number">03</span><span>Your resume</span><span className="field-required">Required</span></div>
                <label className={"resume-dropzone" + (dragging ? " is-dragging" : "") + (resume ? " has-file" : "")} onDragOver={event => { event.preventDefault(); if (!busy) setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={drop}>
                    <input ref={inputRef} type="file" accept=".pdf,application/pdf" aria-label="Upload a PDF resume, maximum 3 MB" onChange={event => chooseFile(event.target.files?.[0])} />
                    <span className="upload-icon">{resume ? <FileText size={23} /> : <Upload size={23} />}</span><span className="upload-copy"><strong>{resume ? resume.name : "Upload your resume"}</strong><span>{resume ? (resume.size / 1024).toFixed(0) + " KB · Ready to analyze" : "Choose a PDF or drag it here · Up to 3 MB"}</span></span><span className="upload-action">{resume ? "Change file" : "Browse files"}<Paperclip size={14} /></span>
                </label>
                {resume && <button className="remove-resume" type="button" onClick={() => { setResume(null); if (inputRef.current) inputRef.current.value = ""; }}><X size={13} />Remove resume</button>}
                </div>
                <div className="form-submit-row"><span><ShieldCheck size={15} />Your resume, your preparation.</span><button type="submit" className="analyze-button">{busy ? <><LoaderCircle className="workspace-spinner" size={18} />{uploadPercent < 100 ? "Uploading resume…" : "Preparing your report…"}</> : <><Sparkles size={17} />Analyze my fit<ArrowRight size={17} /></>}</button></div>
            </fieldset>
            <div className="workspace-feedback" aria-live="polite" aria-atomic="true">{error && <p className="workspace-error" role="alert">{error}</p>}{busy && <div className="analysis-progress" role="status"><LoaderCircle className="workspace-spinner" size={18} /><div><strong>Turning your experience into a plan</strong><p>Reading your PDF and preparing your analysis. This may take up to two minutes.</p></div></div>}</div>
        </form>
        <aside className="preparation-sidebar"><div className="sidebar-title"><span><Target size={20} /></span><h2>A little clarity<br />goes a long way.</h2></div><p>Here's what you'll take away from your personalized report.</p><div className="takeaway"><span><Target size={17} /></span><div><h3>Know where you stand</h3><p>A 0–100 compatibility score with the evidence behind it.</p></div></div><div className="takeaway"><span><FileText size={17} /></span><div><h3>Make your resume work harder</h3><p>Specific improvements and suggested rewrites for this role.</p></div></div><div className="takeaway"><span><AudioLines size={17} /></span><div><h3>Walk in with a plan</h3><p>Role-specific questions and guidance to practice your answers.</p></div></div><div className="sidebar-tip"><CheckCheck size={17} /><p>For a better match, paste the complete job description and upload a text-based PDF.</p></div><div className="sidebar-footer"><Check size={13} />Built around your next step.</div></aside></div>
        <div ref={reportRef} className="report-anchor">{result && <AnalysisResults key={result.requestId} result={result} />}</div>
        <footer className="workspace-footer"><span>Interview AI</span><p>Small steps. Stronger answers.</p></footer>
        </main>
    </div>;
}
