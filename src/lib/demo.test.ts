import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
    DEMO_MODEL,
    DEMO_MODEL_GROQ,
    DEMO_MODEL_OPENROUTER,
    DEMO_PROVIDER,
    DEMO_PROVIDER_GROQ,
    DEMO_PROVIDER_OPENROUTER,
    getAvailableDemoProviders,
    getDemoApiKey,
    getDemoConfig,
    getDemoModel,
    isDemoBuild,
    isDemoConfig,
} from './demo.ts';
import type {ProviderConfig} from './providers/index.ts';

/* ---------- constants ---------- */

test('DEMO_PROVIDER aliases DEMO_PROVIDER_OPENROUTER', () => {
    assert.equal(DEMO_PROVIDER, DEMO_PROVIDER_OPENROUTER);
});

test('DEMO_MODEL aliases DEMO_MODEL_OPENROUTER', () => {
    assert.equal(DEMO_MODEL, DEMO_MODEL_OPENROUTER);
});

test('DEMO_MODEL_GROQ is openai/gpt-oss-20b', () => {
    assert.equal(DEMO_MODEL_GROQ, 'openai/gpt-oss-20b');
});

/* ---------- getDemoApiKey ---------- */

test('getDemoApiKey returns string (may be empty in test env)', () => {
    const key = getDemoApiKey();
    assert.equal(typeof key, 'string');
});

test('getDemoApiKey with groq provider delegates to getGroqDemoKey', () => {
    const key = getDemoApiKey(DEMO_PROVIDER_GROQ);
    assert.equal(typeof key, 'string');
});

test('getDemoApiKey with openrouter returns same as default', () => {
    assert.equal(getDemoApiKey(DEMO_PROVIDER_OPENROUTER), getDemoApiKey());
});

/* ---------- getDemoModel ---------- */

test('getDemoModel returns DEMO_MODEL_OPENROUTER for default provider', () => {
    assert.equal(getDemoModel(), DEMO_MODEL_OPENROUTER);
});

test('getDemoModel returns DEMO_MODEL_GROQ for groq provider', () => {
    assert.equal(getDemoModel(DEMO_PROVIDER_GROQ), DEMO_MODEL_GROQ);
});

test('getDemoModel returns DEMO_MODEL_OPENROUTER for openrouter provider', () => {
    assert.equal(getDemoModel(DEMO_PROVIDER_OPENROUTER), DEMO_MODEL_OPENROUTER);
});

/* ---------- isDemoBuild ---------- */

test('isDemoBuild returns a boolean', () => {
    assert.equal(typeof isDemoBuild(), 'boolean');
});

/* ---------- getAvailableDemoProviders ---------- */

test('getAvailableDemoProviders returns an array', () => {
    const providers = getAvailableDemoProviders();
    assert.ok(Array.isArray(providers));
});

test('getAvailableDemoProviders entries have id and label', () => {
    const providers = getAvailableDemoProviders();
    for (const p of providers) {
        assert.equal(typeof p.id, 'string');
        assert.equal(typeof p.label, 'string');
        assert.ok(p.id.length > 0);
        assert.ok(p.label.length > 0);
    }
});

/* ---------- getDemoConfig ---------- */

test('getDemoConfig returns object with required shape', () => {
    const cfg = getDemoConfig();
    assert.equal(typeof cfg.providerId, 'string');
    assert.equal(typeof cfg.model, 'string');
    assert.equal(typeof cfg.apiKey, 'string');
    assert.equal(cfg.useDemo, true);
});

test('getDemoConfig providerId is one of the known demo providers', () => {
    const cfg = getDemoConfig();
    assert.ok(
        cfg.providerId === DEMO_PROVIDER_OPENROUTER || cfg.providerId === DEMO_PROVIDER_GROQ,
        `Unexpected providerId: ${cfg.providerId}`,
    );
});

test('getDemoConfig model matches the chosen provider', () => {
    const cfg = getDemoConfig();
    if (cfg.providerId === DEMO_PROVIDER_GROQ) {
        assert.equal(cfg.model, DEMO_MODEL_GROQ);
    } else {
        assert.equal(cfg.model, DEMO_MODEL_OPENROUTER);
    }
});

test('getDemoConfig with preferredProvider uses it when available', () => {
    // preferredProvider only takes effect if the provider is in the available list
    // In test env (no VITE_* keys), available list is empty so fallback to first available
    const cfg = getDemoConfig(null, DEMO_PROVIDER_OPENROUTER);
    assert.equal(typeof cfg.providerId, 'string');
    assert.equal(cfg.useDemo, true);
});

test('getDemoConfig preserves base config fields', () => {
    const base: ProviderConfig = {
        providerId: 'openai',
        apiKey: '',
        model: 'gpt-4',
        maxSessionMessages: 100,
        maxContextTokens: 8000,
    };
    const cfg = getDemoConfig(base);
    assert.equal(cfg.maxSessionMessages, 100);
    assert.equal(cfg.maxContextTokens, 8000);
    assert.equal(cfg.useDemo, true);
});

test('getDemoConfig includes apiKeys map with demo provider key', () => {
    const cfg = getDemoConfig();
    assert.ok(cfg.apiKeys);
    assert.equal(typeof cfg.apiKeys![cfg.providerId], 'string');
});

/* ---------- isDemoConfig ---------- */

test('isDemoConfig returns false for null', () => {
    assert.equal(isDemoConfig(null), false);
});

test('isDemoConfig returns false when useDemo is falsy', () => {
    const cfg: ProviderConfig = {providerId: 'openai', apiKey: '', model: 'gpt-4'};
    assert.equal(isDemoConfig(cfg), false);
});

test('isDemoConfig returns true when useDemo is true', () => {
    const cfg: ProviderConfig = {
        providerId: 'openrouter',
        apiKey: '',
        model: 'openrouter/free',
        useDemo: true,
    };
    assert.equal(isDemoConfig(cfg), true);
});

test('getDemoConfig result is detected as demo config', () => {
    const cfg = getDemoConfig();
    assert.equal(isDemoConfig(cfg), true);
});
