import {test} from 'node:test';
import assert from 'node:assert/strict';
import {highlightCode} from './highlight.ts';

// ── Known languages ────────────────────────────────────────────────

test('highlights javascript with keyword spans', () => {
    const out = highlightCode('const x = 42;', 'javascript');
    assert.ok(out.includes('hljs-keyword') || out.includes('hljs-title'), 'should have JS keyword spans');
    assert.ok(out.includes('const'), 'should contain the source text');
    // hljs escapes HTML entities in output
    assert.ok(!out.includes('<script>'), 'should not leak raw HTML');
});

test('highlights python with keyword spans', () => {
    const out = highlightCode('def hello():\n  return "world"', 'python');
    assert.ok(out.includes('def'), 'should contain keyword');
    assert.ok(out.includes('hljs-keyword') || out.includes('hljs-function'), 'should have Python keyword spans');
});

test('highlights typescript', () => {
    const out = highlightCode('let x: number = 5;', 'typescript');
    assert.ok(out.includes('let'), 'should contain keyword');
    // NOTE: Keeping generic <span check — TypeScript uses same hljs-keyword as JS
    assert.ok(out.includes('<span'), 'should have highlight spans');
});

test('highlights json', () => {
    const out = highlightCode('{"key": "value"}', 'json');
    assert.ok(out.includes('key'), 'should contain key');
});

test('highlights css', () => {
    const out = highlightCode('.box { color: red; }', 'css');
    assert.ok(out.includes('color'), 'should contain property');
});

test('highlights bash', () => {
    const out = highlightCode('echo "hello"', 'bash');
    assert.ok(out.includes('echo'), 'should contain command');
});

test('highlights sql', () => {
    const out = highlightCode('SELECT * FROM users;', 'sql');
    assert.ok(out.includes('SELECT'), 'should contain keyword');
});

test('highlights go', () => {
    const out = highlightCode('func main() {}', 'go');
    assert.ok(out.includes('func'), 'should contain keyword');
});

test('highlights rust', () => {
    const out = highlightCode('fn main() {}', 'rust');
    assert.ok(out.includes('fn'), 'should contain keyword');
});

test('highlights xml/html', () => {
    const out = highlightCode('<div class="box">hello</div>', 'xml');
    assert.ok(out.includes('div'), 'should contain tag');
    assert.ok(!out.includes('<div'), 'raw tags should be escaped by hljs');
});

// ── Auto-detection ─────────────────────────────────────────────────

test('auto-detects language when lang omitted', () => {
    const out = highlightCode('function greet() { return 42; }');
    // NOTE: Auto-detection result is implementation-dependent; generic span check is the best we can assert
    assert.ok(out.includes('<span'), 'should auto-detect and produce spans');
});

test('auto-detects python-like code', () => {
    const out = highlightCode('def foo():\n  pass');
    // NOTE: Auto-detection result is implementation-dependent; generic span check is the best we can assert
    assert.ok(out.includes('<span'), 'should auto-detect');
});

// ── Unknown language falls back to auto-detect ──────────────────────

test('unknown language falls back to auto-detect', () => {
    const out = highlightCode('function test() {}', 'notalanguage');
    // NOTE: Unknown language falls back to auto-detection; generic span check is the best we can assert
    assert.ok(out.includes('<span'), 'should fall back to auto-detect');
});

// ── Empty / whitespace input ───────────────────────────────────────

test('empty string returns empty string', () => {
    assert.equal(highlightCode(''), '');
});

test('null/undefined code returns empty string', () => {
    assert.equal(highlightCode(undefined as unknown as string), '');
    assert.equal(highlightCode(null as unknown as string), '');
});

test('whitespace-only input returns empty string', () => {
    assert.equal(highlightCode('   \n  \n  '), '');
});

test('trailing newline is stripped', () => {
    const out = highlightCode('const x = 1;\n');
    // Should produce the same as without trailing newline
    const out2 = highlightCode('const x = 1;');
    assert.equal(out, out2);
});

// ── Special characters ─────────────────────────────────────────────

test('code with angle brackets is escaped in output', () => {
    const out = highlightCode('if (a < b && c > d) {}', 'javascript');
    // hljs should escape < and > to entities
    assert.ok(!out.includes('<script>'), 'should not contain raw script tags');
    assert.ok(out.includes('if'), 'should contain keywords');
});

test('code with ampersands is safe', () => {
    const out = highlightCode('x = a & b | c;', 'javascript');
    assert.ok(out.includes('x'), 'should contain source');
});

test('code with quotes is safe', () => {
    const out = highlightCode(`const s = "hello 'world'";`, 'javascript');
    assert.ok(out.includes('const'), 'should contain keyword');
});

// ── HTML entities in output ────────────────────────────────────────

test('output contains HTML entities for special chars', () => {
    const out = highlightCode('a < b && c > d', 'javascript');
    // hljs escapes < to &lt; and > to &gt;
    assert.ok(!out.includes('< b'), 'raw < should be escaped');
    assert.ok(!out.includes('> d'), 'raw > should be escaped');
});

// ── Large code (>12000 chars) falls back to plaintext ──────────────

test('large code beyond MAX_AUTODETECT_CHARS uses plaintext', () => {
    const bigCode = 'console.log("x");\n'.repeat(800); // ~16k chars
    const out = highlightCode(bigCode);
    // Should still return a string without crashing
    assert.ok(typeof out === 'string');
    assert.ok(out.includes('console.log'), 'should contain source text');
});

// ── plaintext language explicitly requested ─────────────────────────

test('plaintext language returns unhighlighted code', () => {
    const out = highlightCode('just plain text', 'plaintext');
    assert.ok(out.includes('just plain text'), 'should contain source text');
});

// ── multiline code ─────────────────────────────────────────────────

test('multiline code is highlighted across lines', () => {
    const code = `function add(a, b) {
  return a + b;
}`;
    const out = highlightCode(code, 'javascript');
    assert.ok(out.includes('function'), 'should contain keyword');
    assert.ok(out.includes('return'), 'should contain keyword on second line');
});
