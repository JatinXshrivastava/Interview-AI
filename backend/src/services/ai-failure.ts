export type AIFailure = {
    status: number;
    category: "overloaded" | "provider" | "quota" | "credentials" | "model" | "configuration" | "timeout" | "network" | "invalid_report" | "blocked" | "unknown";
    retryable: boolean;
    message: string;
};
export function classifyAIError(error: unknown): AIFailure {
    const chain: Record<string, unknown>[] = [];
    let current = error;
    for (let i = 0; i < 4 && current && typeof current === "object"; i++) {
        chain.push(current as Record<string, unknown>);
        current = (current as Record<string, unknown>).cause;
    }
    const providerStatus = chain.map(item => Number(item.status ?? (item.response as { status?: number } | undefined)?.status)).find(value => value >= 400 && value < 600) || 0;
    // Inspect provider text only to classify it. Never return or log raw errors,
    // because SDK exceptions may contain the API key, prompt or model output.
    const description = chain.map(item => String(item.name || "") + " " + String(item.message || "") + " " + String(item.code || "") + " " + String(item.lc_error_code || "")).join(" ");
    const result = (status: number, category: AIFailure["category"], message: string, retryable = false): AIFailure => ({ status, category, message, retryable });
    if (/abort|timeout|timed.?out/i.test(description) && !providerStatus) return result(504, "timeout", "Analysis took too long. Please try again in a moment.");
    if (providerStatus === 429) return result(429, "quota", "Gemini's quota or rate limit was reached. Please try again later.");
    if (providerStatus === 401 || providerStatus === 403 || /API_KEY_INVALID|API_KEY_EXPIRED|API key (?:not valid|expired|is invalid)/i.test(description)) return result(503, "credentials", "The server's Gemini API key could not access this model. Check the API key and model configuration.");
    if (providerStatus === 404) return result(503, "model", "The configured Gemini model is unavailable. Check GEMINI_MODEL on the server.");
    if (providerStatus === 503) return result(503, "overloaded", "Gemini is experiencing high demand and couldn't complete the analysis after retrying. Please try again shortly.", true);
    if ([500, 502, 504].includes(providerStatus)) return result(503, "provider", "Gemini is temporarily unavailable. Please try again shortly.", true);
    if (providerStatus === 400) return result(503, "configuration", "Gemini rejected the analysis request configuration. Check the backend's Gemini model and API settings.");
    if (/SAFETY|BLOCKED_REASON|blocked (?:due to|for|by)/i.test(description)) return result(422, "blocked", "Gemini couldn't analyze this content. Try removing sensitive or unrelated material from the input.");
    if (/ZodError|OutputParserException|OUTPUT_PARSING_FAILURE|SyntaxError/i.test(description)) return result(502, "invalid_report", "Gemini returned an incomplete or invalid report. Please try the analysis again.");
    if (/fetch failed|ECONNRESET|ECONNREFUSED|ENOTFOUND|EAI_AGAIN|UND_ERR_CONNECT/i.test(description)) return result(503, "network", "The server couldn't connect to Gemini. Check the backend's internet connection and try again.", true);
    return result(502, "unknown", "Gemini couldn't complete the analysis. Please try again.");
}
