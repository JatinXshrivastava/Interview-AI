import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { ArrowRight, AudioLines, LoaderCircle, ShieldCheck } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { authError } from "../services/auth.api";
import { Input } from "./Input";
import "./auth.css";
export function AuthForm({ mode }: { mode: "login" | "register" }) {
    const isRegister = mode === "register";
    const { user, loading, handleLogin, handleRegister } = useAuth();
    const navigate = useNavigate();
    const [username, setUsername] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    if (!loading && user) return <Navigate to="/" replace />;
    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy) return;
        setError(""); setBusy(true);
        try {
            if (isRegister) await handleRegister({ username: username.trim(), email: email.trim(), password });
            else await handleLogin({ username: username.trim(), password });
            navigate("/", { replace: true });
        } catch (err) { setError(authError(err)); }
        finally { setBusy(false); }
    }
    return <main className="auth-panel">
        <div className="auth-form-content">
            <Link to="/login" className="auth-brand"><span className="brand-mark"><AudioLines size={22} /></span>Interview<span className="brand-ai">AI</span></Link>
            <div className="auth-intro"><p className="auth-eyebrow">YOUR NEXT CHAPTER STARTS HERE</p>
                <h1>{isRegister ? "Build your confidence." : "Welcome back."}</h1>
                <p>{isRegister ? "Create your account. Get ready for what's next." : "Your next great interview starts with practice."}</p>
            </div>
            <div aria-live="polite" aria-atomic="true">{error && <p className="auth-error" role="alert">{error}</p>}</div>
            <form onSubmit={submit} aria-busy={busy} className="auth-form">
                <fieldset disabled={busy || loading}>
                    <Input label="Username" name="username" autoComplete="username" placeholder="Your username" value={username} onChange={e => setUsername(e.target.value)} required minLength={3} maxLength={50} pattern=".*\S.*" />
                    {isRegister && <Input label="Email address" name="email" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} required />}
                    <Input label="Password" name="password" type="password" autoComplete={isRegister ? "new-password" : "current-password"} placeholder={isRegister ? "Create a password" : "Enter your password"} value={password} onChange={e => setPassword(e.target.value)} required minLength={6} maxLength={50} hint={isRegister ? "Use 6–50 characters." : undefined} />
                    <button className="auth-submit" type="submit">{busy || loading ? <><LoaderCircle className="auth-spinner" size={18} />{busy ? (isRegister ? "Creating account…" : "Signing in…") : "Checking session…"}</> : <>{isRegister ? "Create account" : "Sign in"}<ArrowRight size={18} /></>}</button>
                </fieldset>
            </form>
            <p className="auth-switch">{isRegister ? "Already have an account?" : "New to Interview AI?"} <Link to={isRegister ? "/login" : "/register"}>{isRegister ? "Sign in" : "Create an account"}<ArrowRight size={14} /></Link></p>
            <p className="auth-security"><ShieldCheck size={14} />A little practice. A lot more confidence.</p>
        </div>
    </main>;
}
