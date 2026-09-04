import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Widget } from './types.ts';
import { parseWidgets } from './parse.ts';
import { collectInvalid, collectInvalidDeep, sanitizeWidgets, validateWidget } from './validate.ts';

function parse(content: string): Widget[] {
  return sanitizeWidgets(parseWidgets(content));
}

test('valid image widget passes (http + sample path)', () => {
  assert.equal(
    validateWidget({ type: 'image', attrs: { url: '/samples/architecture.svg', size: 'md' } })
      .valid,
    true,
  );
  assert.equal(
    validateWidget({ type: 'image', attrs: { url: 'https://example.com/img.png' } }).valid,
    true,
  );
});

test('image with missing url is downgraded to text', () => {
  const widgets = parse('before <widget type="image" alt="no url" /> after');
  assert.ok(widgets.every((b) => b.type === 'text'));
  assert.ok(widgets.some((b) => (b.content ?? '').includes('<widget type="image')));
});

test('image with invalid url scheme is downgraded', () => {
  const widgets = parse('<widget type="image" url="ftp://nope/x.svg" />');
  assert.equal(widgets[0].type, 'text');
});

test('image with invalid size enum is downgraded', () => {
  assert.equal(
    validateWidget({ type: 'image', attrs: { url: '/samples/a.svg', size: 'huge' } }).valid,
    false,
  );
});

test('panel with valid attrs passes', () => {
  assert.equal(
    validateWidget({
      type: 'panel',
      attrs: { title: 'T', variant: 'warning', open: 'true' },
      content: 'x',
    }).valid,
    true,
  );
});

test('panel without title is downgraded', () => {
  const widgets = parse('<widget type="panel" variant="info">body</widget>');
  assert.equal(widgets[0].type, 'text');
  assert.ok((widgets[0].content ?? '').includes('</widget>'));
});

test('panel with invalid variant enum is downgraded', () => {
  const widgets = parse('<widget type="panel" title="T" variant="nuclear">body</widget>');
  assert.equal(widgets[0].type, 'text');
});

test('panel with invalid open value is downgraded', () => {
  const widgets = parse('<widget type="panel" title="T" open="maybe">body</widget>');
  assert.equal(widgets[0].type, 'text');
});

test('alert with valid variant passes', () => {
  assert.equal(
    validateWidget({ type: 'alert', attrs: { variant: 'danger' }, content: 'x' }).valid,
    true,
  );
});

test('alert with unknown variant is downgraded', () => {
  const widgets = parse('<widget type="alert" variant="blue">boom</widget>');
  assert.equal(widgets[0].type, 'text');
});

test('alert with variant="default" is downgraded (default is panel-only)', () => {
  assert.equal(
    validateWidget({ type: 'alert', attrs: { variant: 'default' }, content: 'x' }).valid,
    false,
  );
  const widgets = parse('<widget type="alert" variant="default">boom</widget>');
  assert.equal(widgets[0].type, 'text');
});

test('panel with variant="default" passes', () => {
  assert.equal(
    validateWidget({
      type: 'panel',
      attrs: { title: 'T', variant: 'default' },
      content: 'x',
    }).valid,
    true,
  );
});

test('downgraded literal round-trips quoted attrs with backslash escapes', () => {
  const bad = {
    type: 'panel',
    attrs: { title: 'say "hi"', variant: 'nuclear' },
    content: 'x',
  } as const;
  assert.equal(validateWidget({ ...bad, attrs: { ...bad.attrs } }).valid, false);
  const [down] = sanitizeWidgets([{ ...bad, attrs: { ...bad.attrs } }]);
  assert.equal(down.type, 'text');
  assert.ok(!down.content?.includes('&quot;'), 'must not leak HTML entities');
  assert.ok(down.content?.includes('title="say \\"hi\\""'), 'must use backslash escapes');
  // Re-parsing the literal recovers the original attr values.
  const [re] = parseWidgets(down.content ?? '');
  assert.equal(re.type, 'panel');
  assert.equal(re.attrs.title, 'say "hi"');
});

test('chart with valid inline data attribute passes', () => {
  const widgets = parse(
    '<widget type="chart" chartType="bar" data="[{\\"label\\":\\"A\\",\\"value\\":10}]"></widget>',
  );
  assert.equal(widgets[0].type, 'chart');
});

test('chart with valid content lines passes', () => {
  const widgets = parse('<widget type="chart" chartType="donut">\nA,10\nB,20\n</widget>');
  assert.equal(widgets[0].type, 'chart');
});

test('attr values with escaped quotes parse correctly', () => {
  const content =
    '<widget type="chart" chartType="bar" data="[{\\"label\\":\\"A\\",\\"value\\":10}]"></widget>';
  const widgets = parse(content);
  assert.equal(widgets[0].type, 'chart');
});

test('angle brackets inside quoted attr values do not end the tag', () => {
  const content =
    '<widget type="chart" chartType="bar" data="[{\\"label\\":\\"<x>\\",\\"value\\":10}]" title="> not an end"></widget>';
  const widgets = parse(content);
  assert.equal(widgets[0].type, 'chart');
  assert.equal(widgets[0].attrs.title, '> not an end');
});

test('chart with invalid type enum is downgraded', () => {
  const widgets = parse('<widget type="chart" chartType="pie">\nA,10\n</widget>');
  assert.equal(widgets[0].type, 'text');
});

test('chart with garbage data attribute is downgraded', () => {
  const widgets = parse('<widget type="chart" chartType="bar" data="not-json">\nA,10\n</widget>');
  assert.equal(widgets[0].type, 'text');
});

test('chart with non-numeric content lines is downgraded', () => {
  const widgets = parse('<widget type="chart" chartType="bar">\nA,ten\n</widget>');
  assert.equal(widgets[0].type, 'text');
});

test('action with valid copy/url/prompt lines passes', () => {
  const content = 'Copy|copy:hi\nOpen|url:https://opencode.ai\nAsk|prompt:what next?';
  assert.equal(validateWidget({ type: 'action', attrs: {}, content }).valid, true);
});

test('action with empty content is downgraded', () => {
  const widgets = parse('<widget type="action" title="X"></widget>');
  assert.equal(widgets[0].type, 'text');
});

test('action with malformed line is downgraded', () => {
  const widgets = parse('<widget type="action">this line has no pipe</widget>');
  assert.equal(widgets[0].type, 'text');
});

test('action with relative url is downgraded', () => {
  const widgets = parse('<widget type="action">\nOpen|url:/local/path\n</widget>');
  assert.equal(widgets[0].type, 'text');
});

test('steps passes regardless of content', () => {
  const widgets = parse('<widget type="steps" title="S">\n**Step 1 - Do** thing\n</widget>');
  assert.equal(widgets[0].type, 'steps');
});

test('yesno self-closing and paired both pass', () => {
  const self = parse('question? <widget type="yesno" />');
  assert.equal(self.filter((b) => b.type === 'yesno').length, 1);
  const paired = parse('<widget type="yesno">Is this ok?</widget>');
  assert.equal(paired[0].type, 'yesno');
  assert.equal(paired[0].content, 'Is this ok?');
});

test('choice with question and options passes', () => {
  const widgets = parse('<widget type="choice">\nPick one\n\nRed|red\nBlue|blue\n</widget>');
  assert.equal(widgets[0].type, 'choice');
  assert.ok((widgets[0].content ?? '').includes('Red|red'));
});

test('choice without question but with options passes', () => {
  const widgets = parse('<widget type="choice">\nRed|red\nBlue|blue\n</widget>');
  assert.equal(widgets[0].type, 'choice');
});

test('choice with a piped line before real options still validates', () => {
  // A line containing a pipe parses as an option in both the validator and
  // the component, so it never desyncs them; the widget stays valid as long as
  // every line after the first option is a well-formed Label|value line.
  const widgets = parse('<widget type="choice">\nChoose\nPick | one\nA|apple\nB|banana\n</widget>');
  assert.equal(widgets[0].type, 'choice');
});

test('choice without any option line is downgraded', () => {
  const widgets = parse('<widget type="choice">\nJust a question, no options\n</widget>');
  assert.equal(widgets[0].type, 'text');
  assert.ok((widgets[0].content ?? '').includes('</widget>'));
});

test('choice with malformed line after the first option is downgraded', () => {
  const widgets = parse('<widget type="choice">\nA|apple\nthis line is not an option\n</widget>');
  assert.equal(widgets[0].type, 'text');
});

test('choice with empty option value is downgraded', () => {
  const widgets = parse('<widget type="choice">\nA|\n</widget>');
  assert.equal(widgets[0].type, 'text');
});

test('unknown widget type is kept as literal text', () => {
  const widgets = parse('<widget type="video" url="x">body</widget>');
  assert.equal(widgets.length, 1);
  assert.equal(widgets[0].type, 'text');
});

test('terminal is valid with content', () => {
  const widget = {
    type: 'terminal' as const,
    attrs: { title: 'Build' },
    content: '$ npm run build\nok',
  };
  assert.equal(validateWidget(widget).valid, true);
});

test('terminal without content lines downgrades', () => {
  const out = sanitizeWidgets([{ type: 'terminal' as const, attrs: {}, content: '   \n ' }]);
  assert.equal(out[0].type, 'text');
  assert.equal(out[0].invalid, true);
});

test('mermaid is valid with a flowchart source', () => {
  const widget = {
    type: 'mermaid' as const,
    attrs: { title: 'Flow' },
    content: 'flowchart LR\n  A[Start] --> B{Decide}\n  B -->|yes| C[Go]',
  };
  assert.equal(validateWidget(widget).valid, true);
});

test('mermaid accepts leading %% comment lines before the diagram type', () => {
  const widget = {
    type: 'mermaid' as const,
    attrs: {},
    content: '%% a comment\nsequenceDiagram\n  A->>B: ping',
  };
  assert.equal(validateWidget(widget).valid, true);
});

test('mermaid without source lines downgrades', () => {
  const out = sanitizeWidgets([
    { type: 'mermaid' as const, attrs: {}, content: '   \n%% just a comment' },
  ]);
  assert.equal(out[0].type, 'text');
  assert.equal(out[0].invalid, true);
  assert.ok((out[0].errors ?? []).some((e) => e.includes('no diagram source')));
});

test('mermaid with an unrecognized diagram type downgrades', () => {
  const out = sanitizeWidgets([
    { type: 'mermaid' as const, attrs: {}, content: 'pikachu diagram\nA --> B' },
  ]);
  assert.equal(out[0].type, 'text');
  assert.equal(out[0].invalid, true);
  assert.ok((out[0].errors ?? []).some((e) => e.includes('unrecognized diagram type')));
});

test('mermaid with empty title attr downgrades', () => {
  const widget = { type: 'mermaid' as const, attrs: { title: '  ' }, content: 'pie\n  "A": 1' };
  assert.equal(validateWidget(widget).valid, false);
});

test('unclosed panel is literal text (no crash)', () => {
  const widgets = parse('hi <widget type="panel" title="T"> never closed');
  assert.equal(widgets[0].type, 'text');
});

test('valid widgets survive, invalid ones are downgraded in same message', () => {
  const content = [
    'Intro.',
    '<widget type="alert" variant="success">ok</widget>',
    '<widget type="alert" variant="purple">bad</widget>',
    '<widget type="image" url="/samples/architecture.svg" alt="good" />',
    '<widget type="image" alt="no url" />',
  ].join('\n');
  const types = parse(content).map((b) => b.type);
  assert.deepStrictEqual(types, ['text', 'alert', 'text', 'image', 'text']);
});

test('garbage input never crashes and yields text only', () => {
  const inputs = [
    '',
    '   ',
    '<widget',
    '<widget type=',
    '<widget type="x"',
    '<widget/>',
    '</widget>',
  ];
  for (const input of inputs) {
    const widgets = parse(input);
    assert.ok(Array.isArray(widgets));
    for (const b of widgets)
      assert.ok(
        [
          'text',
          'image',
          'divider',
          'yesno',
          'choice',
          'panel',
          'alert',
          'code',
          'chart',
          'steps',
          'action',
        ].includes(b.type),
      );
  }
});

test('text around valid widgets is preserved', () => {
  const widgets = parse('Hello world\n<widget type="divider" />\nGoodbye');
  assert.equal(widgets[0].type, 'text');
  assert.equal(widgets[0].content, 'Hello world\n');
  assert.equal(widgets[1].type, 'divider');
  assert.equal(widgets[2].content, '\nGoodbye');
});

test('sanitizeWidgets attaches errors to downgraded widgets', () => {
  const bad: Widget = { type: 'chart', attrs: { chartType: 'bar' }, content: 'not,valid,data' };
  const out = sanitizeWidgets([bad])[0];
  assert.equal(out.type, 'text');
  assert.equal(out.invalid, true);
  assert.ok((out.errors ?? []).some((e: string) => e.includes('could not parse data')));
});

test('valid widgets carry no errors', () => {
  const ok: Widget = { type: 'panel', attrs: { title: 'T' }, content: 'x' };
  const out = sanitizeWidgets([ok])[0];
  assert.equal(out.errors, undefined);
  assert.equal(out.type, 'panel');
});

test('collectInvalid returns exactly the invalid widgets with their errors', () => {
  const widgets: Widget[] = [
    { type: 'text', attrs: {}, content: 'hello' },
    { type: 'panel', attrs: { title: 'T' }, content: 'ok' },
    { type: 'image', attrs: {}, content: '' },
    { type: 'chart', attrs: { chartType: 'bar' }, content: 'x' },
  ];
  const out = collectInvalid(widgets);
  assert.equal(out.length, 2);
  assert.deepStrictEqual(out[0].widget, widgets[2]);
  assert.ok(out[0].errors.some((e) => e.includes('missing required url')));
  assert.ok(out[1].errors.some((e) => e.includes('could not parse data')));
});

test('collectInvalid returns [] for a clean reply', () => {
  const widgets: Widget[] = [
    { type: 'text', attrs: {}, content: 'hi' },
    { type: 'divider', attrs: {} },
    { type: 'image', attrs: { url: '/samples/architecture.svg' } },
  ];
  assert.deepStrictEqual(collectInvalid(widgets), []);
});

test('collectInvalidDeep finds invalid widgets nested inside a valid panel', () => {
  const reply = '<widget type="panel" title="T">\nIntro\n\n<widget type="image" />\n</widget>';
  const widgets = parseWidgets(reply);
  assert.deepStrictEqual(collectInvalid(widgets), []);
  const deep = collectInvalidDeep(widgets);
  assert.equal(deep.length, 1);
  assert.ok(deep[0].errors.some((e) => e.includes('missing required url')));
});

test('collectInvalidDeep returns [] for a clean nested reply', () => {
  const reply =
    '<widget type="panel" title="T">\nIntro `<widget …>` mention\n\n<widget type="divider" />\n</widget>';
  assert.deepStrictEqual(collectInvalidDeep(parseWidgets(reply)), []);
});
