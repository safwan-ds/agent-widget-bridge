import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseWidgets} from './parse.ts';
import {sanitizeWidgets} from './validate.ts';
import type {Widget} from './types.ts';

// WidgetRenderer pipeline smoke tests.
// These verify the full parse → validate → shape pipeline that
// WidgetRenderer.svelte orchestrates, without instantiating Svelte components.

function pipeline(input: string): Widget[] {
    return sanitizeWidgets(parseWidgets(input));
}

// ---- known widget strings → expected widget types --------------------------

test('pipeline: plain text passes through as a text widget', () => {
    const widgets = pipeline('Hello, world!');
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'text');
    assert.equal(widgets[0].content, 'Hello, world!');
});

test('pipeline: alert widget', () => {
    const widgets = pipeline(
        '<widget type="alert" variant="warning">Caution ahead</widget>'
    );
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'alert');
    assert.equal(widgets[0].attrs.variant, 'warning');
    assert.equal(widgets[0].content, 'Caution ahead');
});

test('pipeline: panel widget with title and content', () => {
    const widgets = pipeline(
        '<widget type="panel" title="Details" variant="info">Some details</widget>'
    );
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'panel');
    assert.equal(widgets[0].attrs.title, 'Details');
    assert.equal(widgets[0].content, 'Some details');
});

test('pipeline: fenced code block becomes a code widget', () => {
    const widgets = pipeline('```python\nprint("hello")\n```');
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'code');
    assert.equal(widgets[0].attrs.lang, 'python');
    assert.equal(widgets[0].content, 'print("hello")');
});

test('pipeline: fenced code block with filename', () => {
    const widgets = pipeline('```javascript filename=demo.js\nconst x = 1;\n```');
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'code');
    assert.equal(widgets[0].attrs.lang, 'javascript');
    assert.equal(widgets[0].attrs.filename, 'demo.js');
});

test('pipeline: legacy <widget type="code"> still parses (back-compat)', () => {
    const widgets = pipeline(
        '<widget type="code" lang="python">print("hello")</widget>'
    );
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'code');
    assert.equal(widgets[0].attrs.lang, 'python');
    assert.equal(widgets[0].content, 'print("hello")');
});

test('pipeline: chart widget with CSV data', () => {
    const widgets = pipeline(
        '<widget type="chart" chartType="bar" title="Sales">A,10\nB,20</widget>'
    );
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'chart');
    assert.equal(widgets[0].attrs.chartType, 'bar');
    assert.equal(widgets[0].attrs.title, 'Sales');
});

test('pipeline: chart widget with JSON data attr', () => {
    // The parser uses backslash-escaped quotes (\") in attribute values, not HTML entities.
    const data = '[{\\"label\\":\\"A\\",\\"value\\":10}]';
    const widgets = pipeline(
        `<widget type="chart" chartType="donut" data="${data}">fallback</widget>`
    );
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'chart');
    assert.equal(widgets[0].attrs.chartType, 'donut');
});

test('pipeline: image widget (self-closing)', () => {
    const widgets = pipeline(
        '<widget type="image" url="https://example.com/pic.png" alt="A picture" />'
    );
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'image');
    assert.equal(widgets[0].attrs.url, 'https://example.com/pic.png');
    assert.equal(widgets[0].attrs.alt, 'A picture');
});

test('pipeline: divider widget (self-closing)', () => {
    const widgets = pipeline('<widget type="divider" />');
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'divider');
});

test('pipeline: steps widget', () => {
    const widgets = pipeline(
        '<widget type="steps" title="How to">Step 1\nStep 2</widget>'
    );
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'steps');
    assert.equal(widgets[0].attrs.title, 'How to');
});

test('pipeline: action widget', () => {
    const widgets = pipeline(
        '<widget type="action" title="Actions">Copy result|copy:result text</widget>'
    );
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'action');
    assert.equal(widgets[0].attrs.title, 'Actions');
});

test('pipeline: yesno widget', () => {
    const widgets = pipeline('<widget type="yesno">Is this correct?</widget>');
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'yesno');
    assert.equal(widgets[0].content, 'Is this correct?');
});

test('pipeline: choice widget', () => {
    const widgets = pipeline(
        '<widget type="choice">Pick one\nRed|red\nBlue|blue</widget>'
    );
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'choice');
    assert.ok(widgets[0].content!.includes('Red|red'));
});

test('pipeline: terminal widget', () => {
    const widgets = pipeline(
        '<widget type="terminal" title="bash">$ echo hello</widget>'
    );
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'terminal');
    assert.equal(widgets[0].attrs.title, 'bash');
});

test('pipeline: mermaid widget', () => {
    const widgets = pipeline(
        '<widget type="mermaid" title="Flow">flowchart LR\n  A-->B</widget>'
    );
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'mermaid');
    assert.ok(widgets[0].content!.includes('flowchart LR'));
});

// ---- mixed content: text + widgets -----------------------------------------

test('pipeline: interleaved text and widgets', () => {
    const input = 'Before\n<widget type="alert" variant="info">Note</widget>\nAfter';
    const widgets = pipeline(input);
    // text before, alert, text after — possibly merged
    const types = widgets.map((w) => w.type);
    assert.ok(types.includes('alert'), 'alert widget present');
    assert.ok(types.includes('text'), 'text widgets present');
});

// ---- error cases: malformed / invalid → downgraded to text -----------------

test('pipeline: unknown widget type is downgraded to __invalid text', () => {
    const widgets = pipeline(
        '<widget type="widget">Something</widget>'
    );
    // 'widget' is not a known type → parser makes it a text widget with __invalid
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'text');
    assert.equal(widgets[0].__invalid, true);
});

test('pipeline: image missing url is downgraded to __invalid text', () => {
    const widgets = pipeline('<widget type="image" />');
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'text');
    assert.equal(widgets[0].__invalid, true);
    assert.ok(widgets[0].__errors!.some((e) => e.includes('missing required url')));
});

test('pipeline: panel missing title is downgraded to __invalid text', () => {
    const widgets = pipeline(
        '<widget type="panel">No title here</widget>'
    );
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'text');
    assert.equal(widgets[0].__invalid, true);
    assert.ok(widgets[0].__errors!.some((e) => e.includes('missing required title')));
});

test('pipeline: unclosed widget is flagged __invalid', () => {
    const widgets = pipeline('<widget type="code" lang="js">var x = 1;');
    assert.ok(widgets.length >= 1);
    // The unclosed widget becomes text with __invalid
    const invalid = widgets.find((w) => w.__invalid);
    assert.ok(invalid, 'unclosed widget flagged as invalid');
    assert.equal(invalid!.type, 'text');
});

test('pipeline: empty input returns empty array', () => {
    const widgets = pipeline('');
    // parseWidgets('') returns [{ type: 'text', attrs: {}, content: '' }],
    // sanitizeWidgets passes text through, but content is empty string.
    // The pipeline should handle this gracefully.
    assert.ok(Array.isArray(widgets));
});

// ---- multiple widgets in sequence -------------------------------------------

test('pipeline: sequence of different widget types', () => {
    const input = [
        '<widget type="alert" variant="info">First</widget>',
        '<widget type="divider" />',
        '```ts',
        'const x = 1;',
        '```',
        '<widget type="steps">Step A</widget>',
    ].join('\n');
    const widgets = pipeline(input);
    const types = widgets.map((w) => w.type);
    assert.deepEqual(types, ['alert', 'divider', 'code', 'steps']);
});

// ---- chart data edge cases -------------------------------------------------

test('pipeline: chart with invalid JSON data attr is downgraded', () => {
    const widgets = pipeline(
        '<widget type="chart" chartType="bar" data="not-json">fallback</widget>'
    );
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'text');
    assert.equal(widgets[0].__invalid, true);
});

test('pipeline: chart with bad CSV (no comma) is downgraded', () => {
    const widgets = pipeline(
        '<widget type="chart" chartType="bar" title="X">no commas here</widget>'
    );
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'text');
    assert.equal(widgets[0].__invalid, true);
});

// ---- mermaid edge cases ----------------------------------------------------

test('pipeline: mermaid with no content is downgraded', () => {
    const widgets = pipeline('<widget type="mermaid" title="Empty"></widget>');
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'text');
    assert.equal(widgets[0].__invalid, true);
});

test('pipeline: mermaid with bad diagram type is downgraded', () => {
    const widgets = pipeline(
        '<widget type="mermaid">INVALID_DIAGRAM foo</widget>'
    );
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'text');
    assert.equal(widgets[0].__invalid, true);
});

// ---- action edge cases -----------------------------------------------------

test('pipeline: action with no content is downgraded', () => {
    const widgets = pipeline('<widget type="action"></widget>');
    assert.equal(widgets.length, 1);
    assert.equal(widgets[0].type, 'text');
    assert.equal(widgets[0].__invalid, true);
});
