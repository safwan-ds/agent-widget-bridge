// Render Protocol (RP) validation + sanitization.
// The model's output is untrusted input. Every parsed <widget> widget is
// validated at the boundary; anything invalid is downgraded to plain text so
// the UI never breaks.

import type { ActionKind, ChartKind, Widget, WidgetAttrs, WidgetType } from './types.ts';
import { CHART_TYPES as CHART_TYPES_ARR } from './chart/constants.ts';
import { WIDGET_SPECS } from './widgetspec.ts';
import { tryParseChartData } from './chart/parseData.ts';
import { parseWidgets } from './parse.ts';

/** Result of validating a single widget: `true` if valid, error messages otherwise. */
export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

// Derived from single source WIDGET_SPECS — adding a WidgetType without
// updating WIDGET_SPECS fails at the type level; runtime Set stays in sync.
export const WIDGET_TYPES = new Set<Exclude<WidgetType, 'text'>>(
  (Object.keys(WIDGET_SPECS) as WidgetType[]).filter((k) => k !== 'text') as Exclude<
    WidgetType,
    'text'
  >[],
);

// Compile-time exhaustiveness: VALIDATORS must cover every non-text WidgetType.
// If WidgetType gains a variant without updating VALIDATORS, this line errors.
const _exhaustiveCheck: Record<WidgetType, unknown> = WIDGET_SPECS;
void _exhaustiveCheck;

const SELF_CLOSING = new Set<WidgetType>(['image', 'divider', 'yesno']);

/** Valid panel/alert variant values. */
export const VARIANTS = new Set(['info', 'success', 'warning', 'danger', 'default']);
/** Valid chart kind values. */
export const CHART_TYPES = new Set<ChartKind>(CHART_TYPES_ARR);
/** Valid image size values. */
export const IMAGE_SIZES = new Set(['sm', 'md', 'lg']);
/** Valid action button kind values. */
export const ACTION_TYPES = new Set<ActionKind>(['copy', 'url', 'prompt']);
// First meaningful token of a mermaid diagram must name its diagram type.
// Cheap gate for the correction loop; the browser renderer is the real parser.
// Keep in sync with prompt.ts mermaid diagram list and widgetspec.ts WIDGET_SPECS.
export const MERMAID_STARTER_RE =
  /^(flowchart|graph|sequenceDiagram|classDiagram|stateDiagram-v2|stateDiagram|erDiagram|journey|gantt|pie|mindmap|timeline|xychart-beta|quadrantChart|sankey-beta|gitGraph|block-beta|packet-beta|C4Context|C4Container|C4Component|C4Dynamic|C4Deployment|info)\b/;
export const ACTION_LINE_RE = /^\s*([^|]+)\|(copy|url|prompt):(.+?)\s*$/;
// One multiple-choice option: Label|value (both non-empty). The value is what
// gets sent back to the assistant when the option is clicked.
/** Regex matching a choice option line: `Label|value` (both non-empty). */
export const CHOICE_LINE_RE = /^\s*([^|]+)\|(.+?)\s*$/;

function ok(errors: string[]): boolean {
  return errors.length === 0;
}

function has(attrs: WidgetAttrs, key: string): boolean {
  return typeof attrs[key] === 'string' && attrs[key].trim().length > 0;
}

type ValidatorFn = (attrs: WidgetAttrs, content: string) => ValidationResult;

const VALIDATORS: Record<Exclude<WidgetType, 'text'>, ValidatorFn> = {
  image(attrs) {
    const errors: string[] = [];
    if (!has(attrs, 'url')) errors.push('image: missing required url');
    else {
      const url = attrs.url.trim();
      const valid = /^https?:\/\//i.test(url) || /^\/[^/]/.test(url) || /^\.\.?\//.test(url);
      if (!valid) errors.push(`image: invalid url "${url}"`);
    }
    if (attrs.size && !IMAGE_SIZES.has(attrs.size)) {
      errors.push(`image: invalid size "${attrs.size}"`);
    }
    return { valid: ok(errors), errors };
  },

  panel(attrs) {
    const errors: string[] = [];
    if (!has(attrs, 'title')) errors.push('panel: missing required title');
    if (attrs.variant && !VARIANTS.has(attrs.variant)) {
      errors.push(`panel: invalid variant "${attrs.variant}"`);
    }
    if (attrs.open && attrs.open !== 'true' && attrs.open !== 'false') {
      errors.push(`panel: invalid open value "${attrs.open}"`);
    }
    return { valid: ok(errors), errors };
  },

  alert(attrs) {
    const errors: string[] = [];
    if (attrs.variant && !VARIANTS.has(attrs.variant)) {
      errors.push(`alert: invalid variant "${attrs.variant}"`);
    }
    return { valid: ok(errors), errors };
  },

  code() {
    return { valid: true, errors: [] };
  },

  chart(attrs, content) {
    const errors: string[] = [];
    const chartType = attrs.chartType ?? attrs.type;
    if (chartType && !CHART_TYPES.has(chartType as ChartKind)) {
      errors.push(`chart: invalid type "${chartType}"`);
    }
    if (tryParseChartData(attrs, content) === null) errors.push('chart: could not parse data');
    return { valid: ok(errors), errors };
  },

  steps() {
    return { valid: true, errors: [] };
  },

  terminal(attrs, content) {
    const errors: string[] = [];
    if (attrs.title && attrs.title.trim().length === 0) errors.push('terminal: empty title');
    const hasLine = (content || '').split('\n').some((l) => l.trim().length > 0);
    if (!hasLine) errors.push('terminal: no content lines');
    return { valid: ok(errors), errors };
  },

  mermaid(attrs, content) {
    const errors: string[] = [];
    if (attrs.title && attrs.title.trim().length === 0) errors.push('mermaid: empty title');
    // First meaningful line (skipping blanks and %% comments) must declare a
    // known diagram type — mermaid requires it as the very first token.
    const first = (content || '')
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l.length > 0 && !l.startsWith('%%'));
    if (!first) {
      errors.push('mermaid: no diagram source');
    } else if (!MERMAID_STARTER_RE.test(first)) {
      errors.push(`mermaid: unrecognized diagram type "${first.split(/\s+/)[0]}"`);
    }
    return { valid: ok(errors), errors };
  },

  action(_attrs, content) {
    const errors: string[] = [];
    const lines = (content || '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      errors.push('action: no actions defined');
    }
    for (const line of lines) {
      const m = ACTION_LINE_RE.exec(line);
      if (!m) {
        errors.push(`action: malformed line "${line}"`);
        break;
      }
      if (m[2] === 'url' && !/^https?:\/\//i.test(m[3].trim())) {
        errors.push(`action: url action must be absolute URL "${line}"`);
        break;
      }
    }
    return { valid: ok(errors), errors };
  },

  yesno() {
    return { valid: true, errors: [] };
  },

  choice(_attrs, content) {
    const errors: string[] = [];
    const nonEmpty = (content || '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const firstOption = nonEmpty.findIndex((l) => CHOICE_LINE_RE.test(l));
    if (firstOption === -1) {
      errors.push('choice: no options defined (expected Label|value lines)');
    } else {
      for (const line of nonEmpty.slice(firstOption + 1)) {
        if (!CHOICE_LINE_RE.test(line)) {
          errors.push(`choice: malformed option line "${line}"`);
          break;
        }
      }
    }
    return { valid: ok(errors), errors };
  },

  divider() {
    return { valid: true, errors: [] };
  },
};

// Unified chart data parser lives in chart/parseData.ts — this wrapper exists
// only for backward-compat callers that imported this private helper.
// Prefer `tryParseChartData` directly.
export function parseChartData(attrs: WidgetAttrs, content: string): boolean {
  return tryParseChartData(attrs, content) !== null;
}

// Reconstruct the raw widget text (used when downgrading an invalid widget to text).
function widgetLiteral(widget: Widget): string {
  const attrs = Object.entries(widget.attrs ?? {})
    .map(([k, v]) => ` ${k}="${String(v).replace(/"/g, '&quot;')}"`)
    .join('');
  const open = `<widget type="${widget.type}"${attrs}>`;
  if (SELF_CLOSING.has(widget.type) && !(widget.content ?? '').trim())
    return `<widget type="${widget.type}"${attrs} />`;
  return `${open}${widget.content || ''}</widget>`;
}

/**
 * Validate a single widget against the Render Protocol contract.
 *
 * @param widget - Parsed widget to validate.
 * @returns {@link ValidationResult} indicating validity and any error messages.
 */
export function validateWidget(widget: Widget): ValidationResult {
  if (widget.type === 'text') return { valid: true, errors: [] };
  if (!WIDGET_TYPES.has(widget.type)) {
    return { valid: false, errors: [`unknown widget type "${widget.type}"`] };
  }
  const fn = VALIDATORS[widget.type as Exclude<WidgetType, 'text'>];
  return fn(widget.attrs ?? {}, widget.content ?? '');
}

/**
 * Sanitize a list of parsed widgets: keep valid widgets as-is, downgrade
 * anything invalid (unknown type, bad attributes, unparsable content) to
 * plain text flagged with `invalid` / `errors`.
 *
 * @param widgets - Parsed widgets from {@link parseWidgets}.
 * @returns A new array with invalid widgets replaced by text nodes.
 */
export function sanitizeWidgets(widgets: Widget[]): Widget[] {
  return (widgets ?? []).map((widget) => {
    if (widget.type === 'text' || widget.type === 'divider') return widget;
    const res = validateWidget(widget);
    if (!res.valid) {
      return {
        type: 'text',
        attrs: {},
        content: widgetLiteral(widget),
        invalid: true,
        errors: res.errors,
      };
    }
    return widget;
  });
}

/** An invalid widget bundled with its validation error messages. */
export interface InvalidWidget {
  /** The original widget that failed validation. */
  widget: Widget;
  /** Validation error strings describing why the widget is invalid. */
  errors: string[];
}

/**
 * Collect invalid (non-text) widgets from a parsed reply with their errors,
 * for input to the self-correction loop. Operates on raw parsed widgets so
 * the `[System Error]` message can name each offending widget.
 *
 * @param widgets - Raw parsed widgets from {@link parseWidgets} (not yet sanitized).
 * @returns Array of {@link InvalidWidget} entries (empty if all widgets are valid).
 */
export function collectInvalid(widgets: Widget[]): InvalidWidget[] {
  const out: InvalidWidget[] = [];
  for (const b of widgets ?? []) {
    if (b.type === 'text') {
      if (b.invalid) out.push({ widget: b, errors: ['unclosed or malformed widget syntax'] });
      continue;
    }
    const res = validateWidget(b);
    if (!res.valid) out.push({ widget: b, errors: res.errors });
  }
  return out;
}

/** Maximum nesting depth for deep invalid collection (mirrors PanelWidget MAX_NESTING). */
export const MAX_DEEP_NESTING = 5;

/**
 * Collect invalid widgets recursively, descending into `panel` content.
 * A top-level parse can be fully valid while nested content breaks at render
 * time (`PanelWidget` re-parses its content as Render Protocol), so the
 * self-correction loop uses this to catch nested failures. Operates on raw
 * parsed widgets (not yet sanitized).
 *
 * @param widgets - Raw parsed widgets from {@link parseWidgets} (not yet sanitized).
 * @param depth - Current nesting depth (recursion guard).
 * @returns Array of {@link InvalidWidget} entries (empty if all widgets are valid).
 */
export function collectInvalidDeep(widgets: Widget[], depth = 0): InvalidWidget[] {
  const out: InvalidWidget[] = [];
  for (const b of widgets ?? []) {
    if (b.type === 'text') {
      if (b.invalid) out.push({ widget: b, errors: ['unclosed or malformed widget syntax'] });
      continue;
    }
    const res = validateWidget(b);
    if (!res.valid) {
      out.push({ widget: b, errors: res.errors });
      continue;
    }
    if (depth < MAX_DEEP_NESTING && b.type === 'panel' && (b.content ?? '').includes('<widget')) {
      out.push(...collectInvalidDeep(parseWidgets(b.content ?? ''), depth + 1));
    }
  }
  return out;
}
