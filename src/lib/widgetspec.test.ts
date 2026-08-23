import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildWidgetsPromptSection, signatureFor, WIDGET_SPECS} from './widgetspec.ts';
import type {WidgetType} from './types.ts';

test('every WidgetType has a signature', () => {
    const TYPES = ['text', 'image', 'panel', 'alert', 'code', 'chart', 'steps', 'action', 'yesno', 'divider'];
    for (const t of TYPES) {
        assert.ok(signatureFor(t as WidgetType).length > 0, `no signature for ${t}`);
    }
});

test('signatures embed the same enums as validate.ts', () => {
    const s = signatureFor('alert');
    assert.match(s, /info\|success\|warning\|danger/);
    assert.match(signatureFor('chart'), /bar\|line\|donut/);
    assert.match(signatureFor('image'), /sm\|md\|lg/);
});

test('buildWidgetsPromptSection wraps in <widgets> with every type present', () => {
    const section = buildWidgetsPromptSection();
    assert.ok(section.startsWith('<widgets>'));
    assert.ok(section.endsWith('</widgets>'));
    for (const t of ['image', 'panel', 'alert', 'code', 'chart', 'steps', 'action', 'yesno', 'divider']) {
        assert.ok(section.includes(t), `missing ${t}`);
    }
});

test('catalog covers every WidgetType including terminal, choice, and mermaid', () => {
    const ALL: WidgetType[] = [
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
        'terminal',
        'mermaid',
    ];
    const section = buildWidgetsPromptSection();
    for (const t of ALL) {
        assert.ok(signatureFor(t).length > 0, `no signature for ${t}`);
        assert.ok(section.includes(t), `catalog missing ${t}`);
    }
    assert.deepEqual(Object.keys(WIDGET_SPECS).sort(), [...ALL].sort());
});

test('terminal signature exposes title and user attrs', () => {
    const s = signatureFor('terminal');
    assert.match(s, /title\?/);
    assert.match(s, /user\?/);
});

test('mermaid signature exposes the optional title attr', () => {
    assert.match(signatureFor('mermaid'), /mermaid\{ title\?/);
    assert.match(signatureFor('mermaid'), /title\?: string/);
});

test('choice signature exists and is a paired widget', () => {
    assert.ok(signatureFor('choice').length > 0);
    assert.notEqual(WIDGET_SPECS.choice.selfClosing, true);
});