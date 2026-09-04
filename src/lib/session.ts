// Session-scoped limits for the chat: a message-count ceiling and a token
// budget, both overridable per-provider. Unlike prepareHistory (which prunes
// the payload sent to the API), these gates decide whether a new turn is
// allowed at all.

import type { ChatMessage } from './types.ts';
import type { ProviderConfig } from './providers.ts';
import { estimateTokens, MAX_HISTORY_TOKENS } from './history.ts';

/** Default maximum number of messages in a chat session. */
export const DEFAULT_MAX_MESSAGES = 40;
/**
 * Default token budget for the chat context window. Aliased to
 * history.ts MAX_HISTORY_TOKENS (single canonical literal) so the session
 * gate and the payload pruning can never silently drift apart.
 */
export const DEFAULT_MAX_TOKENS = MAX_HISTORY_TOKENS;

/**
 * Resolve effective session limits, preferring provider-specific overrides
 * over the defaults.
 *
 * @param config - Provider configuration (may be `null` for defaults).
 * @returns Object with `maxMessages` and `maxTokens` limits.
 */
export function getSessionLimits(config: ProviderConfig | null): {
  maxMessages: number;
  maxTokens: number;
} {
  return {
    maxMessages: config?.maxSessionMessages ?? DEFAULT_MAX_MESSAGES,
    maxTokens: config?.maxContextTokens ?? DEFAULT_MAX_TOKENS,
  };
}

/**
 * Check whether the session has reached its message-count ceiling.
 *
 * @param messages - Current chat messages.
 * @param maxMessages - Maximum allowed message count.
 * @returns `true` if at or over the limit.
 */
export function sessionAtMessageLimit(messages: ChatMessage[], maxMessages: number): boolean {
  return messages.length >= maxMessages;
}

/**
 * Estimate the total token count across all messages in the session.
 *
 * @param messages - Current chat messages.
 * @returns Approximate total tokens.
 */
export function sessionTokens(messages: ChatMessage[]): number {
  return messages.reduce((sum, m) => sum + estimateTokens(m.content), 0);
}

/**
 * Check whether the session's estimated tokens exceed the token budget.
 *
 * @param messages - Current chat messages.
 * @param maxTokens - Maximum allowed token budget.
 * @returns `true` if over budget.
 */
export function sessionOverTokenBudget(messages: ChatMessage[], maxTokens: number): boolean {
  return sessionTokens(messages) > maxTokens;
}
