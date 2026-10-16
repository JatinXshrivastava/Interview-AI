import { createContext, type Dispatch, type SetStateAction } from "react";
import type { AuthUser } from "./services/auth.api";

type AuthContextValue = {
    user: AuthUser | null;
    setUser: Dispatch<SetStateAction<AuthUser | null>>;
    loading: boolean;
};
export const AuthContext = createContext<AuthContextValue | null>(null);
