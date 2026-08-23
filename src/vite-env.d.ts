/// <reference types="vite/client" />

interface ImportMetaEnv {
    readonly BASE_URL: string;
    readonly DEV: boolean;
    readonly PROD: boolean;
    readonly MODE: string;
    readonly VITE_GROQ_API_KEY?: string;
    readonly VITE_OPENROUTER_API_KEY?: string;
    readonly VITE_OPENAI_API_KEY?: string;
    readonly VITE_ANTHROPIC_API_KEY?: string;
}