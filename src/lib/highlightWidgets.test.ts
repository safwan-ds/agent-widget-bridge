import { test } from 'node:test';
import assert from 'node:assert/strict';
import { highlightWidgets } from './highlightWidgets.ts';

test('wraps widget tags in spans', () => {
  const out = highlightWidgets('hi <widget type="alert" variant="warning">careful</widget> bye');
  assert.ok(
    out.includes('<span class="rp-tag">&lt;widget type="alert" variant="warning"&gt;</span>'),
  );
  assert.ok(out.includes('<span class="rp-tag">&lt;/widget&gt;</span>'));
});

test('escapes HTML before highlighting', () => {
  const out = highlightWidgets('<script>alert(1)</script> <widget type="code">a<b</widget>');
  assert.ok(!out.includes('<script>'));
  assert.ok(out.includes('&lt;script&gt;'));
});

test('malformed tag text is escaped, not wrapped', () => {
  const out = highlightWidgets('<widget type="ba');
  assert.ok(!out.includes('rp-tag'));
  assert.ok(out.includes('&lt;widget type="ba'));
});

test('empty string returns empty string', () => {
  const out = highlightWidgets('');
  assert.equal(out, '');
});

test('text with no widget tags passes through unchanged (except escaping)', () => {
  const out = highlightWidgets('Hello world, no tags here');
  assert.equal(out, 'Hello world, no tags here');
  assert.ok(!out.includes('rp-tag'));
});

test('multiple widget tags in one string are all highlighted', () => {
  const out = highlightWidgets(
    '<widget type="alert" variant="info">first</widget> and <widget type="code" language="js">second</widget>',
  );
  const matches = out.match(/class="rp-tag"/g);
  assert.equal(matches?.length, 4);
});

test('widget tags with nested content retain the nested text', () => {
  const out = highlightWidgets('<widget type="code" language="ts">const x: number = 42;</widget>');
  assert.ok(out.includes('rp-tag'));
  assert.ok(out.includes('const x: number = 42;'));
});
