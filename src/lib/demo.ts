/** Demo mode: uses a baked VITE_* key so the GitHub Pages demo works without user setup. */
import type {ProviderConfig} from './providers.ts';
import {getEnv} from './env.ts';

export const DEMO_PROVIDER_OPENROUTER = 'openrouter' as const;
export const DEMO_PROVIDER_GROQ = 'groq' as const;
export const DEMO_MODEL_OPENROUTER = 'openrouter/free';
// Groq: Llama 3.1/3.3 were decommissioned. Verified live 2026-08-23 against
// https://api.groq.com/openai/v1/models with the baked demo key — only these
// chat models are active: openai/gpt-oss-20b, openai/gpt-oss-120b, qwen/qwen3.6-27b,
// groq/compound(-mini) + whisper/guard. gpt-oss-20b is cheapest ($0.075/$0.30) and
// confirmed 200 OK; llama-3.1-8b-instant & llama-3.3-70b-versatile both 404.
export const DEMO_MODEL_GROQ = 'openai/gpt-oss-20b';
// Backwards-compat aliases
export const DEMO_PROVIDER = DEMO_PROVIDER_OPENROUTER;
export const DEMO_MODEL = DEMO_MODEL_OPENROUTER;

export function getOpenRouterDemoKey(): string {
    const v = getEnv();
    return v?.VITE_OPENROUTER_API_KEY ?? v?.OPENROUTER_API_KEY ?? '';
}

export function getGroqDemoKey(): string {
    const v = getEnv();
    return v?.VITE_GROQ_API_KEY ?? v?.GROQ_API_KEY ?? '';
}

export function getDemoApiKey(provider: string = DEMO_PROVIDER): string {
    if (provider === DEMO_PROVIDER_GROQ) return getGroqDemoKey();
    return getOpenRouterDemoKey();
}

export function getDemoModel(provider: string = DEMO_PROVIDER): string {
    if (provider === DEMO_PROVIDER_GROQ) return DEMO_MODEL_GROQ;
    return DEMO_MODEL_OPENROUTER;
}

export function getAvailableDemoProviders(): { id: string; label: string }[] {
    const out: { id: string; label: string }[] = [];
    if (getOpenRouterDemoKey()) out.push({id: DEMO_PROVIDER_OPENROUTER, label: 'OpenRouter (free)'});
    if (getGroqDemoKey()) out.push({id: DEMO_PROVIDER_GROQ, label: 'Groq'});
    return out;
}

export function isDemoBuild(): boolean {
    return getAvailableDemoProviders().length > 0;
}

export function getDemoConfig(base?: ProviderConfig | null, preferredProvider?: string): ProviderConfig {
    const available = getAvailableDemoProviders();
    const providerId = preferredProvider && available.some((p) => p.id === preferredProvider)
        ? preferredProvider
        : (base?.useDemo ? base.providerId : undefined) && available.some((p) => p.id === base!.providerId)
            ? base!.providerId
            : (available[0]?.id ?? DEMO_PROVIDER);
    const key = getDemoApiKey(providerId);
    const model = getDemoModel(providerId);
    const isAlreadyDemo = !!base?.useDemo;
    const prev = isAlreadyDemo ? base?.demoPrev : base ? {
        providerId: base.providerId,
        apiKey: base.apiKey,
        model: base.model,
        apiKeys: base.apiKeys
    } : undefined;
    return {
        providerId,
        apiKey: key,
        apiKeys: {...(base?.apiKeys ?? {}), [providerId]: key},
        model,
        maxSessionMessages: base?.maxSessionMessages,
        maxContextTokens: base?.maxContextTokens,
        useDemo: true,
        demoPrev: prev,
    };
}

export function isDemoConfig(cfg: ProviderConfig | null): boolean {
    if (!cfg) return false;
    return !!cfg.useDemo;
}
