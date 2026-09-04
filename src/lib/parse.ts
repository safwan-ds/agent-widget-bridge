// Render Protocol (RP) — <widget> XML tags + GFM fenced code blocks.
// The agent emits structured widgets the client parses and renders as rich UI.
// Code is emitted as standard fenced blocks (```lang / ~~~lang, optional
// filename=…) — never as <widget type="code"> (still parsed for back-compat).
// Fenced spans shield their contents: <widget> tags inside fences are literal
// text, never parsed as widgets (and never pending while streaming).
//
// Supported widget types (the type attribute selects the widget; "…" is content):
//   <widget type="image" url="..." alt="..." caption="..." size="sm|md|lg" />
//   <widget type="panel" title="..." variant="info|success|warning|danger|default" open="true|false">…markdown…</widget>
//   <widget type="alert" variant="info|success|warning|danger">…markdown…</widget>
//   ```javascript filename="example.js" …code… ```  → code widget
//   <widget type="chart" chartType="bar|line|donut" title="..." data="[{\"label\":\"A\",\"value\":10}]">A,10 …</widget>
//   <widget type="steps" title="...">…</widget>
//   <widget type="action" title="...">Copy|copy:value …</widget>
//   <widget type="yesno">Question text (optional)</widget>
//   <widget type="terminal" title="..." user="$">$ cmd …</widget>
//   <widget type="mermaid" title="...">flowchart LR …</widget>
//   <widget type="choice">…markdown… Option label|value …</widget>
//   <widget type="divider" />
//
// image / divider are self-closing; yesno may be self-closing or paired.

import type { Widget, WidgetAttrs, WidgetType } from './types.ts';
import { assertNever, isWidgetType } from './types.ts';
import { WIDGET_SPECS } from './widgetspec.ts';

// Attribute values support backslash escapes (\" and \\) so JSON/quote-laden
// values like data="[{\"label\":\"A\",\"value\":10}]" parse correctly.
const ATTR_RE = /([a-zA-Z_-]+)="((?:[^"\\]|\\.)*)"/g;

function parseAttributes(attrString: string): WidgetAttrs {
  const attrs: WidgetAttrs = {};
  const re = new RegExp(ATTR_RE.source, 'g');
  let m: RegExpExecArray | null;
  while ((m = re.exec(attrString)) !== null) {
    attrs[m[1]] = m[2].replace(/\\(["\\])/g, '$1');
  }
  return attrs;
}

// ── Shorthand tag normalization ────────────────────────────────────────
// Models sometimes emit shorthand HTML-like tags (<panel>, <steps>, etc.)
// instead of the required <widget type="..."> syntax. Normalize these before
// parsing so the widget system handles them correctly.

// Derived from WIDGET_SPECS so adding a widget type automatically gains
// shorthand normalization. `code` (fenced blocks) and `text` (bare prose)
// have no shorthand form and are excluded.
const KNOWN_WIDGET_TYPES = (Object.keys(WIDGET_SPECS) as WidgetType[]).filter(
  (t) => t !== 'code' && t !== 'text',
);

/**
 * Convert shorthand widget tags (<panel>, <steps>, etc.) to the canonical
 * `<widget type="...">` format the parser expects. Handles self-closing,
 * opening, and closing tags. Called before parsing in both parseWidgets and
 * parseWidgetsStreaming.
 */
export function normalizeShorthandTags(content: string): string {
  if (!content) return content;
  let result = content;

  // 1. Self-closing shorthand: <image ... /> → <widget type="image" ... />
  for (const type of KNOWN_WIDGET_TYPES) {
    const re = new RegExp(`<${type}(\\s[^>]*)?/>`, 'g');
    result = result.replace(re, (_match, attrs) => `<widget type="${type}"${attrs ?? ''} />`);
  }

  // 2. Opening shorthand: <panel ...> → <widget type="panel" ...>
  //    Excludes self-closing tags (/> at end) via (?!/).
  for (const type of KNOWN_WIDGET_TYPES) {
    const re = new RegExp(`<${type}(\\s[^>]*)?(?!/)>`, 'g');
    result = result.replace(re, (_match, attrs) => `<widget type="${type}"${attrs ?? ''}>`);
  }

  // 3. Closing shorthand: </panel> → </widget>
  for (const type of KNOWN_WIDGET_TYPES) {
    const re = new RegExp(`</${type}>`, 'g');
    result = result.replace(re, '</widget>');
  }

  return result;
}

// ── Fenced code blocks ───────────────────────────────────────────────
// The model emits code as standard GFM fences (``` or ~~~, ≥3 chars). A fence
// span shields its contents from widget parsing, and top-level fence spans
// become {type:'code'} widgets reusing the internal code widget contract
// (attrs lang/filename → CodeWidget.svelte). Fences inside a widget's inner
// content are left alone — they stay literal inner content for markdown.ts.

/** A fenced code span: offsets plus the attrs derived from the info string. */
export interface FenceRange {
  /** Offset of the opening fence line start (including ≤3 spaces indent). */
  start: number;
  /** Offset just past the opening line's newline (== contentStart). */
  openEnd: number;
  /** Offset where the code content starts (== openEnd). */
  contentStart: number;
  /** Offset where the code content ends (closing line start, or EOF). */
  contentEnd: number;
  /** Offset just past the closing line's newline (or EOF when unclosed). */
  end: number;
  /** False when the fence never closes (rest of input, streaming-friendly). */
  closed: boolean;
  /** First info-string token, when it looks like a language. */
  lang?: string;
  /** filename=… info-string token, if present. */
  filename?: string;
}

const LANG_RE = /^[\w+.-]+$/;

// Split an info string into whitespace-separated tokens, honoring single and
// double quotes so filename="my file.js" survives as one token.
function splitInfoTokens(info: string): string[] {
  const out: string[] = [];
  const re = /[^\s"']+|"[^"]*"|'[^']*'/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(info)) !== null) out.push(m[0]);
  return out;
}

function stripQuotes(s: string): string {
  if (
    s.length >= 2 &&
    ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'")))
  ) {
    return s.slice(1, -1);
  }
  return s;
}

// First token → lang (when it is not key=value and looks like a language);
// key=value tokens provide filename=… (bare or quoted, may contain spaces)
// and a lang=… override. Quoted values are extracted before whitespace
// splitting so filename="my file.js" survives as one value.
function parseFenceInfo(info: string): { lang?: string; filename?: string } {
  const text = (info || '').trim();
  if (!text) return {};
  let lang: string | undefined;
  let filename: string | undefined;
  const kvRe = /([A-Za-z_-]+)=("[^"]*"|'[^']*'|\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = kvRe.exec(text)) !== null) {
    const value = stripQuotes(m[2]);
    if (!value) continue;
    if (m[1] === 'filename') filename = value;
    else if (m[1] === 'lang' && LANG_RE.test(value)) lang = value;
  }
  const firstTok = splitInfoTokens(text)[0] ?? '';
  const first = stripQuotes(firstTok);
  if (!first.includes('=') && LANG_RE.test(first) && lang === undefined) {
    lang = first;
  }
  return { lang, filename };
}

// Scan all fenced code spans in the input (closed spans plus at most one
// trailing unclosed span). Opening fences allow ≤3 leading spaces; backtick
// info strings containing a backtick are not fences (per CommonMark).
export function findFences(content: string): FenceRange[] {
  const ranges: FenceRange[] = [];
  if (!content) return ranges;
  interface FenceLine {
    text: string;
    start: number;
    end: number;
  }
  const lines: FenceLine[] = [];
  let off = 0;
  const chunks = content.split('\n');
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const start = off;
    const end = i < chunks.length - 1 ? start + chunk.length + 1 : start + chunk.length;
    lines.push({ text: chunk.endsWith('\r') ? chunk.slice(0, -1) : chunk, start, end });
    off = end;
  }
  interface OpenFence {
    char: string;
    len: number;
    start: number;
    openEnd: number;
    lang?: string;
    filename?: string;
  }
  let open: OpenFence | null = null;
  for (const line of lines) {
    if (!open) {
      const m = /^( {0,3})(`{3,}|~{3,})(.*)$/.exec(line.text);
      if (!m) continue;
      const marker = m[2];
      const info = m[3] ?? '';
      if (marker[0] === '`' && info.includes('`')) continue;
      const { lang, filename } = parseFenceInfo(info);
      open = {
        char: marker[0],
        len: marker.length,
        start: line.start,
        openEnd: line.end,
        lang,
        filename,
      };
      continue;
    }
    const m = /^( {0,3})(`{3,}|~{3,})\s*$/.exec(line.text);
    if (m && m[2][0] === open.char && m[2].length >= open.len) {
      ranges.push({
        start: open.start,
        openEnd: open.openEnd,
        contentStart: open.openEnd,
        contentEnd: line.start,
        end: line.end,
        closed: true,
        ...(open.lang ? { lang: open.lang } : {}),
        ...(open.filename ? { filename: open.filename } : {}),
      });
      open = null;
    }
  }
  if (open) {
    ranges.push({
      start: open.start,
      openEnd: open.openEnd,
      contentStart: open.openEnd,
      contentEnd: content.length,
      end: content.length,
      closed: false,
      ...(open.lang ? { lang: open.lang } : {}),
      ...(open.filename ? { filename: open.filename } : {}),
    });
  }
  return ranges;
}

// Fence range containing index, if any (end-exclusive).
function fenceAt(ranges: FenceRange[], index: number): FenceRange | undefined {
  for (const r of ranges) {
    if (index >= r.start && index < r.end) return r;
  }
  return undefined;
}

// ── Inline code spans ────────────────────────────────────────────────
// Single-backtick runs (`…`, ``…``) shield their contents from widget
// parsing exactly like fenced spans do: prose that merely mentions
// `<widget …>` or `</widget>` in backticks is literal text, never a widget
// tag, and never closes an open widget. GFM-minimal: an opener is a backtick
// run, the closer is the next run of equal length; unmatched runs are
// literal text. Runs inside fenced spans are ignored (fences win).

/** An inline code span: offsets covering both backtick runs (end-exclusive). */
export interface InlineCodeSpan {
  /** Offset of the opening backtick run. */
  start: number;
  /** Offset just past the closing backtick run. */
  end: number;
}

// Scan all inline code spans in the input. Backtick runs inside fenced spans
// are skipped so a span can never straddle a fence boundary.
export function findInlineCodeSpans(content: string, fences: FenceRange[] = []): InlineCodeSpan[] {
  const spans: InlineCodeSpan[] = [];
  if (!content || !content.includes('`')) return spans;
  const runs: Array<{ start: number; len: number }> = [];
  const re = /`+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(content)) !== null) {
    if (!fenceAt(fences, m.index)) runs.push({ start: m.index, len: m[0].length });
  }
  const used = new Set<number>();
  for (let i = 0; i < runs.length; i++) {
    if (used.has(i)) continue;
    for (let j = i + 1; j < runs.length; j++) {
      if (used.has(j)) continue;
      if (runs[j].len === runs[i].len) {
        spans.push({ start: runs[i].start, end: runs[j].start + runs[j].len });
        for (let k = i; k <= j; k++) used.add(k);
        break;
      }
    }
  }
  return spans.sort((a, b) => a.start - b.start);
}

// Inline span containing index, if any (end-exclusive).
function inlineAt(spans: InlineCodeSpan[], index: number): InlineCodeSpan | undefined {
  for (const s of spans) {
    if (index >= s.start && index < s.end) return s;
  }
  return undefined;
}

// Build a {type:'code'} widget from a fence span fully inside a top-level gap.
// Closed fences drop the single newline terminating the last content line;
// unclosed (streaming) fences keep the raw remainder.
function fenceWidget(content: string, fence: FenceRange): Widget {
  let code = content.slice(
    Math.min(fence.contentStart, content.length),
    Math.min(fence.contentEnd, content.length),
  );
  if (fence.closed) code = code.replace(/\r?\n$/, '');
  const attrs: WidgetAttrs = {};
  if (fence.lang) attrs.lang = fence.lang;
  if (fence.filename) attrs.filename = fence.filename;
  return { type: 'code', attrs, content: code };
}

// Scan an opening tag <widget …> starting at openStart (index of the '<').
// Quote-aware: attribute values may contain > and </widget without ending the
// tag, and support backslash escapes (\" \\). Returns the tag shape or null if
// the tag is unterminated (no '>' yet).
/** Result of scanning an opening `<widget …>` tag. */
interface ScannedTag {
  /** Value of the type attribute (may be '' when missing). */
  type: string;
  /** All parsed attributes, including the type attribute. */
  attrs: WidgetAttrs;
  /** Index just past the closing '>'. */
  endIndex: number;
  /** True when the tag ended with '/>' — self-closing, needs no </widget>. */
  selfClosing: boolean;
}

function scanOpenTag(content: string, openStart: number): ScannedTag | null {
  let i = openStart + '<widget'.length;
  let attrString = '';
  let inQuote = false;
  for (; i < content.length; i++) {
    const ch = content[i];
    if (inQuote) {
      attrString += ch;
      if (ch === '\\' && i + 1 < content.length) {
        attrString += content[i + 1];
        i++;
        continue;
      }
      if (ch === '"') inQuote = false;
      continue;
    }
    if (ch === '"') {
      inQuote = true;
      attrString += ch;
      continue;
    }
    if (ch === '>') {
      let s = attrString.trimEnd();
      const selfClosing = s.endsWith('/');
      if (selfClosing) s = s.slice(0, -1).trimEnd();
      const attrs = parseAttributes(s);
      return { type: (attrs['type'] ?? '').trim(), attrs, endIndex: i + 1, selfClosing };
    }
    attrString += ch;
  }
  return null;
}

// The closing tag is generic </widget>, so a widget's close is found with a
// stack: every non-self-closing <widget …> nested inside pushes, every
// </widget> pops, and the first </widget> that empties the stack closes the
// target widget. Tokens inside fenced code spans or inline code spans are
// skipped — a </widget> written in code (or mentioned in `backticks`) never
// closes the widget. An unterminated nested tag is skipped in isolation so one
// bad nest can't poison its parent. Returns { start, end } of that close tag,
// or null when the widget is unclosed.
function findClose(
  content: string,
  from: number,
  fences: FenceRange[] = [],
  inlines: InlineCodeSpan[] = [],
): { start: number; end: number } | null {
  const re = /<widget\b|<\/widget\s*>/g;
  re.lastIndex = from;
  const stack: string[] = [];
  for (;;) {
    const m = re.exec(content);
    if (!m) return null;
    const fenced = fenceAt(fences, m.index) ?? inlineAt(inlines, m.index);
    if (fenced) {
      re.lastIndex = fenced.end;
      continue;
    }
    const token = m[0];
    if (token[1] === '/') {
      // </widget> — closes the innermost open widget.
      if (stack.length === 0) return { start: m.index, end: m.index + token.length };
      stack.pop();
      continue;
    }
    // <widget — an opening tag. Self-closing tags do not nest.
    const tag = scanOpenTag(content, m.index);
    if (!tag) {
      // Unterminated nested tag — skip its '<' and keep looking for this
      // widget's close instead of poisoning the parent into a downgrade.
      re.lastIndex = m.index + 1;
      continue;
    }
    if (tag.selfClosing) {
      re.lastIndex = tag.endIndex;
      continue;
    }
    stack.push(tag.type);
    re.lastIndex = tag.endIndex;
  }
}

// Extract a partial type="…" value from an unfinished opening tag, for the
// pending placeholder's label while the model is still typing it. The closing
// quote may be missing (the model is still streaming the value).
function partialType(content: string, start: number): string {
  const m = /type\s*=\s*"([^"]*)"?/.exec(content.slice(start, start + 128));
  return m ? m[1] : '';
}

// Turn a parsed tag into a Widget. Unknown/empty types become literal text
// flagged `invalid` so the UI can show the "unsupported widget" card; known
// types map to the Widget contract (content included for paired widgets).
function makeWidget(
  type: string,
  attrs: WidgetAttrs,
  inner: string | undefined,
  literal: string,
): Widget {
  if (!isWidgetType(type)) {
    return { type: 'text', attrs: {}, content: literal, invalid: true };
  }
  switch (type) {
    case 'image':
    case 'divider':
      return { type, attrs };
    case 'panel':
    case 'alert':
    case 'code':
    case 'chart':
    case 'steps':
    case 'action':
    case 'yesno':
    case 'choice':
    case 'terminal':
    case 'mermaid':
      return { type, attrs, content: inner ?? '' };
    case 'text':
      return { type: 'text', attrs: {}, content: literal, invalid: true };
    default:
      // Exhaustive: adding a WidgetType without a case here fails to compile.
      return assertNever(type);
  }
}

/**
 * Parse raw RP text into an array of {@link Widget} objects.
 * Handles self-closing and paired `<widget>` tags, nesting, unclosed tags,
 * GFM fenced code blocks (``` / ~~~ → code widgets), and strips empty text
 * nodes. `<widget>` tags inside fenced spans or inline code spans are literal
 * text, never widgets.
 *
 * @param content - Raw RP text from the model.
 * @returns Array of parsed widgets (empty text nodes filtered out).
 */
export function parseWidgets(content: string): Widget[] {
  content = normalizeShorthandTags(content);
  if (!content) return [{ type: 'text', attrs: {}, content: '' }];

  const fences = findFences(content);
  const inlines = findInlineCodeSpans(content, fences);
  const widgets: Widget[] = [];
  const openRe = /<widget\b/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  // Push the top-level gap [from, to): plain text interleaved with fence
  // spans fully inside the gap (each becomes a code widget). Fences that
  // merely straddle the gap edge belong to a widget span — leave them alone.
  const pushGap = (from: number, to: number): void => {
    if (from >= to) return;
    let pos = from;
    for (const fence of fences) {
      if (fence.end <= from || fence.start >= to) continue;
      if (fence.start < from || fence.end > to) continue;
      if (fence.start > pos) {
        widgets.push({ type: 'text', attrs: {}, content: content.slice(pos, fence.start) });
      }
      widgets.push(fenceWidget(content, fence));
      pos = fence.end;
    }
    if (pos < to) {
      widgets.push({ type: 'text', attrs: {}, content: content.slice(pos, to) });
    }
  };

  while ((match = openRe.exec(content)) !== null) {
    const openStart = match.index;
    const shielded = fenceAt(fences, openStart) ?? inlineAt(inlines, openStart);
    if (shielded) {
      // Opening tag inside a fenced span or inline code — literal text, skip it.
      openRe.lastIndex = shielded.end;
      continue;
    }
    const tag = scanOpenTag(content, openStart);
    if (!tag) {
      // Unterminated tag - skip past the '<' and treat as literal text below.
      openRe.lastIndex = openStart + 1;
      continue;
    }
    const openEnd = tag.endIndex;
    const attrs = { ...tag.attrs };
    delete attrs['type']; // the type attribute selects the widget, not a widget attr
    const type = tag.type;

    // Text/code before this widget
    if (openStart > lastIndex) {
      pushGap(lastIndex, openStart);
    }

    if (tag.selfClosing) {
      // <widget type="image" … /> — the whole tag is the widget.
      widgets.push(makeWidget(type, attrs, undefined, content.slice(openStart, openEnd)));
      lastIndex = openEnd;
      openRe.lastIndex = lastIndex;
      continue;
    }

    // Find the matching </widget>, honoring nesting of any widget type.
    const close = findClose(content, openEnd, fences, inlines);

    if (!close) {
      // Unclosed widget - treat the opening tag as literal text.
      widgets.push({
        type: 'text',
        attrs: {},
        content: content.slice(openStart, openEnd),
        invalid: true,
      });
      lastIndex = openEnd;
      openRe.lastIndex = lastIndex;
      continue;
    }

    const innerContent = content.slice(openEnd, close.start);
    widgets.push(makeWidget(type, attrs, innerContent, content.slice(openStart, close.end)));

    lastIndex = close.end;
    openRe.lastIndex = lastIndex;
  }

  // Remaining text/code after last widget
  if (lastIndex < content.length) {
    pushGap(lastIndex, content.length);
  }

  return widgets.filter((b) => b.type !== 'text' || (b.content ?? '').trim().length > 0);
}

/**
 * An in-progress widget during streaming: the opening tag has appeared but the
 * widget is not complete yet (mid-tag, or opened without its closing tag).
 */
export interface PendingWidget {
  /** Parsed type; null when the opening tag itself is not terminated yet. */
  type: WidgetType | null;
  /** Raw type name from the tag (may be unrecognized or not yet typed). */
  rawType: string;
  /** Index in the content where the opening tag starts. */
  start: number;
}

/**
 * Streaming-aware render result. While a widget is being streamed, its opening
 * tag and everything after it is withheld from `widgets` (returned as `pending`)
 * so the UI can show a placeholder instead of raw RP syntax leaking onto the page.
 */
export interface StreamRender {
  widgets: Widget[];
  pending: PendingWidget | null;
}

/**
 * Find the first opening `<widget>` tag that has no matching close, indicating
 * the widget the model is still emitting. Complete widgets are skipped as whole
 * spans so inner literal `<widget>` text is never mistaken for a pending widget.
 * Tags inside fenced code spans or inline code spans are literal text and
 * never pending; a trailing unclosed fence instead reports a pending `code`
 * widget.
 *
 * @param content - Raw RP text from the model (may be partial).
 * @returns A {@link PendingWidget} describing the in-progress tag, or `null` if complete.
 */
export function findPendingWidget(content: string): PendingWidget | null {
  if (!content) return null;
  const fences = findFences(content);
  const inlines = findInlineCodeSpans(content, fences);
  const openRe = /<widget\b/g;
  // Spans of complete top-level widgets — an unclosed fence starting inside
  // one belongs to that widget's content, not to a top-level code widget.
  const completeSpans: Array<{ start: number; end: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = openRe.exec(content)) !== null) {
    const shielded = fenceAt(fences, m.index) ?? inlineAt(inlines, m.index);
    if (shielded) {
      openRe.lastIndex = shielded.end;
      continue;
    }
    const tag = scanOpenTag(content, m.index);
    if (!tag) {
      // Opening tag itself is still being typed (<widget type="ba).
      return { type: null, rawType: partialType(content, m.index), start: m.index };
    }
    if (tag.selfClosing) {
      // Complete self-closing tag — jump past it.
      completeSpans.push({ start: m.index, end: tag.endIndex });
      openRe.lastIndex = tag.endIndex;
      continue;
    }
    const close = findClose(content, tag.endIndex, fences, inlines);
    if (close) {
      // Complete widget — jump past the whole span so inner literal <widget …>
      // text is never examined as a candidate pending widget.
      completeSpans.push({ start: m.index, end: close.end });
      openRe.lastIndex = close.end;
      continue;
    }
    // Opened at top level and never closed: the rest of the stream is its content.
    return { type: (tag.type || null) as WidgetType | null, rawType: tag.type, start: m.index };
  }
  for (const fence of fences) {
    if (fence.closed) continue;
    if (completeSpans.some((s) => fence.start >= s.start && fence.start < s.end)) continue;
    return { type: 'code', rawType: 'code', start: fence.start };
  }
  return null;
}

/**
 * Parse content that may still be streaming. Complete widgets render as usual;
 * while a widget (or fenced code block) is mid-stream the raw text it has
 * already produced is hidden and surfaced as `pending` for a placeholder
 * indicator.
 *
 * @param content - Raw RP text from the model (may be partial during streaming).
 * @returns A {@link StreamRender} with fully-parsed widgets and an optional pending placeholder.
 */
export function parseWidgetsStreaming(content: string): StreamRender {
  content = normalizeShorthandTags(content);
  const pending = findPendingWidget(content);
  if (!pending) return { widgets: parseWidgets(content), pending: null };
  // Everything from the pending open tag (or fence) onward is in-progress content.
  const head = content.slice(0, pending.start);
  return { widgets: parseWidgets(head), pending };
}
