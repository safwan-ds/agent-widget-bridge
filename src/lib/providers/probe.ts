import { buildChatHeaders } from './request.ts';
import type { CorsProbeResult, ProviderSpec } from './types.ts';

const PROBE_API_KEY = 'sk-probe';

/**
 * Probe whether the browser can reach a provider's models endpoint at all.
 * Returns `reachable: true` when the fetch resolves — regardless of HTTP
 * status (a 401 still proves the endpoint resolves). Returns `reachable:
 * false` only on opaque network/CORS failure. This is not a preflight check
 * for the real `POST` chat call: auth headers (`Authorization`/`x-api-key`/
 * `anthropic-*`) force a preflight the keyless `GET` here doesn't replicate,
 * so a passing probe doesn't guarantee the chat call succeeds (and a keyless
 * probe may behave differently from an authed one on some gateways).
 */
export async function probeProviderCors(
  provider: ProviderSpec,
  apiKey = '',
): Promise<CorsProbeResult> {
  if (!provider.baseUrl) {
    return {
      reachable: false,
      status: 0,
      reason: `no endpoint configured for ${provider.id}`,
    };
  }
  const url = `${provider.baseUrl}${provider.modelsPath}`;
  const headers = buildChatHeaders(provider, apiKey || PROBE_API_KEY, { json: false });

  let res: Response;
  try {
    res = await fetch(url, { headers });
  } catch (err) {
    return {
      reachable: false,
      status: 0,
      reason: `network error: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
  return {
    reachable: true,
    status: res.status,
    reason: 'ok',
  };
}
