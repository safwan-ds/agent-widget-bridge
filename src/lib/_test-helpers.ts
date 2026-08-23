import type {ChatMessage} from './types.ts';

/** Create a test ChatMessage with sensible defaults. */
export function msg(id: number, content: string): ChatMessage {
    return {id, role: id % 2 === 0 ? 'assistant' : 'user', content, timestamp: new Date(0)};
}

/** Mock globalThis.fetch, run fn, then restore. */
export async function withMockedFetch(
    handler: (url: string | URL | Request, init?: RequestInit) => Response | Promise<Response>,
    fn: () => Promise<void> | void,
): Promise<void> {
    const original = globalThis.fetch;
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
        return handler(input, init);
    }) as typeof fetch;
    try {
        await fn();
    } finally {
        globalThis.fetch = original;
    }
}
