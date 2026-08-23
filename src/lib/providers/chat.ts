import {ApiError} from './errors.ts';
import {buildChatBody, buildChatHeaders, extractDelta, parseChatResponse} from './request.ts';
import type {ChatMessageIn, ChatResult, ProviderSpec} from './types.ts';

const PROBE_API_KEY = 'sk-probe';

export interface SendChatOptions {
    signal?: AbortSignal;
    system?: string;
}

export interface StreamCallbacks {
    onDelta: (text: string) => void;
    onDone?: () => void;
}

function assertEndpoint(provider: ProviderSpec): void {
    if (!provider.baseUrl) {
        throw new ApiError(`no endpoint configured for ${provider.id}`, 0);
    }
}

async function postChat(
    provider: ProviderSpec,
    url: string,
    headers: Record<string, string>,
    bodyPayload: string,
    signal?: AbortSignal
): Promise<Response> {
    assertEndpoint(provider);
    try {
        return await fetch(url, {
            method: 'POST',
            headers,
            body: bodyPayload,
            signal,
        });
    } catch (err) {
        throw new ApiError(
            `request failed (${provider.label}): ${err instanceof Error ? err.message : String(err)}`,
            0
        );
    }
}

/** Parse error detail from a raw Response — reads and parses the body as JSON. */
async function getErrorDetail(res: Response): Promise<string> {
    try {
        const json = (await res.json()) as { error?: { message?: string }; message?: string };
        return json.error?.message ?? json.message ?? res.statusText;
    } catch {
        return res.statusText;
    }
}

/** Parse error detail from an already-parsed JSON object (avoids re-reading the body). */
function getErrorDetailFromJson(json: unknown, res: Response): string {
    return (
        (json as { error?: { message?: string } })?.error?.message ??
        (json as { message?: string })?.message ??
        res.statusText
    );
}

export async function sendChatStream(
    provider: ProviderSpec,
    apiKey: string,
    model: string,
    messages: ChatMessageIn[],
    options: SendChatOptions & StreamCallbacks
): Promise<string> {
    const system = options.system ?? '';
    const body: Record<string, unknown> = {
        ...buildChatBody(provider, model, messages, system),
        stream: true,
    };

    const url = `${provider.baseUrl}${provider.chatPath}`;
    const headers = buildChatHeaders(provider, apiKey);
    headers.Accept = 'text/event-stream';
    const bodyPayload = JSON.stringify(body);

    const res = await postChat(provider, url, headers, bodyPayload, options.signal);

    if (!res.ok) {
        const detail = await getErrorDetail(res);
        throw new ApiError(`HTTP ${res.status} from ${provider.label}`, res.status, detail);
    }

    if (!res.body) {
        throw new ApiError(`no response body from ${provider.label}`, 0);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let full = '';

    while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, {stream: true});

        let idx: number;
        while ((idx = buffer.indexOf('\n')) !== -1) {
            const line = buffer.slice(0, idx).trim();
            buffer = buffer.slice(idx + 1);
            if (!line.startsWith('data:')) continue;
            const data = line.slice(5).trim();
            if (data === '[DONE]') continue;
            if (!data) continue;
            try {
                const json: unknown = JSON.parse(data);
                const text = extractDelta(provider, json);
                if (text) {
                    full += text;
                    options.onDelta(text);
                }
            } catch {
                // malformed chunk - skip
            }
        }
    }

    options.onDone?.();
    return full;
}

export async function sendChat(
    provider: ProviderSpec,
    apiKey: string,
    model: string,
    messages: ChatMessageIn[],
    options: SendChatOptions = {}
): Promise<ChatResult> {
    const system = options.system ?? '';
    const body = buildChatBody(provider, model, messages, system);

    const url = `${provider.baseUrl}${provider.chatPath}`;
    const headers = buildChatHeaders(provider, apiKey);
    const bodyPayload = JSON.stringify(body);

    const res = await postChat(provider, url, headers, bodyPayload, options.signal);

    let json: unknown = null;
    try {
        json = await res.json();
    } catch {
        // non-JSON body
    }

    if (!res.ok) {
        const detail = getErrorDetailFromJson(json, res);
        throw new ApiError(`HTTP ${res.status} from ${provider.label}`, res.status, detail);
    }

    return parseChatResponse(provider, json);
}
