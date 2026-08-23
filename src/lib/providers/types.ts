/** The API protocol variant the provider uses. */
export type ProviderKind = 'openai' | 'anthropic';
/** How the provider expects the API key to be sent in request headers. */
export type AuthStyle = 'bearer' | 'x-api-key';

/**
 * Static specification for an API provider: base URL, endpoints, auth style,
 * and optional metadata used by the settings UI and CORS probe.
 */
export interface ProviderSpec {
    /** Stable identifier for the provider (e.g. `'openai'`, `'anthropic'`). */
    id: string;
    /** Human-readable display name. */
    label: string;
    /** API protocol variant. */
    kind: ProviderKind;
    /** Base URL for API requests (no trailing slash). */
    baseUrl: string;
    /** Path segment for the chat completions endpoint (e.g. `'/v1/chat/completions'`). */
    chatPath: string;
    /** Path segment for listing available models. */
    modelsPath: string;
    /** Auth header style. */
    auth: AuthStyle;
    /** Extra headers to include in every request (e.g. `HTTP-Referer`). */
    extraHeaders?: Record<string, string>;
    /** When `true`, a runtime CORS probe confirmed the browser cannot reach this provider. */
    browserBlocked?: boolean;
    /** URL to the provider's documentation page. */
    docsUrl?: string;
    /** Additional usage notes shown in the settings UI. */
    usageNotes?: string;
}

/** A single message in an API chat completion request. */
export interface ChatMessageIn {
    role: 'system' | 'user' | 'assistant';
    content: string;
}

/**
 * Persisted provider configuration stored in `localStorage`.
 * Contains the active provider ID, API key, model selection, and per-provider
 * key overrides.
 */
export interface ProviderConfig {
    /** ID of the currently active provider. */
    providerId: string;
    /** API key for the active provider. */
    apiKey: string;
    /** Model identifier to use for chat completions. */
    model: string;
    /** API key per provider (providerId -> key). `apiKey` mirrors the active provider's key. */
    apiKeys?: Record<string, string>;
    /** Maximum messages allowed in a session (overrides default). */
    maxSessionMessages?: number;
    /** Maximum context tokens for history pruning (overrides default). */
    maxContextTokens?: number;
    /** When true, use the baked OPENROUTER_API_KEY demo (openrouter/free). Preserves user's apiKeys. */
    useDemo?: boolean;
    /** Snapshot of personal config before entering demo, so toggling off restores it. */
    demoPrev?: { providerId: string; apiKey: string; model: string; apiKeys?: Record<string, string> };
}

/** Result of a successful chat completion request. */
export interface ChatResult {
    /** The assistant's reply content. */
    content: string;
    /** Model that generated the response. */
    model: string;
    /** Raw API response body (provider-specific). */
    raw: unknown;
}

/** Result of a runtime CORS probe against a provider's API endpoint. */
export interface CorsProbeResult {
    /** Whether the browser can successfully reach the provider. */
    ok: boolean;
    /** HTTP status code of the probe response. */
    status: number;
    /** Value of the `Access-Control-Allow-Origin` header, if present. */
    acao: string | null;
    /** Human-readable explanation of the probe result. */
    reason: string;
}

/** localStorage key used to persist provider configuration. */
export const CONFIG_STORAGE_KEY = 'agent-widget-bridge-provider-config';
