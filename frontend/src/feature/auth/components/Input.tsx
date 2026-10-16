import { useId, useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";
type InputProps = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string };
export function Input({ label, hint, type = "text", ...props }: InputProps) {
    const id = useId();
    const [visible, setVisible] = useState(false);
    return <div className="auth-field">
        <label htmlFor={id}>{label}</label>
        <div className="auth-input-wrap">
            <input {...props} id={id} type={type === "password" && visible ? "text" : type}
                aria-describedby={hint ? id + "-hint" : undefined} className={type === "password" ? "has-toggle" : ""} />
            {type === "password" && <button className="password-toggle" type="button" aria-label={visible ? "Hide password" : "Show password"} aria-pressed={visible} onClick={() => setVisible(!visible)}>
                {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>}
        </div>
        {hint && <small id={id + "-hint"}>{hint}</small>}
    </div>;
}
