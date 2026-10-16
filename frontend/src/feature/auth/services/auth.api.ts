import axios from "axios";
export type AuthUser = { id: string; username: string; email: string };
const authBaseURL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");
const api = axios.create({ baseURL: authBaseURL, withCredentials: true, timeout: 15000 });
export async function register(data: { username: string; email: string; password: string }) {
    return (await api.post("/api/auth/register", data)).data;
}
export async function login(data: { username: string; password: string }) {
    return (await api.post("/api/auth/login", data)).data;
}
export async function logout() { return (await api.get("/api/auth/logout")).data; }
export async function getMe() { return (await api.get("/api/auth/get-me")).data; }
export function authError(error: unknown) {
    if (axios.isAxiosError(error)) {
        const message = error.response?.data?.message;
        if (typeof message === "string") return message;
        if (error.code === "ECONNABORTED") return "The sign-in request timed out. Please check that the backend is running and try again.";
        if (!error.response || error.response.status === 502 || error.response.status === 504) return "The authentication request could not reach the API. Check the frontend proxy and backend HTTP listener.";
        return "The authentication server could not complete the request. Please try again.";
    }
    return "Something went wrong. Please try again.";
}
