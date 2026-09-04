import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildCorrectionPrompt } from './feedback.ts';
import type { InvalidWidget } from './validate.ts';

test('correction names the widget, the error, and retries', () => {
  const invalid: InvalidWidget[] = [
    {
      widget: { type: 'chart', attrs: { type: 'bar' }, content: 'x' },
      errors: ['chart: could not parse data'],
    },
  ];
  const out = buildCorrectionPrompt(invalid);
  assert.ok(out.includes('[System Error]'));
  assert.ok(out.includes("widget 'chart'"));
  assert.ok(out.includes('chart: could not parse data'));
  assert.ok(out.includes('Expected:'));
  assert.ok(out.includes('Please retry.'));
});

test('empty input yields empty correction', () => {
  assert.equal(buildCorrectionPrompt([]), '');
});

test('multiple invalid widgets each get their own correction line', () => {
  const invalid: InvalidWidget[] = [
    { widget: { type: 'image', attrs: {}, content: '' }, errors: ['image: missing required url'] },
    {
      widget: { type: 'panel', attrs: { variant: 'nope' }, content: 'x' },
      errors: ['panel: invalid variant "nope"'],
    },
  ];
  const out = buildCorrectionPrompt(invalid);
  assert.equal(out.split('\n').length, 2);
  assert.ok(out.includes("widget 'image'"));
  assert.ok(out.includes("widget 'panel'"));
});

test('malformed-syntax text nodes get a generic correction (no bogus signature)', () => {
  const invalid: InvalidWidget[] = [
    {
      widget: { type: 'text', attrs: {}, content: '<widget type="pane', invalid: true },
      errors: ['unclosed or malformed widget syntax'],
    },
  ];
  const out = buildCorrectionPrompt(invalid);
  assert.ok(out.includes('[System Error]'));
  assert.ok(out.includes('malformed widget syntax'));
  assert.ok(!out.includes('Expected: text'), 'must not emit a nonsense text signature');
  assert.ok(out.includes('Please retry.'));
});
