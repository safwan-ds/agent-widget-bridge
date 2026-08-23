import {test} from 'node:test';
import assert from 'node:assert/strict';
import {findPendingWidget, parseHarness, parseHarnessStreaming} from './parse.ts';

test('complete content has no pending widget', () => {
    const content = 'See this: <widget type="chart" chartType="bar" title="Sales">\nJan,12\nFeb,19\n</widget>\n\nDone.';
    assert.equal(findPendingWidget(content), null);
    const r = parseHarnessStreaming(content);
    assert.deepEqual(r.widgets, parseHarness(content));
    assert.equal(r.pending, null);
});

test('chart widget mid-stream withholds raw tag and data, reports pending', () => {
    const content = 'Here are sales:\n\n<widget type="chart" chartType="bar" title="Sales">\nJan,12\nFeb,19';
    const pending = findPendingWidget(content);
    assert.ok(pending);
    assert.equal(pending.type, 'chart');
    assert.equal(pending.rawType, 'chart');

    const r = parseHarnessStreaming(content);
    // Widget tags never leak into rendered widgets.
    assert.equal(r.widgets.some((b) => (b.content ?? '').includes('<widget')), false);
    // Data lines mid-stream are withheld too.
    assert.equal(r.widgets.some((b) => (b.content ?? '').includes('Jan,12')), false);
    // Complete prose before the tag is still rendered.
    assert.ok(r.widgets.some((b) => b.type === 'text' && (b.content ?? '').includes('Here are sales')));
});

test('opening tag not terminated yet still reports pending', () => {
    const content = '<widget type="chart" chartType="ba';
    const pending = findPendingWidget(content);
    assert.ok(pending);
    assert.equal(pending.type, null);
    assert.equal(pending.rawType, 'chart');
    const r = parseHarnessStreaming(content);
    // An empty text widget is the placeholder-free equivalent of nothing.
    assert.deepEqual(r.widgets, [{type: 'text', attrs: {}, content: ''}]);
});

test('complete self-closing image is not pending', () => {
    const content = '<widget type="image" url="/samples/architecture.svg" alt="diagram" />';
    assert.equal(findPendingWidget(content), null);
    const r = parseHarnessStreaming(content);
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
    const r = parseHarnessStreaming(content);
    // divider + summary text survive; the panel tag is withheld.
    assert.equal(r.widgets.some((b) => b.type === 'divider'), true);
    assert.ok(r.widgets.some((b) => b.type === 'text' && (b.content ?? '').includes('Summary text')));
    assert.equal(r.widgets.some((b) => (b.content ?? '').includes('<widget')), false);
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
    const r = parseHarnessStreaming(open);
    // Mid-stream options are withheld; the prose before the tag survives.
    assert.equal(r.widgets.some((b) => (b.content ?? '').includes('Red|red')), false);
    assert.ok(r.widgets.some((b) => b.type === 'text' && (b.content ?? '').includes('Pick one')));

    const closed = '<widget type="choice">\nRed|red\nBlue|blue\n</widget>';
    assert.equal(findPendingWidget(closed), null);
    const done = parseHarnessStreaming(closed);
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
    const widgets = parseHarness(content);
    assert.deepEqual(widgets.map((b) => b.type), ['text', 'panel', 'text']);
    const outer = widgets[1];
    assert.equal(outer.attrs.title, 'outer');
    const inner = parseHarness(outer.content ?? '');
    assert.deepEqual(inner.map((b) => b.type), ['text', 'alert', 'panel']);
    assert.equal(inner[2].attrs.title, 'inner');
    // The outer close tag never leaks as literal top-level text.
    assert.ok(!widgets.some((b) => b.type === 'text' && (b.content ?? '').includes('</widget>')));
});

test('unclosed same-type nesting still renders as literal text', () => {
    const content = '<widget type="panel">a <widget type="panel">b';
    const widgets = parseHarness(content);
    assert.ok(widgets.every((b) => b.type === 'text'));
    assert.ok(widgets.some((b) => (b.content ?? '').includes('<widget type="panel"')));
});

test('unknown widget type is flagged __invalid', () => {
    const widgets = parseHarness('before <widget type="kanban">items</widget> after');
    const flagged = widgets.find((b) => b.__invalid);
    assert.ok(flagged, 'expected an __invalid text widget');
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
    const r = parseHarnessStreaming(content);
    assert.equal(r.pending, null);
    const panel = r.widgets.find((b) => b.type === 'panel');
    assert.ok(panel, 'panel widget present');
    assert.ok((panel.content ?? '').includes('<widget type="widget">'));
    // No raw RP text leaks at top level.
    assert.equal(r.widgets.some((b) => (b.content ?? '').includes('<widget type="panel')), false);
});

function assertArchitectureWidgets(r: ReturnType<typeof parseHarnessStreaming>, msg: string) {
    assert.equal(findPendingWidget(msg), null);
    assert.equal(r.pending, null);
    const types = r.widgets.map((b) => b.type);
    assert.ok(types.includes('image'), 'image widget');
    assert.ok(types.includes('panel'), 'panel widget');
    assert.ok(types.includes('alert'), 'alert widget');
    assert.ok(types.includes('yesno'), 'yesno widget');
    assert.equal(r.widgets.some((b) => b.type === 'text' && (b.content ?? '').includes('<widget')), false);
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

    const r = parseHarnessStreaming(content);
    assertArchitectureWidgets(r, content);
});

test('pending panel wins over a literal inside its own streaming content', () => {
    const content = '<widget type="panel" title="T">The reply carries <widget type="widget"> tags';
    const pending = findPendingWidget(content);
    assert.ok(pending);
    assert.equal(pending.rawType, 'panel');
});

test('unclosed tag in top-level prose is only pending while streaming', () => {
    // A literal <widget> in open prose is indistinguishable from a real widget
    // start mid-stream — that is why the renderer gates the placeholder on
    // streaming. A finished message parses literally and keeps it as text.
    const content = 'The reply carries `<widget type="widget">` tags.';
    assert.ok(findPendingWidget(content), 'streaming parse would show indicator');
    const widgets = parseHarness(content);
    assert.ok(widgets.length > 0);
    assert.ok(widgets.every((b) => b.type === 'text'), 'finished message renders as text');
    assert.ok(widgets.some((b) => (b.content ?? '').includes('<widget type="widget">')));
});

test('verbatim architecture message renders every widget (reported bug)', () => {
    const content = [
        "Here's the architecture diagram:",
        '',
        '<widget type="image" url="/samples/architecture.svg" alt="System architecture diagram" caption="Harness system architecture" size="lg" />',
        '',
        'This diagram shows the overall architecture of the **Harness** app — a browser-based AI chat interface that renders replies as interactive UI widgets rather than plain text.',
        '',
        '<widget type="panel" title="Layer by layer" variant="info" open="true">',
        '**1. Client (Browser)**',
        'The entire app runs in your browser. The chat UI streams replies and parses Harness Render Protocol (HRP) widgets — text, images, panels, charts, steps, action buttons — and renders them as rich elements in real time.',
        '',
        '**2. Render Protocol**',
        'The reply carries <widget type="widget"></widget> tags that the client parses as they arrive. In **text mode** (HRP), widgets stream incrementally.',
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

    const r = parseHarnessStreaming(content);
    assertArchitectureWidgets(r, content);
    const panel = r.widgets.find((b) => b.type === 'panel');
    assert.ok(panel && (panel.content ?? '').includes('<widget type="widget">'));
    const yesno = r.widgets.find((b) => b.type === 'yesno');
    assert.ok(yesno && (yesno.content ?? '').includes('<widget type="image'));
});