import { ApiError } from './errors.ts';
import { assertEndpoint, buildChatHeaders } from './request.ts';
import type { ProviderSpec } from './types.ts';

export async function fetchModels(provider: ProviderSpec, apiKey: string): Promise<string[]> {
  assertEndpoint(provider);
  const url = `${provider.baseUrl}${provider.modelsPath}`;
  const headers = buildChatHeaders(provider, apiKey, { json: false });
  const res = await fetch(url, { headers });
  if (!res.ok) throw new ApiError(`HTTP ${res.status} listing models`, res.status);
  const json = (await res.json()) as { data?: Array<{ id?: string }> };
  return (json.data ?? []).map((m) => m.id ?? '').filter(Boolean);
}
