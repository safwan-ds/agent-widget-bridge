import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWidgetsPromptSection,
  MERMAID_DIAGRAM_TYPES,
  SELF_CLOSING_TYPES,
  signatureFor,
  WIDGET_SPECS,
} from './widgetspec.ts';
import {
  ALERT_VARIANTS,
  CHART_TYPES,
  IMAGE_SIZES,
  MERMAID_STARTER_RE,
  PANEL_VARIANTS,
} from './validate.ts';
import type { WidgetType } from './types.ts';

test('every WidgetType has a signature', () => {
  const TYPES = [
    'text',
    'image',
    'panel',
    'alert',
    'code',
    'chart',
    'steps',
    'action',
    'yesno',
    'divider',
  ];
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

test('buildWidgetsPromptSection wraps in <widgets> with prompted types present', () => {
  const section = buildWidgetsPromptSection();
  assert.ok(section.startsWith('<widgets>'));
  assert.ok(section.endsWith('</widgets>'));
  for (const t of ['image', 'panel', 'alert', 'chart', 'steps', 'action', 'yesno', 'divider']) {
    assert.ok(section.includes(t), `missing ${t}`);
  }
  // code is retired from the prompted catalog — fenced blocks, not a widget tag.
  assert.ok(!section.includes('  code{'), 'code signature must not be prompted');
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
    if (t === 'code' || t === 'text') {
      // Retired from the prompted catalog (code = fenced blocks, text = bare
      // prose), but the spec entries stay for validation and back-compat.
      assert.ok(
        !section.includes(`  ${t}{`) && !section.includes(`  ${t};`),
        `catalog must not prompt ${t}`,
      );
      continue;
    }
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

test('choice has no prompt= attr (question comes from content lines)', () => {
  assert.equal(WIDGET_SPECS.choice.attrs, undefined);
  assert.equal(signatureFor('choice'), 'choice');
});

test('spec enums match validator sets (single source of truth)', () => {
  const specEnum = (type: WidgetType, attr: string): string[] =>
    WIDGET_SPECS[type].attrs?.[attr]?.enumOf ?? [];
  // Alert excludes default; panel includes it.
  assert.deepEqual([...ALERT_VARIANTS].sort(), [...specEnum('alert', 'variant')].sort());
  assert.deepEqual([...PANEL_VARIANTS].sort(), [...specEnum('panel', 'variant')].sort());
  assert.ok(!specEnum('alert', 'variant').includes('default'), 'alert spec must exclude default');
  assert.ok(specEnum('panel', 'variant').includes('default'), 'panel spec must include default');
  assert.deepEqual([...IMAGE_SIZES].sort(), [...specEnum('image', 'size')].sort());
  assert.deepEqual([...CHART_TYPES].sort(), [...specEnum('chart', 'chartType')].sort());
  // panel.open advertises its allowed values in the signature.
  assert.match(signatureFor('panel'), /open\?: true\|false/);
});

test('SELF_CLOSING_TYPES derives from the spec catalog', () => {
  const fromSpec = (Object.keys(WIDGET_SPECS) as WidgetType[]).filter(
    (t) => WIDGET_SPECS[t].selfClosing,
  );
  assert.deepEqual([...SELF_CLOSING_TYPES].sort(), fromSpec.sort());
  assert.deepEqual([...SELF_CLOSING_TYPES].sort(), ['divider', 'image', 'yesno']);
});

test('mermaid regex accepts every canonical diagram type', () => {
  for (const d of MERMAID_DIAGRAM_TYPES) {
    assert.ok(MERMAID_STARTER_RE.test(d), `MERMAID_STARTER_RE rejects canonical type "${d}"`);
  }
  assert.ok(!MERMAID_STARTER_RE.test('notadiagram'));
});
