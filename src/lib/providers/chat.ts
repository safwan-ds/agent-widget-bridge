import { ApiError } from './errors.ts';
import {
  assertEndpoint,
  buildChatBody,
  buildChatHeaders,
  extractDelta,
  parseChatResponse,
} from './request.ts';
import type { ChatMessageIn, ChatResult, ProviderSpec } from './types.ts';

export interface SendChatOptions {
  signal?: AbortSignal;
  system?: string;
}

export interface StreamCallbacks {
  onDelta: (text: string) => void;
  onDone?: () => void;
}

async function postChat(
  provider: ProviderSpec,
  url: string,
  headers: Record<string, string>,
  bodyPayload: string,
  signal?: AbortSignal,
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
      0,
    );
  }
}

/** Error detail from an already-parsed JSON body (falls back to status text). */
function errorDetail(json: unknown, res: Response): string {
  const j = json as { error?: { message?: string }; message?: string } | null;
  return j?.error?.message ?? j?.message ?? res.statusText;
}

/** Parse error detail from a raw Response — reads and parses the body as JSON. */
async function getErrorDetail(res: Response): Promise<string> {
  try {
    return errorDetail((await res.json()) as unknown, res);
  } catch {
    return res.statusText;
  }
}

/**
 * Strip `<|tool_call_start|>...<|tool_call_end|>` tokens leaked into the text
 * stream by open models with function-calling training (Qwen, DeepSeek, etc.)
 * when no tools are declared in the request.
 */
const TOOL_CALL_RE = /<\|tool_call_start\|>[\s\S]*?<\|tool_call_end\|>/g;

function stripToolCallTokens(s: string): string {
  return s.replace(TOOL_CALL_RE, '');
}

export async function sendChatStream(
  provider: ProviderSpec,
  apiKey: string,
  model: string,
  messages: ChatMessageIn[],
  options: SendChatOptions & StreamCallbacks,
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
  // Buffer for tool_call tokens that span SSE chunk boundaries.
  let danglingToolStart = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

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
        const rawText = extractDelta(provider, json);
        if (rawText) {
          let text = danglingToolStart + rawText;
          danglingToolStart = '';

          // If a `<|tool_call_start|>` appeared but no closing tag yet,
          // hold back the incomplete block until the next chunk arrives.
          const lastOpen = text.lastIndexOf('<|tool_call_start|>');
          if (lastOpen !== -1 && !text.includes('<|tool_call_end|>')) {
            danglingToolStart = text.slice(lastOpen);
            text = text.slice(0, lastOpen);
          }

          const cleaned = stripToolCallTokens(text);
          if (cleaned) {
            full += cleaned;
            options.onDelta(cleaned);
          }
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
  options: SendChatOptions = {},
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
    const detail = errorDetail(json, res);
    throw new ApiError(`HTTP ${res.status} from ${provider.label}`, res.status, detail);
  }

  const result = parseChatResponse(provider, json);
  // Also strip tool_call tokens from the non-streaming path.
  result.content = stripToolCallTokens(result.content);
  return result;
}
