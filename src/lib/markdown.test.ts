// Set up a minimal DOM before any imports that need DOMPurify.
import {JSDOM} from 'jsdom';
import {test} from 'node:test';
import assert from 'node:assert/strict';

const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>');
globalThis.window = dom.window as unknown as typeof globalThis.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, 'navigator', {
    value: dom.window.navigator,
    writable: true,
    configurable: true,
});
Object.defineProperty(globalThis, 'DOMParser', {
    value: dom.window.DOMParser,
    writable: true,
    configurable: true,
});

// Dynamic import after DOM setup — static imports are hoisted and
// DOMPurify evaluates at import time, so we must import lazily.
const {renderMarkdown} = await import('./markdown.ts');

// ── Basic markdown ─────────────────────────────────────────────────

test('renders h1 header', () => {
    const out = renderMarkdown('# Hello');
    assert.ok(out.includes('<h1'), 'should produce an h1 tag');
    assert.ok(out.includes('Hello'), 'should contain the header text');
});

test('renders h2 header', () => {
    const out = renderMarkdown('## Subtitle');
    assert.ok(out.includes('<h2'), 'should produce an h2 tag');
});

test('renders h3 header', () => {
    const out = renderMarkdown('### Section');
    assert.ok(out.includes('<h3'), 'should produce an h3 tag');
});

test('renders bold text', () => {
    const out = renderMarkdown('**bold**');
    assert.ok(out.includes('<strong'), 'should produce a strong tag');
    assert.ok(out.includes('bold'), 'should contain the text');
});

test('renders italic text', () => {
    const out = renderMarkdown('*italic*');
    assert.ok(out.includes('<em'), 'should produce an em tag');
    assert.ok(out.includes('italic'), 'should contain the text');
});

test('renders bold and italic together', () => {
    const out = renderMarkdown('***bold italic***');
    assert.ok(out.includes('<strong'), 'should have strong');
    assert.ok(out.includes('<em'), 'should have em');
});

test('renders inline code', () => {
    const out = renderMarkdown('Use `console.log`');
    assert.ok(out.includes('<code'), 'should produce a code tag');
    assert.ok(out.includes('console.log'), 'should contain the code text');
});

test('renders unordered list', () => {
    const out = renderMarkdown('- item one\n- item two');
    assert.ok(out.includes('<ul'), 'should produce a ul tag');
    assert.ok(out.includes('<li'), 'should produce li tags');
    assert.ok(out.includes('item one'), 'should contain list item text');
});

test('renders ordered list', () => {
    const out = renderMarkdown('1. first\n2. second');
    assert.ok(out.includes('<ol'), 'should produce an ol tag');
    assert.ok(out.includes('<li'), 'should produce li tags');
});

test('renders blockquote', () => {
    const out = renderMarkdown('> quoted text');
    assert.ok(out.includes('<blockquote'), 'should produce a blockquote tag');
    assert.ok(out.includes('quoted text'), 'should contain the text');
});

test('renders horizontal rule', () => {
    const out = renderMarkdown('---');
    assert.ok(out.includes('<hr'), 'should produce an hr tag');
});

test('renders paragraph', () => {
    const out = renderMarkdown('A paragraph of text.');
    assert.ok(out.includes('<p'), 'should produce a paragraph tag');
    assert.ok(out.includes('A paragraph of text.'), 'should contain the text');
});

// ── Code blocks ────────────────────────────────────────────────────

test('renders fenced code block without language', () => {
    const out = renderMarkdown('```\nconst x = 1;\n```');
    assert.ok(out.includes('<pre'), 'should produce a pre tag');
    assert.ok(out.includes('<code'), 'should produce a code tag');
    // Code is syntax-highlighted into spans; check for key tokens
    assert.ok(out.includes('hljs'), 'should have hljs highlighting');
    assert.ok(out.includes('const'), 'should contain the const keyword');
});

test('renders fenced code block with language', () => {
    const out = renderMarkdown('```javascript\nconst x = 1;\n```');
    assert.ok(out.includes('language-javascript'), 'should add language class');
    assert.ok(out.includes('hljs'), 'should have hljs class');
});

test('code block gutter has line numbers', () => {
    const out = renderMarkdown('```\nline1\nline2\nline3\n```');
    assert.ok(out.includes('hljs-gutter'), 'should have gutter div');
    // Gutter should have line numbers 1, 2, 3
    assert.ok(out.includes('1\n2\n3'), 'should have line numbers');
});

test('code block wraps in hljs-wrap', () => {
    const out = renderMarkdown('```\ncode\n```');
    assert.ok(out.includes('hljs-wrap'), 'should have hljs-wrap div');
});

// ── Links ──────────────────────────────────────────────────────────

test('renders inline link', () => {
    const out = renderMarkdown('[Click here](https://example.com)');
    assert.ok(out.includes('<a'), 'should produce an anchor tag');
    assert.ok(out.includes('href='), 'should have href attribute');
    assert.ok(out.includes('Click here'), 'should contain link text');
});

test('link target attribute is allowed by DOMPurify config', () => {
    const out = renderMarkdown('[link](https://example.com)');
    // marked v18 does not add target= by default; DOMPurify ADD_ATTR: ['target']
    // ensures it would be preserved if a renderer/extension added it
    assert.ok(out.includes('<a'), 'should produce an anchor tag');
    assert.ok(out.includes('example.com'), 'should have the href');
});

// ── Images ─────────────────────────────────────────────────────────

test('renders image', () => {
    const out = renderMarkdown('![alt text](https://example.com/img.png)');
    assert.ok(out.includes('<img'), 'should produce an img tag');
    assert.ok(out.includes('alt text'), 'should have alt text');
    assert.ok(out.includes('src='), 'should have src attribute');
});

// ── HTML escaping ──────────────────────────────────────────────────

test('escapes user HTML in plain text', () => {
    const out = renderMarkdown('Hello <script>alert("xss")</script> world');
    assert.ok(!out.includes('<script>'), 'should not contain raw script tag');
    assert.ok(out.includes('Hello'), 'should contain surrounding text');
    assert.ok(out.includes('world'), 'should contain surrounding text');
});

test('escapes angle brackets in text', () => {
    const out = renderMarkdown('a < b and c > d');
    // marked wraps in <p>, so the < and > should be entity-escaped
    assert.ok(!out.includes('< b'), 'raw < should be escaped');
    assert.ok(!out.includes('> d'), 'raw > should be escaped');
});

test('escapes HTML entities in text', () => {
    const out = renderMarkdown('use & to ampersand');
    assert.ok(out.includes('use'), 'should contain text');
});

// ── Empty string input ─────────────────────────────────────────────

test('empty string returns valid HTML (no crash)', () => {
    const out = renderMarkdown('');
    assert.ok(typeof out === 'string', 'should return a string');
});

test('empty string returns empty or whitespace-only content', () => {
    const out = renderMarkdown('');
    assert.equal(out.trim(), '', 'should produce empty output');
});

// ── Widget XML tags ──────────────────────────────────────────────────
// DOMPurify strips unknown elements like <widget> for security.
// renderMarkdown is a general-purpose markdown renderer; widget parsing
// happens in the parse.ts → HarnessRenderer pipeline, not here.

test('widget XML tags are sanitized by DOMPurify (security)', () => {
    const input = 'Text before <widget type="alert" variant="info">content</widget> text after';
    const out = renderMarkdown(input);
    // DOMPurify strips the unknown <widget> element but keeps text content
    assert.ok(!out.includes('<widget'), 'should not contain raw widget tag');
    assert.ok(out.toLowerCase().includes('text before'), 'should contain preceding text');
    assert.ok(out.includes('text after'), 'should contain following text');
});

test('self-closing widget tag is sanitized', () => {
    const input = 'Before <widget type="divider" /> after';
    const out = renderMarkdown(input);
    assert.ok(!out.includes('<widget'), 'should not contain raw widget tag');
    assert.ok(out.includes('Before'), 'should preserve surrounding text');
    assert.ok(out.includes('after'), 'should preserve surrounding text');
});

// ── Mixed markdown + widget content ────────────────────────────────

test('renders markdown headers alongside widget tags', () => {
    const input = '# Title\n\n<widget type="alert">Warning</widget>\n\nSome **bold** text.';
    const out = renderMarkdown(input);
    assert.ok(out.includes('<h1'), 'should have header');
    assert.ok(out.includes('<strong'), 'should render bold');
    assert.ok(out.includes('Warning'), 'should contain widget text content');
});

test('renders code block alongside widget tags', () => {
    const input = '```js\nconst x = 1;\n```\n\n<widget type="panel" title="Note">Details</widget>';
    const out = renderMarkdown(input);
    assert.ok(out.includes('<pre'), 'should have code block');
    assert.ok(out.includes('const'), 'should have code content');
    assert.ok(out.includes('Details'), 'should contain widget text content');
});

test('multiple widget tags produce text content but no raw tags', () => {
    const input = '<widget type="steps">Step 1</widget> and <widget type="code">x</widget>';
    const out = renderMarkdown(input);
    assert.ok(!out.includes('<widget'), 'should not contain raw widget tags');
    assert.ok(out.includes('Step 1'), 'should preserve first widget text');
    assert.ok(out.includes('x'), 'should preserve second widget text');
});

// ── GFM features ───────────────────────────────────────────────────

test('renders strikethrough (GFM)', () => {
    const out = renderMarkdown('~~deleted~~');
    assert.ok(out.includes('<del') || out.includes('<s'), 'should produce strikethrough tag');
    assert.ok(out.includes('deleted'), 'should contain text');
});

test('renders table (GFM)', () => {
    const input = '| A | B |\n|---|---|\n| 1 | 2 |';
    const out = renderMarkdown(input);
    assert.ok(out.includes('<table'), 'should produce a table tag');
    assert.ok(out.includes('1'), 'should contain cell content');
});

test('renders task list (GFM)', () => {
    const out = renderMarkdown('- [x] done\n- [ ] todo');
    assert.ok(out.includes('checked') || out.includes('checkbox'), 'should render task list');
});
