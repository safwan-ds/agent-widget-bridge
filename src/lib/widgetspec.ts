// Compact widget catalog — the single source of truth for the RP text mode.
// One spec per WidgetType (required attrs, enums, self-closing, content kind)
// feeds both the prompt's <widgets> section (buildWidgetsPromptSection) and the
// "Expected:" text in correction messages (signatureFor). Enum sets mirror
// validate.ts so the model is taught exactly what the client accepts.

import type {WidgetType} from './types.ts';

/** Specification for a single widget attribute (or group of aliased attribute names). */
export interface AttrSpec {
    /** Attribute key(s), e.g. `['type']` for chart or `['chartType']`. */
    names: string[];
    /** Required attribute keys (subset of `names`). */
    required?: string[];
    /** Acceptable enum values (joined with `|` in the signature). */
    enumOf?: string[];
    /** Semantic kind of the value: `'url'`, `'csv'`, `'json'`, `'action-line'`, `'bool'`, or `'str'`. */
    kind?: 'url' | 'csv' | 'json' | 'action-line' | 'bool' | 'str';
}

/**
 * Compact widget catalog — the single source of truth for every RP widget type.
 * Keys are {@link WidgetType} values; each entry describes required/optional
 * attributes, content kind, and whether the widget is self-closing.
 */
export const WIDGET_SPECS: Record<
    WidgetType,
    { attrs?: Record<string, AttrSpec>; content?: string; selfClosing?: boolean }
> = {
    text: {content: 'markdown'},
    image: {
        attrs: {
            url: {names: ['url'], required: ['url'], kind: 'url'},
            size: {names: ['size'], enumOf: ['sm', 'md', 'lg']},
        },
        selfClosing: true,
    },
    panel: {
        attrs: {
            title: {names: ['title'], required: ['title']},
            variant: {names: ['variant'], enumOf: ['info', 'success', 'warning', 'danger', 'default']},
            open: {names: ['open'], kind: 'bool'},
        },
        content: 'markdown',
    },
    alert: {
        attrs: {variant: {names: ['variant'], enumOf: ['info', 'success', 'warning', 'danger']}},
        content: 'markdown',
    },
    code: {
        attrs: {lang: {names: ['lang']}, filename: {names: ['filename']}},
        content: 'code',
    },
    chart: {
        attrs: {
            chartType: {names: ['chartType', 'type'], enumOf: ['bar', 'line', 'donut']},
            title: {names: ['title']},
            data: {names: ['data'], kind: 'json'},
        },
        content: 'csv',
    },
    steps: {
        attrs: {title: {names: ['title']}},
        content: 'steps',
    },
    action: {
        attrs: {title: {names: ['title']}},
        content: 'action-lines',
    },
    yesno: {content: 'markdown', selfClosing: true},
    // Markdown question, then one option per line: Label|value (CHOICE_LINE_RE
    // in validate.ts). Paired — needs a </widget> close.
    choice: {
        attrs: {prompt: {names: ['prompt']}},
        content: 'choice-options',
    },
    divider: {selfClosing: true},
    terminal: {
        attrs: {
            title: {names: ['title']},
            user: {names: ['user']},
        },
        content: 'terminal',
    },
    mermaid: {
        attrs: {title: {names: ['title']}},
        content: 'mermaid',
    },
};

/**
 * Generate a compact TS-like signature string for a widget type, used in the
 * prompt's `<widgets>` section and in `[System Error]` correction messages.
 *
 * @param type - The widget type to generate a signature for.
 * @returns A string like `chart{ chartType: bar|line|donut; title?: string; data?: json }`.
 */
export function signatureFor(type: WidgetType): string {
    const spec = WIDGET_SPECS[type];
    const parts: string[] = [];
    for (const [key, attr] of Object.entries(spec.attrs ?? {})) {
        const req = attr.required?.includes(key) ? '' : '?';
        const enumTxt = attr.enumOf ? attr.enumOf.join('|') : (attr.kind ?? 'string');
        parts.push(`${key}${req}: ${enumTxt}`);
    }
    return `${type}${parts.length ? `{ ${parts.join('; ')} }` : ''}`;
}

/**
 * Build the `<widgets>` prompt section: a TS-like type catalog of all widget
 * signatures, inserted into the system prompt so the model knows the exact
 * attribute contracts. Excludes `code` — code is emitted as GFM fenced blocks
 * (parsed into code widgets), never as `<widget type="code">`; the spec entry
 * stays for validation and back-compat parsing.
 *
 * @returns The full `<widgets>…</widgets>` string for the system prompt.
 */
export function buildWidgetsPromptSection(): string {
    const lines = [
        '<widgets>',
        '// You may emit these widgets. Attributes after "?" are optional.',
        '// For code, emit GFM fenced blocks (```lang … ```), not a widget tag.',
        'type WidgetCatalog = {',
    ];
    const prompted = (Object.keys(WIDGET_SPECS) as WidgetType[]).filter((t) => t !== 'code');
    for (const t of prompted) lines.push(`  ${signatureFor(t)};`);
    lines.push('};', '</widgets>');
    return lines.join('\n');
}