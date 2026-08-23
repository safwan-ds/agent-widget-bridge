import type {ProviderConfig} from './types.ts';
import {CONFIG_STORAGE_KEY} from './types.ts';
import {PROVIDERS} from './registry.ts';
import {getEnv} from '../env.ts';

export {CONFIG_STORAGE_KEY};

const KNOWN_IDS = new Set(PROVIDERS.map((p) => p.id));
const LEGACY_IDS = new Set(['opencode-go', 'opencode-zen', 'opencode', 'opencode-demo']);
const GROQ_DEPRECATED_MODELS = new Set([
    'llama-3.1-8b-instant',
    'llama-3.3-70b-versatile',
    'llama3-8b-8192',
    'llama3-70b-8192',
    'mixtral-8x7b-32768',
]);
const GROQ_FALLBACK_MODEL = 'openai/gpt-oss-20b';
const OPENROUTER_FALLBACK_MODEL = 'openrouter/free';

function isProviderConfig(v: unknown): v is ProviderConfig {
    if (typeof v !== 'object' || v === null) return false;
    const o = v as Record<string, unknown>;
    if (typeof o['providerId'] !== 'string' || typeof o['model'] !== 'string') return false;
    if (o['apiKey'] != null && typeof o['apiKey'] !== 'string') return false;
    if (o['apiKeys'] != null) {
        if (typeof o['apiKeys'] !== 'object' || o['apiKeys'] === null) return false;
        for (const val of Object.values(o['apiKeys'] as Record<string, unknown>)) {
            if (typeof val !== 'string') return false;
        }
    }
    return true;
}

export function loadConfig(): ProviderConfig | null {
    try {
        const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
        if (!raw) return null;
        const parsed: unknown = JSON.parse(raw);
        if (!isProviderConfig(parsed)) return null;
        const cfg: ProviderConfig = parsed;
        if (cfg.useDemo) {
            const v = getEnv();
            const demoKeys: Record<string, string> = {
                openrouter: v?.VITE_OPENROUTER_API_KEY ?? v?.OPENROUTER_API_KEY ?? '',
                groq: v?.VITE_GROQ_API_KEY ?? v?.GROQ_API_KEY ?? '',
            };
            const pid = cfg.providerId || (demoKeys.groq ? 'groq' : 'openrouter');
            const demoKey = demoKeys[pid] ?? demoKeys.openrouter ?? demoKeys.groq ?? '';
            if (!cfg.apiKeys) cfg.apiKeys = {};
            if (demoKey && !cfg.apiKeys[pid]) cfg.apiKeys[pid] = demoKey;
            if (!cfg.apiKey && demoKey) cfg.apiKey = demoKey;
            if (!cfg.model || (pid === 'groq' && GROQ_DEPRECATED_MODELS.has(cfg.model))) cfg.model = pid === 'groq' ? GROQ_FALLBACK_MODEL : OPENROUTER_FALLBACK_MODEL;
            // also catch prefixed ids like meta-llama/llama-*
            if (pid === 'groq' && cfg.model.startsWith('llama')) cfg.model = GROQ_FALLBACK_MODEL;
            if (!cfg.providerId) cfg.providerId = pid;
            // persist migration so the 404 doesn't recur
            try {
                localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(cfg));
            } catch {
                if (import.meta.env.DEV) console.warn('[config] Failed to persist demo migration');
            }
            return cfg;
        }
        if (!cfg.providerId || !cfg.model) return null;
        if (LEGACY_IDS.has(cfg.providerId) || !KNOWN_IDS.has(cfg.providerId)) return null;
        if (!cfg.apiKey) return null;
        if (!cfg.apiKeys) cfg.apiKeys = {};
        if (!cfg.apiKeys[cfg.providerId]) cfg.apiKeys[cfg.providerId] = cfg.apiKey;
        return cfg;
    } catch (e) {
        if (import.meta.env.DEV) console.warn('[config] Failed to load config:', e);
        return null;
    }
}

export function saveConfig(cfg: ProviderConfig): boolean {
    try {
        localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(cfg));
        return true;
    } catch {
        if (import.meta.env.DEV) console.warn('[config] Failed to save config to localStorage');
        return false;
    }
}

export function clearConfig(): void {
    localStorage.removeItem(CONFIG_STORAGE_KEY);
}
