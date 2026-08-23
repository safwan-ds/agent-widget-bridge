// Token-budget context pruning for chat history.
//
// Ported from the portfolio chat engine (chatEngine.ts): instead of a message
// count limit, keep the newest messages that fit a token budget and drop the
// oldest, so long answers and growing context don't silently overflow the
// model's window.

import type {ChatMessage} from './types.ts';
import type {ChatMessageIn} from './providers.ts';

/**
 * Maximum total tokens to keep in chat history when preparing the API payload.
 */
export const MAX_HISTORY_TOKENS = 3000;

/**
 * Rough token estimate: ~4 characters per token; non-ASCII characters count double.
 *
 * @param text - String to estimate token count for.
 * @returns Approximate number of tokens.
 */
export function estimateTokens(text: string): number {
    let t = 0;
    for (const ch of text) {
        t += ch.charCodeAt(0) > 127 ? 2 : 1;
    }
    return Math.ceil(t / 4);
}

/**
 * Prepare chat history for the API by keeping only the newest messages
 * that fit within the token budget. The newest message is always kept
 * even if it alone exceeds the budget.
 *
 * @param messages - Full chat history.
 * @param maxTokens - Maximum total tokens to keep (default {@link MAX_HISTORY_TOKENS}).
 * @returns Array of {@link ChatMessageIn} objects suitable for the API request.
 */
export function prepareHistory(
    messages: ChatMessage[],
    maxTokens: number = MAX_HISTORY_TOKENS,
): ChatMessageIn[] {
    const picked: Array<{ role: 'user' | 'assistant'; content: string; tokens: number }> = [];
    let total = 0;
    for (let i = messages.length - 1; i >= 0; i--) {
        const m = messages[i];
        const tokens = estimateTokens(m.content);
        if (picked.length > 0 && total + tokens > maxTokens) break;
        picked.push({role: m.role, content: m.content, tokens});
        total += tokens;
    }
    return picked.reverse().map(({role, content}) => ({role, content}));
}
