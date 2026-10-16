import { useContext } from "react";
import { AuthContext } from "../auth.state";
import { login, register, logout } from "../services/auth.api";
export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) throw new Error("useAuth must be used within an AuthProvider");
    const { user, setUser, loading } = context;
    const handleLogin = async (data: { username: string; password: string }) => { setUser((await login(data)).user); };
    const handleRegister = async (data: { username: string; email: string; password: string }) => { setUser((await register(data)).user); };
    const handleLogout = async () => { await logout(); setUser(null); };
    return { user, loading, handleLogin, handleRegister, handleLogout };
};
