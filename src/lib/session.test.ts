import {test} from 'node:test';
import assert from 'node:assert/strict';
import {msg} from './_test-helpers.ts';
import type {ProviderConfig} from './providers.ts';
import {estimateTokens} from './history.ts';
import {
    DEFAULT_MAX_MESSAGES,
    DEFAULT_MAX_TOKENS,
    getSessionLimits,
    sessionAtMessageLimit,
    sessionOverTokenBudget,
    sessionTokens,
} from './session.ts';

function cfg(overrides: Partial<ProviderConfig> = {}): ProviderConfig {
    return {providerId: 'openai', apiKey: 'test-key', model: 'gpt-4o', ...overrides};
}

test('getSessionLimits returns defaults for null config', () => {
    assert.deepEqual(getSessionLimits(null), {maxMessages: 40, maxTokens: 3000});
    assert.equal(DEFAULT_MAX_MESSAGES, 40);
    assert.equal(DEFAULT_MAX_TOKENS, 3000);
});

test('getSessionLimits honors maxSessionMessages, keeps default maxTokens', () => {
    const limits = getSessionLimits(cfg({maxSessionMessages: 10}));
    assert.equal(limits.maxMessages, 10);
    assert.equal(limits.maxTokens, DEFAULT_MAX_TOKENS);
});

test('getSessionLimits honors maxContextTokens, keeps default maxMessages', () => {
    const limits = getSessionLimits(cfg({maxContextTokens: 500}));
    assert.equal(limits.maxTokens, 500);
    assert.equal(limits.maxMessages, DEFAULT_MAX_MESSAGES);
});

test('sessionAtMessageLimit hits the limit at exactly maxMessages', () => {
    const messages = [msg(1, 'a'), msg(2, 'b'), msg(3, 'c'), msg(4, 'd')];
    assert.equal(sessionAtMessageLimit(messages, 4), true);
    assert.equal(sessionAtMessageLimit(messages, 5), false);
    assert.equal(sessionAtMessageLimit(messages, 3), true);
});

test('sessionAtMessageLimit boundary: empty list with max 0 is at the limit', () => {
    assert.equal(sessionAtMessageLimit([], 0), true);
});

test('sessionTokens sums estimateTokens across all messages', () => {
    const messages = [msg(1, 'hello world'), msg(2, 'a'.repeat(40)), msg(3, '')];
    const expected = messages.reduce((sum, m) => sum + estimateTokens(m.content), 0);
    assert.equal(sessionTokens(messages), expected);
    assert.equal(sessionTokens([]), 0);
});

test('sessionOverTokenBudget: exactly at budget is not over', () => {
    const messages = [msg(1, 'x'.repeat(12))]; // 3 tokens, budget 3
    assert.equal(sessionOverTokenBudget(messages, 3), false);
});

test('sessionOverTokenBudget: one token over the budget is over', () => {
    const messages = [msg(1, 'x'.repeat(13))]; // 4 tokens, budget 3
    assert.equal(sessionOverTokenBudget(messages, 3), true);
    assert.equal(sessionOverTokenBudget(messages, 4), false);
});