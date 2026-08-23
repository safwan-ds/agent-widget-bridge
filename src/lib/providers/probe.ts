import {buildChatHeaders} from './request.ts';
import type {CorsProbeResult, ProviderSpec} from './types.ts';

const PROBE_API_KEY = 'sk-probe';

export async function probeProviderCors(provider: ProviderSpec, apiKey = ''): Promise<CorsProbeResult> {
    if (!provider.baseUrl) {
        return {
            ok: false,
            status: 0,
            acao: null,
            reason: `no endpoint configured for ${provider.id}`,
        };
    }
    const url = `${provider.baseUrl}${provider.modelsPath}`;
    const headers = buildChatHeaders(provider, apiKey || PROBE_API_KEY);
    // Anthropic /models preflight rejects Content-Type; do not send it — and Origin is forbidden (fetch drops it), see AGENTS.md pitfalls
    delete headers['Content-Type'];

    let res: Response;
    try {
        res = await fetch(url, {headers});
    } catch (err) {
        return {
            ok: false,
            status: 0,
            acao: null,
            reason: `network error: ${err instanceof Error ? err.message : String(err)}`,
        };
    }
    return {
        ok: true,
        status: res.status,
        acao: res.headers.get('access-control-allow-origin'),
        reason: 'ok',
    };
}
