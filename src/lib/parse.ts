// Render Protocol (RP) — <widget> XML tags.
// The agent emits structured widgets the client parses and renders as rich UI.
//
// Supported widget types (the type attribute selects the widget; "…" is content):
//   <widget type="image" url="..." alt="..." caption="..." size="sm|md|lg" />
//   <widget type="panel" title="..." variant="info|success|warning|danger|default" open="true|false">…markdown…</widget>
//   <widget type="alert" variant="info|success|warning|danger">…markdown…</widget>
//   <widget type="code" lang="javascript" filename="example.js">…code…</widget>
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

import type {Widget, WidgetAttrs, WidgetType} from './types.ts';
import {isWidgetType} from './types.ts';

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
            return {type: (attrs['type'] ?? '').trim(), attrs, endIndex: i + 1, selfClosing};
        }
        attrString += ch;
    }
    return null;
}

// The closing tag is generic </widget>, so a widget's close is found with a
// stack: every non-self-closing <widget …> nested inside pushes, every
// </widget> pops, and the first </widget> that empties the stack closes the
// target widget. Returns { start, end } of that close tag, or null when the
// widget is unclosed (or contains an unterminated nested tag).
function findClose(content: string, from: number): { start: number; end: number } | null {
    const re = /<widget\b|<\/widget\s*>/g;
    re.lastIndex = from;
    const stack: string[] = [];
    for (; ;) {
        const m = re.exec(content);
        if (!m) return null;
        const token = m[0];
        if (token[1] === '/') {
            // </widget> — closes the innermost open widget.
            if (stack.length === 0) return {start: m.index, end: m.index + token.length};
            stack.pop();
            continue;
        }
        // <widget — an opening tag. Self-closing tags do not nest.
        const tag = scanOpenTag(content, m.index);
        if (!tag) return null; // unterminated nested tag ⇒ this widget can't close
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
function makeWidget(type: string, attrs: WidgetAttrs, inner: string | undefined, literal: string): Widget {
    if (!isWidgetType(type)) {
        return {type: 'text', attrs: {}, content: literal, invalid: true, __invalid: true};
    }
    switch (type) {
        case 'image':
        case 'divider':
            return {type, attrs};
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
            return {type, attrs, content: inner ?? ''};
        case 'text':
            return {type: 'text', attrs: {}, content: literal, invalid: true, __invalid: true};
        default:
            return {type: 'text', attrs: {}, content: literal, invalid: true, __invalid: true};
    }
}

/**
 * Parse raw RP text into an array of {@link Widget} objects.
 * Handles self-closing and paired `<widget>` tags, nesting, unclosed tags,
 * and strips empty text nodes.
 *
 * @param content - Raw RP text from the model.
 * @returns Array of parsed widgets (empty text nodes filtered out).
 */
export function parseWidgets(content: string): Widget[] {
    if (!content) return [{type: 'text', attrs: {}, content: ''}];

    const widgets: Widget[] = [];
    const openRe = /<widget\b/g;
    let lastIndex = 0;
    let match: RegExpExecArray | null;

    while ((match = openRe.exec(content)) !== null) {
        const openStart = match.index;
        const tag = scanOpenTag(content, openStart);
        if (!tag) {
            // Unterminated tag - skip past the '<' and treat as literal text below.
            openRe.lastIndex = openStart + 1;
            continue;
        }
        const openEnd = tag.endIndex;
        const attrs = {...tag.attrs};
        delete attrs['type']; // the type attribute selects the widget, not a widget attr
        const type = tag.type;

        // Text before this widget
        if (openStart > lastIndex) {
            widgets.push({type: 'text', attrs: {}, content: content.slice(lastIndex, openStart)});
        }

        if (tag.selfClosing) {
            // <widget type="image" … /> — the whole tag is the widget.
            widgets.push(makeWidget(type, attrs, undefined, content.slice(openStart, openEnd)));
            lastIndex = openEnd;
            openRe.lastIndex = lastIndex;
            continue;
        }

        // Find the matching </widget>, honoring nesting of any widget type.
        const close = findClose(content, openEnd);

        if (!close) {
            // Unclosed widget - treat the opening tag as literal text.
            widgets.push({
                type: 'text',
                attrs: {},
                content: content.slice(openStart, openEnd),
                invalid: true,
                __invalid: true,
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

    // Remaining text after last widget
    if (lastIndex < content.length) {
        widgets.push({type: 'text', attrs: {}, content: content.slice(lastIndex)});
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
 *
 * @param content - Raw RP text from the model (may be partial).
 * @returns A {@link PendingWidget} describing the in-progress tag, or `null` if complete.
 */
export function findPendingWidget(content: string): PendingWidget | null {
    if (!content) return null;
    const openRe = /<widget\b/g;
    let m: RegExpExecArray | null;
    while ((m = openRe.exec(content)) !== null) {
        const tag = scanOpenTag(content, m.index);
        if (!tag) {
            // Opening tag itself is still being typed (<widget type="ba).
            return {type: null, rawType: partialType(content, m.index), start: m.index};
        }
        if (tag.selfClosing) {
            // Complete self-closing tag — jump past it.
            openRe.lastIndex = tag.endIndex;
            continue;
        }
        const close = findClose(content, tag.endIndex);
        if (close) {
            // Complete widget — jump past the whole span so inner literal <widget …>
            // text is never examined as a candidate pending widget.
            openRe.lastIndex = close.end;
            continue;
        }
        // Opened at top level and never closed: the rest of the stream is its content.
        return {type: (tag.type || null) as WidgetType | null, rawType: tag.type, start: m.index};
    }
    return null;
}

/**
 * Parse content that may still be streaming. Complete widgets render as usual;
 * while a widget is mid-stream the raw text it has already produced is hidden
 * and surfaced as `pending` for a placeholder indicator.
 *
 * @param content - Raw RP text from the model (may be partial during streaming).
 * @returns A {@link StreamRender} with fully-parsed widgets and an optional pending placeholder.
 */
export function parseWidgetsStreaming(content: string): StreamRender {
    const pending = findPendingWidget(content);
    if (!pending) return {widgets: parseWidgets(content), pending: null};
    // Everything from the pending open tag onward is in-progress widget content.
    const head = content.slice(0, pending.start);
    return {widgets: parseWidgets(head), pending};
}