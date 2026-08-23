import {test} from 'node:test';
import assert from 'node:assert/strict';
import {filteredModelOptions, modelOptions} from './providers/modelFilter.ts';

/* ---------- modelOptions ---------- */

test('modelOptions deduplicates fetched list and appends current model', () => {
    const result = modelOptions('gpt-4', ['gpt-4', 'gpt-3.5-turbo', 'claude-3']);
    assert.deepStrictEqual(result, ['gpt-4', 'gpt-3.5-turbo', 'claude-3']);
});

test('modelOptions adds current model when not already in fetched list', () => {
    const result = modelOptions('mistral-large', ['gpt-4', 'gpt-3.5-turbo']);
    assert.ok(result.includes('mistral-large'));
    assert.equal(result.length, 3);
});

test('modelOptions returns empty array for empty fetched with no current model', () => {
    const result = modelOptions('', []);
    assert.deepStrictEqual(result, []);
});

test('modelOptions includes only the current model when fetched is empty', () => {
    const result = modelOptions('my-custom-model', []);
    assert.deepStrictEqual(result, ['my-custom-model']);
});

test('modelOptions excludes __custom__ sentinel from output', () => {
    const result = modelOptions('__custom__', ['gpt-4']);
    assert.ok(!result.includes('__custom__'));
    assert.deepStrictEqual(result, ['gpt-4']);
});

test('modelOptions handles duplicate entries in fetched list', () => {
    const result = modelOptions('gpt-4', ['gpt-4', 'gpt-4', 'gpt-3.5-turbo']);
    // Set deduplicates: gpt-4 appears once from Set + once if already in Set (not added again)
    const uniqueGpt4 = result.filter((m) => m === 'gpt-4');
    assert.equal(uniqueGpt4.length, 1);
});

test('modelOptions preserves order of fetched list', () => {
    const result = modelOptions('z-model', ['a', 'b', 'c']);
    assert.equal(result[0], 'a');
    assert.equal(result[1], 'b');
    assert.equal(result[2], 'c');
    assert.equal(result[3], 'z-model');
});

/* ---------- filteredModelOptions ---------- */

test('filteredModelOptions returns all when filter is empty', () => {
    const result = filteredModelOptions('gpt-4', ['gpt-4', 'gpt-3.5-turbo', 'claude-3'], '');
    assert.deepStrictEqual(result, ['gpt-4', 'gpt-3.5-turbo', 'claude-3']);
});

test('filteredModelOptions returns all when filter is whitespace only', () => {
    const result = filteredModelOptions('gpt-4', ['gpt-4', 'gpt-3.5-turbo'], '   ');
    assert.deepStrictEqual(result, ['gpt-4', 'gpt-3.5-turbo']);
});

test('filteredModelOptions narrows results by substring', () => {
    const result = filteredModelOptions('', ['gpt-4', 'gpt-3.5-turbo', 'claude-3'], 'gpt');
    assert.deepStrictEqual(result, ['gpt-4', 'gpt-3.5-turbo']);
});

test('filteredModelOptions is case-insensitive', () => {
    const result = filteredModelOptions('', ['GPT-4', 'Claude-3', 'gpt-3.5'], 'gpt');
    assert.deepStrictEqual(result, ['GPT-4', 'gpt-3.5']);
});

test('filteredModelOptions pins current model even when filter does not match it', () => {
    const result = filteredModelOptions('mistral-large', ['gpt-4', 'claude-3', 'mistral-large'], 'gpt');
    // gpt-4 matches filter, mistral-large is pinned even though it does not match
    assert.ok(result.includes('gpt-4'));
    assert.ok(result.includes('mistral-large'));
    // mistral-large is appended at the end
    assert.equal(result[result.length - 1], 'mistral-large');
});

test('filteredModelOptions does not duplicate pinned model if already matched', () => {
    const result = filteredModelOptions('gpt-4', ['gpt-4', 'gpt-3.5-turbo'], 'gpt');
    const gpt4Count = result.filter((m) => m === 'gpt-4');
    assert.equal(gpt4Count.length, 1);
});

test('filteredModelOptions returns only pinned model when filter matches nothing else', () => {
    const result = filteredModelOptions('mistral-large', ['gpt-4', 'claude-3'], 'xyz');
    assert.deepStrictEqual(result, ['mistral-large']);
});

test('filteredModelOptions with __custom__ current model pins it when filter matches nothing', () => {
    // __custom__ is treated as a regular model for pinning — it appears even though it
    // was excluded from modelOptions. filteredModelOptions re-adds any non-empty model
    // that did not match the filter, including __custom__.
    const result = filteredModelOptions('__custom__', ['gpt-4', 'claude-3'], 'xyz');
    assert.deepStrictEqual(result, ['__custom__']);
});

test('filteredModelOptions with __custom__ current model shows it after filtered hits', () => {
    const result = filteredModelOptions('__custom__', ['gpt-4', 'claude-3'], 'gpt');
    assert.deepStrictEqual(result, ['gpt-4', '__custom__']);
});

test('filteredModelOptions with no matches and no current model returns empty', () => {
    const result = filteredModelOptions('', ['gpt-4', 'claude-3'], 'zzz');
    assert.deepStrictEqual(result, []);
});

test('filteredModelOptions filter trims whitespace before matching', () => {
    const result = filteredModelOptions('', ['gpt-4', 'claude-3'], '  gpt  ');
    assert.deepStrictEqual(result, ['gpt-4']);
});
