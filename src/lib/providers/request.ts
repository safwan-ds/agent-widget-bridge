import { ApiError } from './errors.ts';
import type { ChatMessageIn, ChatResult, ProviderSpec } from './types.ts';

const DEFAULT_MAX_TOKENS_ANTHROPIC = 1024;
const DEFAULT_TEMPERATURE = 0.7;
const PROVIDER_KIND_ANTHROPIC = 'anthropic';

/** Throw when the provider has no endpoint configured (shared guard for chat/models). */
export function assertEndpoint(provider: ProviderSpec): void {
  if (!provider.baseUrl) {
    throw new ApiError(`no endpoint configured for ${provider.id}`, 0);
  }
}

export function buildChatHeaders(
  provider: ProviderSpec,
  apiKey: string,
  options: { json?: boolean } = {},
): Record<string, string> {
  // GET probes (models list, CORS probe) must not send Content-Type —
  // Anthropic preflights reject it. Pass { json: false } for those.
  const headers: Record<string, string> =
    options.json === false ? {} : { 'Content-Type': 'application/json' };
  if (provider.auth === 'bearer') {
    headers.Authorization = `Bearer ${apiKey}`;
  } else {
    headers['x-api-key'] = apiKey;
  }
  return { ...headers, ...(provider.extraHeaders ?? {}) };
}

export function buildChatBody(
  provider: ProviderSpec,
  model: string,
  messages: ChatMessageIn[],
  system: string,
): Record<string, unknown> {
  if (provider.kind === PROVIDER_KIND_ANTHROPIC) {
    return {
      model,
      max_tokens: DEFAULT_MAX_TOKENS_ANTHROPIC,
      system,
      messages: messages
        .filter((m) => m.role !== 'system')
        .map((m) => ({ role: m.role, content: m.content })),
    };
  }
  return {
    model,
    temperature: DEFAULT_TEMPERATURE,
    tool_choice: 'none',
    messages: [{ role: 'system', content: system }, ...messages.filter((m) => m.role !== 'system')],
  };
}

export function parseChatResponse(provider: ProviderSpec, json: unknown): ChatResult {
  const parsed = json as {
    model?: string;
    choices?: unknown;
    content?: unknown;
  };
  const model = typeof parsed.model === 'string' ? parsed.model : '';
  if (provider.kind === PROVIDER_KIND_ANTHROPIC) {
    const contentArr = Array.isArray(parsed.content)
      ? (parsed.content as Array<{
          type?: unknown;
          text?: unknown;
        }>)
      : [];
    const text = contentArr
      .filter((c) => c.type === 'text' && typeof c.text === 'string')
      .map((c) => (c as { text: string }).text)
      .join('');
    return { content: text, model, raw: json };
  }
  // Runtime guard for OpenAI-compatible shape: choices must be an array with message.content string.
  let content = '';
  if (Array.isArray(parsed.choices) && parsed.choices.length > 0) {
    const first = parsed.choices[0] as { message?: unknown } | undefined;
    if (first && typeof first.message === 'object' && first.message !== null) {
      const msg = first.message as { content?: unknown };
      if (typeof msg.content === 'string') content = msg.content;
    }
  }
  return { content, model, raw: json };
}

export function extractDelta(provider: ProviderSpec, json: unknown): string {
  const parsed = json as {
    choices?: unknown;
    type?: unknown;
    delta?: unknown;
  };
  if (provider.kind === PROVIDER_KIND_ANTHROPIC) {
    if (
      parsed.type === 'content_block_delta' &&
      typeof parsed.delta === 'object' &&
      parsed.delta !== null &&
      (parsed.delta as { type?: unknown; text?: unknown }).type === 'text_delta' &&
      typeof (parsed.delta as { text?: unknown }).text === 'string'
    ) {
      return (parsed.delta as { text: string }).text;
    }
    return '';
  }
  if (Array.isArray(parsed.choices) && parsed.choices.length > 0) {
    const first = parsed.choices[0] as { delta?: unknown } | undefined;
    if (first && typeof first.delta === 'object' && first.delta !== null) {
      const d = first.delta as { content?: unknown };
      if (typeof d.content === 'string') return d.content;
    }
  }
  return '';
}
