import {ApiError} from './errors.ts';
import type {ProviderConfig, ProviderSpec} from './types.ts';

const ANTHROPIC_API_VERSION = '2023-06-01';

export const PROVIDERS: ProviderSpec[] = [
    {
        id: 'openai',
        label: 'OpenAI',
        kind: 'openai',
        baseUrl: 'https://api.openai.com/v1',
        chatPath: '/chat/completions',
        modelsPath: '/models',
        auth: 'bearer',
    },
    {
        id: 'groq',
        label: 'Groq',
        kind: 'openai',
        baseUrl: 'https://api.groq.com/openai/v1',
        chatPath: '/chat/completions',
        modelsPath: '/models',
        auth: 'bearer',
    },
    {
        id: 'openrouter',
        label: 'OpenRouter',
        kind: 'openai',
        baseUrl: 'https://openrouter.ai/api/v1',
        chatPath: '/chat/completions',
        modelsPath: '/models',
        auth: 'bearer',
    },
    {
        id: 'anthropic',
        label: 'Anthropic',
        kind: 'anthropic',
        baseUrl: 'https://api.anthropic.com/v1',
        chatPath: '/messages',
        modelsPath: '/models',
        auth: 'x-api-key',
        extraHeaders: {
            'anthropic-version': ANTHROPIC_API_VERSION,
            'anthropic-dangerous-direct-browser-access': 'true',
        },
        usageNotes:
            'Browser calls require the anthropic-dangerous-direct-browser-access header, which this app sends.',
    },
];

export function getProvider(id: string): ProviderSpec {
    const p = PROVIDERS.find((x) => x.id === id);
    if (!p) throw new ApiError(`unknown provider id "${id}"`, 0);
    return p;
}

export function getProviderApiKey(config: ProviderConfig, providerId: string): string {
    const fromMap = config.apiKeys?.[providerId];
    if (fromMap) return fromMap;
    if (config.providerId === providerId) return config.apiKey;
    return '';
}
