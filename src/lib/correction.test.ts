import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveWithCorrection } from './correction.ts';

test('invalid first reply triggers one corrected retry', async () => {
  let calls = 0;
  const request = async (_system: string) => {
    calls++;
    return calls === 1
      ? '<widget type="alert" variant="bogus">x</widget>'
      : 'Fixed: <widget type="alert" variant="info">ok</widget>';
  };
  const res = await resolveWithCorrection(request, { maxRetries: 1 });
  assert.equal(calls, 2);
  assert.equal(res.text, 'Fixed: <widget type="alert" variant="info">ok</widget>');
  assert.equal(res.retried, 1);
  assert.ok(!res.invalid.length);
});

test('retry request carries the [System Error] in its system prompt', async () => {
  const systems: string[] = [];
  const request = async (system: string) => {
    systems.push(system);
    return systems.length === 1 ? '<widget type="image" />' : 'ok';
  };
  await resolveWithCorrection(request, { maxRetries: 1 });
  assert.ok(systems[1].includes('[System Error]'));
  assert.ok(systems[1].includes("widget 'image'"));
  assert.ok(systems[1].includes('Please retry.'));
});

test('retry budget exhausted: keeps the last reply and reports invalid widgets', async () => {
  const request = async () => '<widget type="panel">';
  const res = await resolveWithCorrection(request, { maxRetries: 1 });
  assert.equal(res.text, '<widget type="panel">');
  assert.equal(res.retried, 1);
  assert.ok(res.invalid.length > 0);
});

test('valid first reply never retries', async () => {
  let calls = 0;
  const request = async () => {
    calls++;
    return 'plain text';
  };
  const res = await resolveWithCorrection(request, { maxRetries: 1 });
  assert.equal(calls, 1);
  assert.equal(res.retried, 0);
});

test('unclosed widget syntax (parser-flagged text) also triggers a retry', async () => {
  let calls = 0;
  const request = async () => {
    calls++;
    return '<widget type="panel" title="T">never closed';
  };
  const res = await resolveWithCorrection(request, { maxRetries: 1 });
  assert.equal(calls, 2);
  assert.equal(res.retried, 1);
  assert.ok(res.invalid.length > 0);
});

test('two-argument overload with explicit initial text', async () => {
  let calls = 0;
  const initialText = '<widget type="alert" variant="bogus">x</widget>';
  const request = async (_system: string) => {
    calls++;
    return 'Fixed: <widget type="alert" variant="info">ok</widget>';
  };
  const res = await resolveWithCorrection(initialText, request, { maxRetries: 1 });
  assert.equal(calls, 1);
  assert.equal(res.text, 'Fixed: <widget type="alert" variant="info">ok</widget>');
  assert.equal(res.retried, 1);
  assert.ok(!res.invalid.length);
});

test('maxRetries 0: no retries, single attempt', async () => {
  let calls = 0;
  const request = async () => {
    calls++;
    return '<widget type="alert" variant="bogus">x</widget>';
  };
  const res = await resolveWithCorrection(request, { maxRetries: 0 });
  assert.equal(calls, 1);
  assert.equal(res.retried, 0);
  assert.ok(res.invalid.length > 0);
});

test('nested invalid inside a valid panel triggers a corrected retry', async () => {
  let calls = 0;
  const request = async (_system: string) => {
    calls++;
    return calls === 1
      ? '<widget type="panel" title="T">\nIntro\n\n<widget type="image" />\n</widget>'
      : '<widget type="panel" title="T">\nIntro\n</widget>';
  };
  const res = await resolveWithCorrection(request, { maxRetries: 1 });
  assert.equal(calls, 2);
  assert.equal(res.retried, 1);
  assert.ok(!res.invalid.length);
});
