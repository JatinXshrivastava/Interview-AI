import { useEffect, useState, type ReactNode } from "react";
import { getMe, type AuthUser } from "./services/auth.api";
import { AuthContext } from "./auth.state";

export const AuthProvider = ({ children }: { children: ReactNode }) => {
    const [user, setUser] = useState<AuthUser | null>(null);
    const [loading, setLoading] = useState(true);
    useEffect(() => {
        let active = true;
        getMe().then(data => { if (active) setUser(data.user); })
            .catch(() => { if (active) setUser(null); })
            .finally(() => { if (active) setLoading(false); });
        return () => { active = false; };
    }, []);
    return <AuthContext.Provider value={{ user, setUser, loading }}>{children}</AuthContext.Provider>;
};
