import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  findFences,
  findInlineCodeSpans,
  findPendingWidget,
  normalizeShorthandTags,
  parseWidgets,
  parseWidgetsStreaming,
} from './parse.ts';
import { sanitizeWidgets } from './validate.ts';

test('complete content has no pending widget', () => {
  const content =
    'See this: <widget type="chart" chartType="bar" title="Sales">\nJan,12\nFeb,19\n</widget>\n\nDone.';
  assert.equal(findPendingWidget(content), null);
  const r = parseWidgetsStreaming(content);
  assert.deepEqual(r.widgets, parseWidgets(content));
  assert.equal(r.pending, null);
});

test('chart widget mid-stream withholds raw tag and data, reports pending', () => {
  const content =
    'Here are sales:\n\n<widget type="chart" chartType="bar" title="Sales">\nJan,12\nFeb,19';
  const pending = findPendingWidget(content);
  assert.ok(pending);
  assert.equal(pending.type, 'chart');
  assert.equal(pending.rawType, 'chart');

  const r = parseWidgetsStreaming(content);
  // Widget tags never leak into rendered widgets.
  assert.equal(
    r.widgets.some((b) => (b.content ?? '').includes('<widget')),
    false,
  );
  // Data lines mid-stream are withheld too.
  assert.equal(
    r.widgets.some((b) => (b.content ?? '').includes('Jan,12')),
    false,
  );
  // Complete prose before the tag is still rendered.
  assert.ok(
    r.widgets.some((b) => b.type === 'text' && (b.content ?? '').includes('Here are sales')),
  );
});

test('opening tag not terminated yet still reports pending', () => {
  const content = '<widget type="chart" chartType="ba';
  const pending = findPendingWidget(content);
  assert.ok(pending);
  assert.equal(pending.type, null);
  assert.equal(pending.rawType, 'chart');
  const r = parseWidgetsStreaming(content);
  // An empty text widget is the placeholder-free equivalent of nothing.
  assert.deepEqual(r.widgets, [{ type: 'text', attrs: {}, content: '' }]);
});

test('complete self-closing image is not pending', () => {
  const content = '<widget type="image" url="/samples/architecture.svg" alt="diagram" />';
  assert.equal(findPendingWidget(content), null);
  const r = parseWidgetsStreaming(content);
  assert.equal(r.widgets[0].type, 'image');
});

test('self-closing image mid-tag is pending', () => {
  const content = '<widget type="image" url="/samples/architecture';
  const pending = findPendingWidget(content);
  assert.ok(pending);
  assert.equal(pending.rawType, 'image');
});

test('closed widget followed by pending widget keeps earlier content', () => {
  const content = '<widget type="divider" />\n\nSummary text\n\n<widget type="panel" title="P"';
  const pending = findPendingWidget(content);
  assert.ok(pending);
  assert.equal(pending.rawType, 'panel');
  const r = parseWidgetsStreaming(content);
  // divider + summary text survive; the panel tag is withheld.
  assert.equal(
    r.widgets.some((b) => b.type === 'divider'),
    true,
  );
  assert.ok(r.widgets.some((b) => b.type === 'text' && (b.content ?? '').includes('Summary text')));
  assert.equal(
    r.widgets.some((b) => (b.content ?? '').includes('<widget')),
    false,
  );
});

test('unclosed code widget containing a nested tag reports the code widget', () => {
  const content = '<widget type="code">\nconst s = "<widget type="widget">";\nmore code';
  const pending = findPendingWidget(content);
  assert.ok(pending);
  assert.equal(pending.rawType, 'code');
});

test('unclosed choice widget reports pending; closed choice is not pending', () => {
  const open = 'Pick one:\n\n<widget type="choice">\nRed|red\nBlue|blue';
  const pending = findPendingWidget(open);
  assert.ok(pending);
  assert.equal(pending.rawType, 'choice');
  const r = parseWidgetsStreaming(open);
  // Mid-stream options are withheld; the prose before the tag survives.
  assert.equal(
    r.widgets.some((b) => (b.content ?? '').includes('Red|red')),
    false,
  );
  assert.ok(r.widgets.some((b) => b.type === 'text' && (b.content ?? '').includes('Pick one')));

  const closed = '<widget type="choice">\nRed|red\nBlue|blue\n</widget>';
  assert.equal(findPendingWidget(closed), null);
  const done = parseWidgetsStreaming(closed);
  assert.equal(done.pending, null);
  assert.equal(done.widgets[0].type, 'choice');
});

test('same-type widgets nest: a panel inside a panel parses both', () => {
  const content = [
    'Intro',
    '<widget type="panel" title="outer" open="true">',
    'bullets',
    '<widget type="alert" variant="info">note</widget>',
    '<widget type="panel" title="inner">',
    'deep body',
    '</widget>',
    '</widget>',
    'Outro',
  ].join('\n');
  const widgets = parseWidgets(content);
  assert.deepEqual(
    widgets.map((b) => b.type),
    ['text', 'panel', 'text'],
  );
  const outer = widgets[1];
  assert.equal(outer.attrs.title, 'outer');
  const inner = parseWidgets(outer.content ?? '');
  assert.deepEqual(
    inner.map((b) => b.type),
    ['text', 'alert', 'panel'],
  );
  assert.equal(inner[2].attrs.title, 'inner');
  // The outer close tag never leaks as literal top-level text.
  assert.ok(!widgets.some((b) => b.type === 'text' && (b.content ?? '').includes('</widget>')));
});

test('unclosed same-type nesting still renders as literal text', () => {
  const content = '<widget type="panel">a <widget type="panel">b';
  const widgets = parseWidgets(content);
  assert.ok(widgets.every((b) => b.type === 'text'));
  assert.ok(widgets.some((b) => (b.content ?? '').includes('<widget type="panel"')));
});

test('unknown widget type is flagged invalid', () => {
  const widgets = parseWidgets('before <widget type="kanban">items</widget> after');
  const flagged = widgets.find((b) => b.invalid);
  assert.ok(flagged, 'expected an invalid text widget');
  assert.match(flagged!.content ?? '', /<widget type="kanban">/);
});

test('pending skips a complete same-type nested widget', () => {
  // Outer panel still open (no outer close yet); the inner panel is complete.
  const content = '<widget type="panel">x<widget type="panel">y</widget> more';
  const pending = findPendingWidget(content);
  assert.ok(pending);
  assert.equal(pending.rawType, 'panel');
});

test('literal <widget> text inside a complete widget is not pending', () => {
  // A model explaining the protocol writes <widget type="widget"> as an example
  // inside a panel body — that must not be treated as a pending top-level widget.
  const content =
    '<widget type="panel" title="Layer by layer">The reply carries <widget type="widget"></widget> tags that the client parses.</widget>';
  assert.equal(findPendingWidget(content), null);
  const r = parseWidgetsStreaming(content);
  assert.equal(r.pending, null);
  const panel = r.widgets.find((b) => b.type === 'panel');
  assert.ok(panel, 'panel widget present');
  assert.ok((panel.content ?? '').includes('<widget type="widget">'));
  // No raw RP text leaks at top level.
  assert.equal(
    r.widgets.some((b) => (b.content ?? '').includes('<widget type="panel')),
    false,
  );
});

function assertArchitectureWidgets(r: ReturnType<typeof parseWidgetsStreaming>, msg: string) {
  assert.equal(findPendingWidget(msg), null);
  assert.equal(r.pending, null);
  const types = r.widgets.map((b) => b.type);
  assert.ok(types.includes('image'), 'image widget');
  assert.ok(types.includes('panel'), 'panel widget');
  assert.ok(types.includes('alert'), 'alert widget');
  assert.ok(types.includes('yesno'), 'yesno widget');
  assert.equal(
    r.widgets.some((b) => b.type === 'text' && (b.content ?? '').includes('<widget')),
    false,
  );
}

test('architecture-style message with protocol explanation renders fully', () => {
  // Mirrors the reported render: the model explains the protocol by writing
  // literal <widget> inside the CLOSED panel body, then alert + yesno follow.
  const content = [
    'Here is a diagram:',
    '',
    '<widget type="image" url="/samples/architecture.svg" alt="Diagram" caption="Architecture" size="lg" />',
    '',
    'This diagram shows the architecture.',
    '',
    '<widget type="panel" title="Layer by layer" variant="info" open="true">',
    '**1. Client** — everything runs in the browser.',
    '**2. Render Protocol** — the reply carries <widget type="widget">…</widget> tags that the client parses as they arrive.',
    '</widget>',
    '',
    '<widget type="alert" variant="info">',
    'Keys never leave the browser.',
    '</widget>',
    '',
    'Would you like the pipeline diagram?',
    '',
    '<widget type="yesno">Show the pipeline diagram?</widget>',
  ].join('\n');

  const r = parseWidgetsStreaming(content);
  assertArchitectureWidgets(r, content);
});

test('pending panel wins over a literal inside its own streaming content', () => {
  const content = '<widget type="panel" title="T">The reply carries <widget type="widget"> tags';
  const pending = findPendingWidget(content);
  assert.ok(pending);
  assert.equal(pending.rawType, 'panel');
});

test('unclosed tag in top-level prose is only pending while streaming', () => {
  // A bare literal <widget> in open prose is indistinguishable from a real widget
  // start mid-stream — that is why the renderer gates the placeholder on
  // streaming. A finished message parses literally and keeps it as text.
  const content = 'The reply carries <widget type="widget"> tags.';
  assert.ok(findPendingWidget(content), 'streaming parse would show indicator');
  const widgets = parseWidgets(content);
  assert.ok(widgets.length > 0);
  assert.ok(
    widgets.every((b) => b.type === 'text'),
    'finished message renders as text',
  );
  assert.ok(widgets.some((b) => (b.content ?? '').includes('<widget type="widget">')));
});

test('tag mentioned in inline code is never pending, even mid-stream', () => {
  // Backtick spans are complete literal text — unlike a bare prose tag, there
  // is nothing ambiguous for the streaming placeholder to wait on.
  const content = 'The reply carries `<widget type="widget">` tags.';
  assert.equal(findPendingWidget(content), null);
});

test('verbatim architecture message renders every widget (reported bug)', () => {
  const content = [
    "Here's the architecture diagram:",
    '',
    '<widget type="image" url="/samples/architecture.svg" alt="System architecture diagram" caption="Widget system architecture" size="lg" />',

    'This diagram shows the overall architecture of the **Widget Bridge** app — a browser-based AI chat interface that renders replies as interactive UI widgets rather than plain text.',

    '<widget type="panel" title="Layer by layer" variant="info" open="true">',
    '**1. Client (Browser)**',
    'The entire app runs in your browser. The chat UI streams replies and parses Render Protocol (RP) widgets — text, images, panels, charts, steps, action buttons — and renders them as rich elements in real time.',

    '**2. Render Protocol**',
    'The reply carries <widget type="widget"></widget> tags that the client parses as they arrive. In **text mode** (RP), widgets stream incrementally.',
    '',
    '**3. LLM Providers**',
    'Your own API keys are used directly from the browser — nothing is proxied through a server:',
    '- **OpenAI** — gpt-4o, gpt-4.1, o3-mini, and more',
    '- **Groq** — llama-3.3-70b, mixtral-8x7b',
    '- **OpenRouter** — gpt-4o, claude-3.5-sonnet, llama-3.3-70b',
    '- **Anthropic** — claude-3-5-sonnet, haiku, opus',
    '</widget>',
    '',
    '<widget type="alert" variant="info">',
    'A key design point: your API keys never leave the browser — all requests are browser-direct.',
    '</widget>',
    '',
    'The architecture keeps things simple: a lightweight client, a flexible rendering protocol, and pluggable model providers — all configured in Settings.',
    '',
    'Would you like to see the CI/CD pipeline diagram next?',
    '',
    '<widget type="yesno">',
    'Show the pipeline diagram (<widget type="image" url="/samples/pipeline.svg" />)?',
    '</widget>',
  ].join('\n');

  const r = parseWidgetsStreaming(content);
  assertArchitectureWidgets(r, content);
  const panel = r.widgets.find((b) => b.type === 'panel');
  assert.ok(panel && (panel.content ?? '').includes('<widget type="widget">'));
  const yesno = r.widgets.find((b) => b.type === 'yesno');
  assert.ok(yesno && (yesno.content ?? '').includes('<widget type="image'));
});

// ── Fenced code blocks (``` / ~~~ → code widgets) ────────────────────

test('closed fence becomes a code widget with lang', () => {
  const widgets = parseWidgets('Here:\n\n```javascript\nconst x = 1;\n```\n\nDone.');
  assert.deepEqual(
    widgets.map((b) => b.type),
    ['text', 'code', 'text'],
  );
  const code = widgets[1];
  assert.equal(code.attrs.lang, 'javascript');
  assert.equal(code.content, 'const x = 1;');
  assert.ok(!widgets.some((b) => (b.content ?? '').includes('```')), 'no raw fence leaks');
});

test('fence info string maps filename= and lang=', () => {
  const bare = parseWidgets('```js filename=app.js\nx\n```');
  assert.equal(bare[0].type, 'code');
  assert.equal(bare[0].attrs.lang, 'js');
  assert.equal(bare[0].attrs.filename, 'app.js');
  const quoted = parseWidgets('``` filename="my file.js"\nx\n```');
  assert.equal(quoted[0].type, 'code');
  assert.equal(quoted[0].attrs.filename, 'my file.js');
  assert.ok(!('lang' in quoted[0].attrs), 'no lang when info has only filename');
  const bareLang = parseWidgets('```typescript\nx\n```');
  assert.equal(bareLang[0].attrs.lang, 'typescript');
});

test('tilde fences work and longer runs contain shorter ones', () => {
  const tilde = parseWidgets('~~~python\nprint(1)\n~~~');
  assert.equal(tilde[0].type, 'code');
  assert.equal(tilde[0].attrs.lang, 'python');
  const nested = parseWidgets('````\n```\nnot a fence\n```\n````');
  assert.equal(nested.length, 1);
  assert.equal(nested[0].type, 'code');
  assert.ok((nested[0].content ?? '').includes('```'), 'inner backticks stay literal');
});

test('four-space-indented fences are not code widgets', () => {
  const widgets = parseWidgets('    ```\n    code\n    ```');
  assert.ok(
    widgets.every((b) => b.type === 'text'),
    'indented block stays text',
  );
});

test('widget tags inside a fenced block are literal text', () => {
  const content = [
    'Before',
    '',
    '```xml',
    '<widget type="panel" title="P">',
    'body',
    '</widget>',
    '<widget type="image" url="https://example.com/x.png" />',
    '```',
    '',
    'After',
  ].join('\n');
  const widgets = parseWidgets(content);
  assert.deepEqual(
    widgets.map((b) => b.type),
    ['text', 'code', 'text'],
  );
  const code = widgets[1];
  assert.ok((code.content ?? '').includes('<widget type="panel" title="P">'));
  assert.ok((code.content ?? '').includes('</widget>'));
  assert.ok((code.content ?? '').includes('<widget type="image"'));
  assert.equal(findPendingWidget(content), null);
  const r = parseWidgetsStreaming(content);
  assert.equal(r.pending, null);
  assert.deepEqual(
    r.widgets.map((b) => b.type),
    ['text', 'code', 'text'],
  );
});

test('unclosed widget tag inside a fence never becomes pending', () => {
  const content = '```\nconst s = "<widget type="widget">";\nmore code\n```';
  assert.equal(findPendingWidget(content), null);
  const widgets = parseWidgets(content);
  assert.equal(widgets.length, 1);
  assert.equal(widgets[0].type, 'code');
});

test('fences mix with real widgets at top level', () => {
  const content = [
    '<widget type="alert" variant="info">Note</widget>',
    '',
    '```js',
    'const x = 1;',
    '```',
    '',
    '<widget type="divider" />',
  ].join('\n');
  const widgets = parseWidgets(content);
  assert.deepEqual(
    widgets.map((b) => b.type),
    ['alert', 'code', 'divider'],
  );
});

test('fence inside a widget stays inner content (markdown renders it)', () => {
  const content = [
    '<widget type="panel" title="P">',
    'Some prose.',
    '',
    '```js',
    'const x = 1;',
    '```',
    '</widget>',
  ].join('\n');
  const widgets = parseWidgets(content);
  assert.deepEqual(
    widgets.map((b) => b.type),
    ['panel'],
  );
  assert.ok((widgets[0].content ?? '').includes('```js'), 'fence stays in panel content');
  assert.equal(findPendingWidget(content), null);
});

test('unclosed fence parses the remainder as code', () => {
  const content = 'Intro\n\n```js\nconst x = 1;\nmore';
  const widgets = parseWidgets(content);
  assert.deepEqual(
    widgets.map((b) => b.type),
    ['text', 'code'],
  );
  assert.equal(widgets[1].attrs.lang, 'js');
  assert.ok((widgets[1].content ?? '').includes('const x = 1;'));
});

test('unclosed fence mid-stream withholds raw fences, reports pending code', () => {
  const content = 'Here is code:\n\n```python\nprint("hi")';
  const pending = findPendingWidget(content);
  assert.ok(pending);
  assert.equal(pending.type, 'code');
  assert.equal(pending.rawType, 'code');
  const r = parseWidgetsStreaming(content);
  assert.equal(
    r.widgets.some((b) => (b.content ?? '').includes('```')),
    false,
  );
  assert.equal(
    r.widgets.some((b) => (b.content ?? '').includes('print("hi")')),
    false,
  );
  assert.ok(r.widgets.some((b) => b.type === 'text' && (b.content ?? '').includes('Here is code')));
});

test('closed fence is not pending; unclosed fence inside a complete widget is not top-level pending', () => {
  assert.equal(findPendingWidget('```js\nx\n```'), null);
  const panelUnclosedFence = '<widget type="panel" title="P">\nIntro\n\n```js\nx';
  // The panel itself is unclosed, so the panel is pending (fence is its content).
  const pending = findPendingWidget(panelUnclosedFence);
  assert.ok(pending);
  assert.equal(pending.rawType, 'panel');
});

test('findFences reports closed and unclosed spans', () => {
  const fences = findFences('a\n```js\nx\n```\nb\n~~~\ny');
  assert.equal(fences.length, 2);
  assert.equal(fences[0].closed, true);
  assert.equal(fences[0].openEnd, fences[0].contentStart);
  assert.equal(fences[0].lang, 'js');
  assert.equal(fences[1].closed, false);
});

test('pending helper preserves its public fields and source offset', () => {
  const content = 'before <widget type="panel">body';
  assert.deepEqual(findPendingWidget(content), {
    type: 'panel',
    rawType: 'panel',
    start: 7,
  });
});

test('pending helper keeps its canonical-tag-only behavior', () => {
  assert.equal(findPendingWidget('<panel title="P">body'), null);
});

// --- Shorthand tag normalization ---

test('shorthand <panel> is normalized to <widget type="panel">', () => {
  const content = '<panel title="Info">Details here</panel>';
  const widgets = parseWidgets(content);
  assert.equal(widgets.length, 1);
  assert.equal(widgets[0].type, 'panel');
  assert.equal(widgets[0].attrs.title, 'Info');
  assert.equal(widgets[0].content, 'Details here');
});

test('shorthand <steps> is normalized to <widget type="steps">', () => {
  const content = '<steps title="Guide">\n**Step 1** Do thing\n</steps>';
  const widgets = parseWidgets(content);
  assert.equal(widgets.length, 1);
  assert.equal(widgets[0].type, 'steps');
  assert.equal(widgets[0].attrs.title, 'Guide');
});

test('shorthand self-closing <image /> is normalized', () => {
  const content = '<image url="/samples/test.svg" />';
  const widgets = parseWidgets(content);
  assert.equal(widgets.length, 1);
  assert.equal(widgets[0].type, 'image');
  assert.equal(widgets[0].attrs.url, '/samples/test.svg');
});

test('shorthand <alert> with variant is normalized', () => {
  const content = '<alert variant="warning">\nBe careful\n</alert>';
  const widgets = parseWidgets(content);
  assert.equal(widgets.length, 1);
  assert.equal(widgets[0].type, 'alert');
  assert.equal(widgets[0].attrs.variant, 'warning');
  assert.equal(widgets[0].content, '\nBe careful\n');
});

test('shorthand tags inside fenced code blocks remain unchanged code content', () => {
  const content = [
    '```xml',
    '<panel title="example">text</panel>',
    '<image url="/example.svg" />',
    '```',
  ].join('\n');
  const widgets = parseWidgets(content);
  assert.equal(widgets.length, 1);
  assert.equal(widgets[0].type, 'code');
  assert.equal(
    widgets[0].content,
    '<panel title="example">text</panel>\n<image url="/example.svg" />',
  );
  assert.deepEqual(parseWidgetsStreaming(content).widgets, widgets);
});

test('shorthand tags inside inline code remain literal while real shorthand parses', () => {
  const literal = '`<panel title="example">literal</panel>`';
  const content = `Use ${literal} here.\n\n<panel title="real">rendered</panel>`;
  const widgets = parseWidgets(content);

  assert.deepEqual(
    widgets.map((widget) => widget.type),
    ['text', 'panel'],
  );
  assert.ok((widgets[0].content ?? '').includes(literal));
  assert.equal(widgets[1].attrs.title, 'real');
  assert.equal(widgets[1].content, 'rendered');

  const streamed = parseWidgetsStreaming(content);
  assert.equal(streamed.pending, null);
  assert.deepEqual(streamed.widgets, widgets);
});

test('shorthand tags in an open code fence never become pending widgets', () => {
  const content = '```xml\n<panel title="example">literal</panel>\n';

  // Each prefix models a possible provider delta boundary. Until the code
  // fence closes, no shorthand tag inside it should be parsed or held pending.
  for (let end = 0; end <= content.length; end++) {
    const result = parseWidgetsStreaming(content.slice(0, end));
    assert.ok(
      result.widgets.every((widget) => widget.type !== 'panel'),
      `panel parsed at stream prefix ${end}`,
    );
    if (result.pending) {
      assert.equal(result.pending.rawType, 'code', `wrong pending type at prefix ${end}`);
    }
  }
});

test('mixed shorthand and proper tags both parse correctly', () => {
  const content =
    '<panel title="A">First</panel>\n\n<widget type="alert" variant="info">Second</widget>';
  const widgets = parseWidgets(content);
  assert.equal(widgets.length, 2);
  assert.equal(widgets[0].type, 'panel');
  assert.equal(widgets[1].type, 'alert');
});

// ── Inline code spans (`…`) shield widget syntax ───────────────────────

test('findInlineCodeSpans pairs equal-length runs, leaves unmatched literal', () => {
  assert.deepEqual(findInlineCodeSpans('no ticks here'), []);
  assert.deepEqual(findInlineCodeSpans('`a` and `b`'), [
    { start: 0, end: 3 },
    { start: 8, end: 11 },
  ]);
  assert.deepEqual(findInlineCodeSpans('unclosed `tick'), []);
  assert.deepEqual(findInlineCodeSpans('`` `x` ``'), [{ start: 0, end: 9 }]);
});

test('findInlineCodeSpans ignores runs inside fenced blocks', () => {
  const content = '```\n`not inline`\n```\nreal `x` here';
  const fences = findFences(content);
  const spans = findInlineCodeSpans(content, fences);
  assert.equal(spans.length, 1);
  assert.ok(content.slice(spans[0].start, spans[0].end).includes('`x`'));
});

test('shorthand normalization preserves overlapping inline and fenced spans', () => {
  const content = '`before\n```xml\n<panel title="example">text</panel>\n```\nafter`';
  const fences = findFences(content);
  const inlines = findInlineCodeSpans(content, fences);

  assert.equal(fences.length, 1);
  assert.deepEqual(inlines, [{ start: 0, end: content.length }]);
  assert.equal(normalizeShorthandTags(content), content);
});

test('widget syntax mentioned in inline code stays literal text', () => {
  const widgets = parseWidgets(
    'scans it for widget tags (the `<widget …>` syntax), validates each',
  );
  assert.equal(widgets.length, 1);
  assert.equal(widgets[0].type, 'text');
  assert.equal(widgets[0].invalid, undefined);
  assert.ok((widgets[0].content ?? '').includes('`<widget …>`'));
});

test('escaped backticks pair up the same way (models over-escape)', () => {
  // A preceding backslash does not break run pairing: \`<widget …>\`
  // shields exactly like `<widget …>`. (Strict CommonMark would read \`
  // as an escape rather than a delimiter, but both interpretations keep
  // the enclosed text out of widget parsing, so shielding holds either way.)
  const widgets = parseWidgets('scans it for widget tags (the \\`<widget …>\\` syntax)');
  assert.equal(widgets.length, 1);
  assert.equal(widgets[0].type, 'text');
  assert.equal(widgets[0].invalid, undefined);
});

test('inline `</widget>` never closes an open widget', () => {
  const content =
    '<widget type="steps" title="T">\nBody mentions `</widget>` in backticks\nmore\n</widget>';
  const widgets = parseWidgets(content);
  assert.equal(widgets.length, 1);
  assert.equal(widgets[0].type, 'steps');
  assert.ok((widgets[0].content ?? '').includes('more'));
  assert.ok((widgets[0].content ?? '').includes('`</widget>`'));
});

test('unclosed backtick shields nothing (documents the edge)', () => {
  const widgets = parseWidgets('a `stray tick and <widget type="bogus">x</widget> tail');
  assert.ok(widgets.some((b) => b.invalid === true));
});

test('pending widget ignores tags mentioned in inline code', () => {
  const content =
    'Prose about `<widget type="chart">` syntax\n\n<widget type="panel" title="T">body';
  const pending = findPendingWidget(content);
  assert.ok(pending);
  assert.equal(pending.rawType, 'panel');
  const r = parseWidgetsStreaming(content);
  assert.ok(r.widgets.some((b) => b.type === 'text' && (b.content ?? '').includes('Prose about')));
  assert.ok(r.widgets.every((b) => !b.invalid));
});

test('incident reply: nested panel with backtick mentions sanitizes clean', () => {
  const content = [
    '<widget type="panel" title="Overview" variant="info" open="true">',
    'What it does',
    'The renderer scans replies for widget tags (the `<widget …>` syntax).',
    '<widget type="mermaid" title="Flow">',
    'flowchart TD',
    '  A["Start (here)"] --> B[End]',
    '</widget>',
    '<widget type="steps" title="Algorithm">',
    '**Step 1 – Tokenization** Split text and entire `<widget …>` blocks.',
    'Tag detection matches the opening `<widget type="…">` and closing `</widget>`.',
    '</widget>',
    '<widget type="action" title="Next">',
    'Copy|copy:hello',
    'Open Docs|url:https://opencode.ai',
    '</widget>',
    '<widget type="yesno">',
    'Want more?',
    '</widget>',
    '</widget>',
  ].join('\n');
  const top = sanitizeWidgets(parseWidgets(content));
  assert.equal(top.length, 1);
  assert.equal(top[0].type, 'panel');
  assert.equal(top[0].invalid, undefined);
  // PanelWidget re-parse path: nested content must also sanitize clean.
  const nested = sanitizeWidgets(parseWidgets(top[0].content ?? ''));
  assert.ok(nested.length > 1);
  assert.ok(
    nested.every((b) => !b.invalid),
    `nested invalid: ${JSON.stringify(nested.filter((b) => b.invalid))}`,
  );
  const types = nested.map((b) => b.type);
  for (const t of ['mermaid', 'steps', 'action', 'yesno']) {
    assert.ok(types.includes(t as (typeof types)[number]), `missing nested ${t}`);
  }
});

test('unterminated nested tag does not poison its parent widget', () => {
  // The inner `<widget type="aler` never terminates; the outer panel must
  // still close at its own </widget> instead of downgrading wholesale.
  const content = '<widget type="panel" title="T">intro\n<widget type="aler\n</widget>';
  const widgets = parseWidgets(content);
  assert.equal(widgets.length, 1);
  assert.equal(widgets[0].type, 'panel');
  assert.ok((widgets[0].content ?? '').includes('intro'));
});
