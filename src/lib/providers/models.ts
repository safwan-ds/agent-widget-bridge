import {ApiError} from './errors.ts';
import {buildChatHeaders} from './request.ts';
import type {ProviderSpec} from './types.ts';

export async function fetchModels(provider: ProviderSpec, apiKey: string): Promise<string[]> {
    if (!provider.baseUrl) {
        throw new ApiError(`no endpoint configured for ${provider.id}`, 0);
    }
    const url = `${provider.baseUrl}${provider.modelsPath}`;
    const headers = buildChatHeaders(provider, apiKey);
    delete headers['Content-Type'];
    const res = await fetch(url, {headers});
    if (!res.ok) throw new ApiError(`HTTP ${res.status} listing models`, res.status);
    const json = (await res.json()) as { data?: Array<{ id?: string }> };
    return (json.data ?? []).map((m) => m.id ?? '').filter(Boolean);
}
