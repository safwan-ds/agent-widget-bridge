import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseTerminal} from './terminal.ts';

test('prompt lines start with the user char (e.g. "$ cmd")', () => {
    const lines = parseTerminal('$ npm i\nvite v5.4.0\n$ npm run dev\nready in 300ms', '$');
    assert.deepEqual(
        lines.map((l) => [l.kind, l.text]),
        [
            ['prompt', '$ npm i'],
            ['output', 'vite v5.4.0'],
            ['prompt', '$ npm run dev'],
            ['output', 'ready in 300ms'],
        ]
    );
});

test('default user char is $', () => {
    const lines = parseTerminal('$ ls\nsrc');
    assert.equal(lines[0].kind, 'prompt');
    assert.equal(lines[1].text, 'src');
});

test('custom user char', () => {
    const lines = parseTerminal('> query\nok', '>');
    assert.equal(lines[0].kind, 'prompt');
});

test('blank output lines are preserved, trailing CR stripped', () => {
    const lines = parseTerminal('$ echo hi\r\n\r\nhi', '$');
    assert.deepEqual(lines.map((l) => l.text), ['$ echo hi', '', 'hi']);
});

test('empty content yields no lines', () => {
    assert.deepEqual(parseTerminal(''), []);
});

test('bare prompt char alone is a prompt line', () => {
    const lines = parseTerminal('$', '$');
    assert.equal(lines.length, 1);
    assert.equal(lines[0].kind, 'prompt');
    assert.equal(lines[0].text, '$');
});

test('bare prompt char with trailing newline and output', () => {
    const lines = parseTerminal('$\noutput', '$');
    assert.equal(lines.length, 2);
    assert.equal(lines[0].kind, 'prompt');
    assert.equal(lines[0].text, '$');
    assert.equal(lines[1].kind, 'output');
    assert.equal(lines[1].text, 'output');
});