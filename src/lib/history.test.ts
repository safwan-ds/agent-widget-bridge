import { test } from 'node:test';
import assert from 'node:assert/strict';
import { msg } from './_test-helpers.ts';
import { estimateTokens, prepareHistory } from './history.ts';

test('estimateTokens is roughly 4 chars per token', () => {
  assert.equal(estimateTokens('hello'), 2); // 5 chars -> ceil(5/4)
  assert.equal(estimateTokens(''), 0);
});

test('estimateTokens counts non-ASCII double', () => {
  assert.ok(estimateTokens('é'.repeat(8)) > estimateTokens('a'.repeat(8)));
});

test('prepareHistory keeps the newest messages within budget, chronological', () => {
  const msgs = [msg(1, 'x'), msg(2, 'x'), msg(3, 'x'), msg(4, 'x'), msg(5, 'x')];
  const history = prepareHistory(msgs, 3); // 1 token each, budget 3
  assert.deepStrictEqual(
    history.map((m) => m.content),
    ['x', 'x', 'x'],
  );
  assert.deepStrictEqual(
    history.map((m) => m.role),
    ['user', 'assistant', 'user'],
  ); // ids 3,4,5
});

test('prepareHistory drops the oldest first', () => {
  const msgs = [msg(1, 'old'), msg(2, 'mid'), msg(3, 'new')];
  const history = prepareHistory(msgs, 2);
  assert.deepStrictEqual(
    history.map((m) => m.content),
    ['mid', 'new'],
  );
});

test('prepareHistory always keeps the newest message even if oversized', () => {
  const big = msg(1, 'x'.repeat(200)); // ~50 tokens
  const history = prepareHistory([big], 10);
  assert.equal(history.length, 1);
  assert.equal(history[0].content, 'x'.repeat(200));
});

test('prepareHistory returns empty for empty input', () => {
  assert.deepStrictEqual(prepareHistory([]), []);
});

test('prepareHistory honors a custom budget, dropping the oldest to fit', () => {
  const msgs = [
    msg(1, 'x'.repeat(400)), // 100 tokens — oldest, too big once two fit
    msg(2, 'y'.repeat(80)), // 20 tokens
    msg(3, 'z'.repeat(80)), // 20 tokens
  ];
  const history = prepareHistory(msgs, 100);
  const total = history.reduce((sum, m) => sum + estimateTokens(m.content), 0);
  assert.ok(total <= 100);
  assert.deepStrictEqual(
    history.map((m) => m.content),
    ['y'.repeat(80), 'z'.repeat(80)],
  );
  assert.deepStrictEqual(
    history.map((m) => m.role),
    ['assistant', 'user'],
  ); // ids 2,3 — oldest dropped
});
