import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSteps } from './steps.ts';

test('bolded title with body on the same line (taught format)', () => {
  const steps = parseSteps(
    [
      '**Step 1 - Ask** Type a question that needs a procedure.',
      '**Step 2 - Explore** Hover or click a chart.',
      '**Step 3 - Act** Click action buttons to follow up.',
    ].join('\n'),
  );
  assert.equal(steps.length, 3);
  assert.deepEqual(
    steps.map((s) => s.n),
    [1, 2, 3],
  );
  assert.deepEqual(
    steps.map((s) => s.title),
    ['Step 1 - Ask', 'Step 2 - Explore', 'Step 3 - Act'],
  );
  assert.deepEqual(
    steps.map((s) => s.body),
    [
      ['Type a question that needs a procedure.'],
      ['Hover or click a chart.'],
      ['Click action buttons to follow up.'],
    ],
  );
});

test('whole-line bolded title with body on following lines', () => {
  const steps = parseSteps('**Install**\nRun npm i\n\n**Configure**\nSet the key');
  assert.equal(steps.length, 2);
  assert.equal(steps[0].title, 'Install');
  assert.deepEqual(steps[0].body, ['Run npm i', '']);
  assert.equal(steps[1].title, 'Configure');
});

test('numbered steps keep their numbers and collect body lines', () => {
  const steps = parseSteps('1. First\nsome detail\n2. Second\nmore detail');
  assert.equal(steps.length, 2);
  assert.deepEqual(
    steps.map((s) => s.n),
    [1, 2],
  );
  assert.deepEqual(
    steps.map((s) => s.title),
    ['First', 'Second'],
  );
  assert.deepEqual(steps[0].body, ['some detail']);
});

test('empty or blank content yields no steps', () => {
  assert.deepEqual(parseSteps(''), []);
  assert.deepEqual(parseSteps('   '), []);
});

test('bare text before any step becomes a step with that body', () => {
  const steps = parseSteps('just some text');
  assert.equal(steps.length, 1);
  assert.equal(steps[0].title, 'Step');
  assert.deepEqual(steps[0].body, ['just some text']);
});

test('bolded title with no body text is still a step', () => {
  const steps = parseSteps('**Only a title**');
  assert.equal(steps.length, 1);
  assert.equal(steps[0].title, 'Only a title');
  assert.deepEqual(steps[0].body, []);
});

test('numbered step format "1)" with parenthesis instead of dot', () => {
  const steps = parseSteps('1) First\nsome detail\n2) Second\nmore detail');
  assert.equal(steps.length, 2);
  assert.deepEqual(
    steps.map((s) => s.n),
    [1, 2],
  );
  assert.deepEqual(
    steps.map((s) => s.title),
    ['First', 'Second'],
  );
  assert.deepEqual(steps[0].body, ['some detail']);
  assert.deepEqual(steps[1].body, ['more detail']);
});
