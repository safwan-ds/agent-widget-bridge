import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import type {ProviderConfig, ProviderSpec} from './providers.ts';
import {
    ApiError,
    buildChatBody,
    buildChatHeaders,
    CONFIG_STORAGE_KEY,
    getProvider,
    getProviderApiKey,
    loadConfig,
    parseChatResponse,
    probeProviderCors,
    PROVIDERS,
    sendChat,
    sendChatStream,
} from './providers.ts';
import {extractDelta} from './providers/request.ts';
import {withMockedFetch} from './_test-helpers.ts';

const TEST_ORIGIN = 'https://safwa.github.io';

// ---- adapter shape tests (no network) --------------------------------------

test('registry has all four providers', () => {
    const ids = PROVIDERS.map((p) => p.id);
    assert.deepEqual(ids, ['openai', 'groq', 'openrouter', 'anthropic']);
});

test('openai-compatible providers use bearer auth', () => {
    const headers = buildChatHeaders(getProvider('openai'), 'sk-test');
    assert.equal(headers.Authorization, 'Bearer sk-test');
});

test('anthropic uses x-api-key + browser + version headers', () => {
    const headers = buildChatHeaders(getProvider('anthropic'), 'sk-ant-test');
    assert.equal(headers['x-api-key'], 'sk-ant-test');
    assert.equal(headers['anthropic-version'], '2023-06-01');
    assert.equal(headers['anthropic-dangerous-direct-browser-access'], 'true');
    assert.equal(headers.Authorization, undefined);
});

test('openai body shape: system message first', () => {
    const body = buildChatBody(
        getProvider('openai'),
        'gpt-4o',
        [{role: 'user', content: 'hi'}],
        'SYSTEM'
    ) as { messages: Array<{ role: string; content: string }> };
    assert.equal(body.messages[0].role, 'system');
    assert.equal(body.messages[0].content, 'SYSTEM');
    assert.equal(body.messages[1].content, 'hi');
});

test('anthropic body shape: system field + no system message inside messages', () => {
    const body = buildChatBody(
        getProvider('anthropic'),
        'claude-3-5-sonnet-latest',
        [{role: 'user', content: 'hi'}],
        'SYSTEM'
    ) as { system: string; messages: Array<{ role: string }>; max_tokens: number };
    assert.equal(body.system, 'SYSTEM');
    assert.equal(body.max_tokens, 1024);
    assert.ok(body.messages.every((m) => m.role !== 'system'));
});

test('parse openai chat response', () => {
    const res = parseChatResponse(getProvider('openai'), {
        model: 'gpt-4o',
        choices: [{message: {content: 'hello'}}],
    });
    assert.equal(res.content, 'hello');
});

test('parse anthropic chat response', () => {
    const res = parseChatResponse(getProvider('anthropic'), {
        model: 'claude-3-5-sonnet',
        content: [{type: 'text', text: 'hello '}, {type: 'text', text: 'world'}],
    });
    assert.equal(res.content, 'hello world');
});

test('sendChat throws ApiError with detail on non-2xx', async () => {
    let caught: unknown;
    try {
        await sendChat(getProvider('openai'), 'sk-fake', 'gpt-4o', [
            {role: 'user', content: 'hi'},
        ]);
    } catch (err) {
        caught = err;
    }
    assert.ok(caught instanceof ApiError, `expected ApiError, got: ${String(caught)}`);
    assert.equal((caught as ApiError).status, 401);
    assert.ok(((caught as ApiError).detail?.length ?? 0) > 0);
});

// ---- streaming contract -----------------------------------------------------
// sendChatStream calls onDelta with the raw PER-CHUNK delta (the caller owns
// accumulation — App.svelte appends it to the message) and returns the full
// accumulated text. Reasoning-only and non-content chunks must be skipped.

function sseBody(chunks: string[]): ReadableStream<Uint8Array> {
    const encoder = new TextEncoder();
    const data = chunks.map((c) => `data: ${c}\n\n`).join('') + 'data: [DONE]\n\n';
    return new ReadableStream<Uint8Array>({
        start(controller) {
            controller.enqueue(encoder.encode(data));
            controller.close();
        },
    });
}

test('sendChatStream: onDelta gets chunks, return value is the full text', async () => {
    const deltas: string[] = [];
    await withMockedFetch(
        () =>
            new Response(sseBody(
                [
                    JSON.stringify({choices: [{delta: {content: 'hello '}}]}),
                    JSON.stringify({choices: [{delta: {content: 'world'}}]}),
                ]
            ), {status: 200, headers: {'Content-Type': 'text/event-stream'}}),
        async () => {
            const full = await sendChatStream(
                getProvider('openai'),
                'sk-test',
                'gpt-4o',
                [{role: 'user', content: 'hi'}],
                {onDelta: (t) => deltas.push(t)}
            );
            assert.deepEqual(deltas, ['hello ', 'world']);
            assert.equal(full, 'hello world');
        }
    );
});

test('sendChatStream: skips reasoning-phase and non-content chunks', async () => {
    const deltas: string[] = [];
    await withMockedFetch(
        () =>
            new Response(sseBody(
                [
                    // Reasoning delta has content:null — must not surface as a token.
                    JSON.stringify({choices: [{delta: {content: null, reasoning_content: 'thinking…'}}]}),
                    JSON.stringify({choices: [{delta: {content: 'answer'}}]}),
                    JSON.stringify({choices: [{delta: {content: ''}}]}),
                    // Cost event with empty choices.
                    JSON.stringify({choices: [], x_opencode_type: 'inference-cost'}),
                ]
            ), {status: 200, headers: {'Content-Type': 'text/event-stream'}}),
        async () => {
            const full = await sendChatStream(
                getProvider('openai'),
                'sk-test',
                'gpt-4o',
                [{role: 'user', content: 'hi'}],
                {onDelta: (t) => deltas.push(t)}
            );
            assert.deepEqual(deltas, ['answer']);
            assert.equal(full, 'answer');
        }
    );
});

// ---- CORS contract tests (live, no keys needed) ----------------------------
// The probe mirrors the app's real request shape: GET on the models endpoint
// with the provider's headers and a dummy key. In a BROWSER the probe is
// correct by construction - a cross-origin fetch REJECTS when CORS fails, so
// resolve = reachable. Node doesn't enforce CORS (its fetch always resolves),
// so these tests assert the wire contract the browser enforces: the response
// must carry Access-Control-Allow-Origin or the browser rejects the fetch.
// Node sees every response header; browser JS does not (ACAO is not a
// safelisted/exposed header) - which is why the probe itself can never use it
// as the gate.

test('probe is a keyless GET on the models endpoint, no Content-Type', async () => {
    // Regression: the old OPTIONS "preflight simulation" gave false negatives
    // in-browser. Groq's Access-Control-Allow-Methods omits OPTIONS, and
    // Anthropic answers OPTIONS probes with 400 and no ACAO - so those probes
    // failed in Chrome while node (no CORS enforcement) saw healthy responses.
    // The probe must mirror the app's real request shape: GET /models + the
    // provider's headers, WITHOUT Content-Type (Anthropic's /models preflight
    // does not allow it).
    const seen: { url?: string; headers?: Record<string, string> } = {};
    await withMockedFetch((input: string | URL | Request, init?: RequestInit) => {
        seen.url = String(input);
        seen.headers = {...(init?.headers as Record<string, string>)};
        return new Response('{}', {status: 200, headers: {'Access-Control-Allow-Origin': '*'}});
    }, async () => {
        const result = await probeProviderCors(getProvider('anthropic'));
        assert.ok(result.ok);
    });
    assert.equal(seen.url, 'https://api.anthropic.com/v1/models');
    assert.equal(seen.headers?.['Content-Type'], undefined);
    assert.equal(seen.headers?.['x-api-key'], 'sk-probe');
    assert.ok(seen.headers?.['anthropic-dangerous-direct-browser-access']);
    // Origin is a forbidden header — fetch drops it, so the probe must not set it (see AGENTS.md pitfalls).
    assert.equal(seen.headers?.['Origin'], undefined);
});

test('probe: resolve = reachable (even without readable ACAO), reject = blocked', async () => {
    // Regression: the probe once gated on the ACAO header, but that header is
    // not JS-visible in browsers, so every provider read as blocked. The only
    // truthful gate in a browser is resolve vs reject.
    await withMockedFetch(
        () => new Response(null, {status: 401}),
        async () => {
            const resolved = await probeProviderCors(getProvider('groq'));
            assert.ok(resolved.ok);
            assert.equal(resolved.status, 401);
        }
    );

    await withMockedFetch(
        () => {
            throw new TypeError('Failed to fetch');
        },
        async () => {
            const rejected = await probeProviderCors(getProvider('groq'));
            assert.equal(rejected.ok, false);
            assert.equal(rejected.status, 0);
        }
    );
});

// Wire-level check the browser enforces: the models response must carry ACAO
// for the browser to resolve the probe fetch at all. Gated behind LIVE=1 so
// `npm test` stays offline; run `npm run test:live` for live probes.
async function wireAcao(provider: ProviderSpec): Promise<{ status: number; acao: string | null }> {
    const headers = buildChatHeaders(provider, 'sk-probe');
    delete headers['Content-Type'];
    headers['Origin'] = TEST_ORIGIN;
    const res = await fetch(`${provider.baseUrl}${provider.modelsPath}`, {headers});
    return {status: res.status, acao: res.headers.get('access-control-allow-origin')};
}

const _live = !!process.env.LIVE;
if (!_live) {
    test('live probes skipped (set LIVE=1 via npm run test:live)', () => {
        // gated: live CORS probes require network
    });
} else {
    // All four providers: the responses carry ACAO, so the browser resolves the
    // probe and the app proceeds.
    for (const id of ['openai', 'groq', 'openrouter', 'anthropic']) {
        const provider = getProvider(id);
        test(
            `${id}: models response carries ACAO (browser resolves the probe)`,
            async () => {
                const {status, acao} = await wireAcao(provider);
                assert.ok(status < 500, `${id} models status: ${status}`);
                assert.ok(acao, `${id}: no ACAO on the wire - the browser would reject the probe`);
            }
        );
    }

    // Error POSTs must still carry ACAO, or the browser reports an opaque
    // "Failed to fetch" that hides the real auth error from users.
    // Verified 2026-08-21: groq/openrouter/anthropic include ACAO on errors;
    // OPENAI DOES NOT (only preflight carries it) - so for OpenAI the UI cannot
    // distinguish a bad key from a network error; it must show a generic message.
    for (const id of ['groq', 'openrouter', 'anthropic']) {
        const provider = getProvider(id);
        test(`${id}: error POST still carries ACAO (no opaque failure)`, async () => {
            const res = await fetch(`${provider.baseUrl}${provider.chatPath}`, {
                method: 'POST',
                headers: {
                    Origin: TEST_ORIGIN,
                    'Content-Type': 'application/json',
                    ...(provider.auth === 'bearer'
                        ? {Authorization: 'Bearer sk-fake'}
                        : {
                            'x-api-key': 'sk-fake',
                            'anthropic-version': '2023-06-01',
                            'anthropic-dangerous-direct-browser-access': 'true',
                        }),
                },
                body: JSON.stringify(buildChatBody(provider, 'gpt-4o', [{role: 'user', content: 'hi'}], '')),
            });
            // 401/400 expected with a bad key - what matters is CORS headers on the response
            const acao = res.headers.get('access-control-allow-origin');
            assert.ok(acao, `${id}: error response missing ACAO - browser would show opaque "Failed to fetch"`);
            assert.equal(acao, '*');
        });
    }

    test('openai: error POST lacks ACAO (documented behavior - UI must show generic auth error)', async () => {
        const provider = getProvider('openai');
        const res = await fetch(`${provider.baseUrl}${provider.chatPath}`, {
            method: 'POST',
            headers: {
                Origin: TEST_ORIGIN,
                'Content-Type': 'application/json',
                Authorization: 'Bearer sk-fake',
            },
            body: JSON.stringify(buildChatBody(provider, 'gpt-4o', [{role: 'user', content: 'hi'}], '')),
        });
        assert.ok(!res.ok);
        const acao = res.headers.get('access-control-allow-origin');
        assert.equal(acao, null, 'OpenAI now includes ACAO on error responses - update the UI error handling');
    });
}

// ---- source tree safety ----------------------------------------------------

test('provider URLs and account subdomains never appear in source files', () => {
    // Build the tokens dynamically so the check itself never embeds them.
    const workerTld = ['workers', 'dev'].join('.');
    const accountSub = ['safwanemad', '2002'].join('');
    for (const file of [
        'src/lib/providers.ts',
        'src/data/knowledge.ts',
        'src/lib/providers.test.ts',
        'src/lib/knowledge.test.ts',
    ]) {
        const src = readFileSync(file, 'utf8');
        assert.ok(!src.includes(workerTld), `${file} embeds a worker URL`);
        assert.ok(!src.includes(accountSub), `${file} embeds the account subdomain`);
    }
});

// ---- per-provider API keys ------------------------------------------------

test('getProviderApiKey resolves per-provider map, then legacy mirror', () => {
    const cfg: ProviderConfig = {
        providerId: 'groq',
        apiKey: 'legacy-groq',
        model: 'llama-3.3-70b-versatile',
        apiKeys: {groq: 'map-groq', openai: 'map-openai'},
    };
    assert.equal(getProviderApiKey(cfg, 'groq'), 'map-groq'); // map wins
    assert.equal(getProviderApiKey(cfg, 'openai'), 'map-openai');
    assert.equal(getProviderApiKey(cfg, 'anthropic'), ''); // not stored anywhere
});

test('getProviderApiKey falls back to the legacy apiKey for the active provider', () => {
    const cfg: ProviderConfig = {providerId: 'openai', apiKey: 'legacy-openai', model: 'gpt-4o'};
    assert.equal(getProviderApiKey(cfg, 'openai'), 'legacy-openai');
    assert.equal(getProviderApiKey(cfg, 'groq'), '');
});

test('loadConfig seeds apiKeys from a legacy single-key config', () => {
    const store: Record<string, string> = {};
    const original = (globalThis as { localStorage?: unknown }).localStorage;
    (globalThis as { localStorage: unknown }).localStorage = {
        getItem: (k: string) => store[k] ?? null,
        setItem: (k: string, v: string) => {
            store[k] = v;
        },
        removeItem: (k: string) => {
            delete store[k];
        },
    };
    try {
        store[CONFIG_STORAGE_KEY] = JSON.stringify({providerId: 'groq', apiKey: 'k', model: 'm'});
        const cfg = loadConfig();
        assert.ok(cfg);
        assert.equal(cfg!.apiKeys?.groq, 'k');
    } finally {
        (globalThis as { localStorage: unknown }).localStorage = original;
    }
});

test('getProvider throws on unknown id', () => {
    assert.throws(
        () => getProvider('nonexistent'),
        /unknown provider id/i
    );
});

test('extractDelta: Anthropic content_block_delta returns text', () => {
    const result = extractDelta(getProvider('anthropic'), {
        type: 'content_block_delta',
        delta: {type: 'text_delta', text: 'hello'},
    });
    assert.equal(result, 'hello');
});

test('extractDelta: Anthropic non-content-block-delta returns empty string', () => {
    const result = extractDelta(getProvider('anthropic'), {
        type: 'message_start',
        delta: {type: 'message_start'},
    });
    assert.equal(result, '');
});
