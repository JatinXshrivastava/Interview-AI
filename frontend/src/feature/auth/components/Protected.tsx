import { useAuth } from "../hooks/useAuth";
import { Navigate } from "react-router";
import { LoaderCircle } from "lucide-react";
import type { ReactNode } from "react";
const Protected = ({ children }: { children: ReactNode }) => {
    const { loading, user } = useAuth();
    if (loading) return <main className="auth-shell" style={{ alignItems: "center", justifyContent: "center", gap: 12 }} role="status"><LoaderCircle className="auth-spinner" size={20} />Checking your session…</main>;
    if (!user) return <Navigate to="/login" replace />;
    return children;
};
export default Protected;
