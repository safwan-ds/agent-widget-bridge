// Render Protocol (RP) parser. This module owns orchestration and keeps the
// existing public API stable; scanner details live under ./parse/.

import type { Widget, WidgetAttrs, WidgetType } from './types.ts';
import { assertNever, isWidgetType } from './types.ts';
import type { FenceRange, InlineCodeSpan } from './parse/markdown-spans.ts';
import { fenceAt, inlineAt, scanMarkdownSpans } from './parse/markdown-spans.ts';
import { normalizeShorthandTagsWithSpans } from './parse/shorthand.ts';
import { findClose, partialType, scanOpenTag } from './parse/widget-tags.ts';

export { findFences, findInlineCodeSpans } from './parse/markdown-spans.ts';
export type { FenceRange, InlineCodeSpan } from './parse/markdown-spans.ts';
export { normalizeShorthandTags } from './parse/shorthand.ts';

interface ParseContext {
  content: string;
  fences: FenceRange[];
  inlines: InlineCodeSpan[];
}

/**
 * Prepare the text and scan ranges used by parsing. Shorthand normalization
 * can change offsets, so ranges are reused only when the text is unchanged.
 */
function prepareParseContext(content: string, normalizeShorthand: boolean): ParseContext {
  const sourceSpans = scanMarkdownSpans(content);
  if (!normalizeShorthand) return { content, ...sourceSpans };

  const normalized = normalizeShorthandTagsWithSpans(
    content,
    sourceSpans.fences,
    sourceSpans.inlines,
  );
  if (normalized === content) return { content: normalized, ...sourceSpans };
  return { content: normalized, ...scanMarkdownSpans(normalized) };
}

/** Build a code widget from a fenced span in a top-level text gap. */
function fenceWidget(content: string, fence: FenceRange): Widget {
  let code = content.slice(fence.contentStart, fence.contentEnd);
  if (fence.closed) code = code.replace(/\r?\n$/, '');
  const attrs: WidgetAttrs = {};
  if (fence.lang) attrs.lang = fence.lang;
  if (fence.filename) attrs.filename = fence.filename;
  return { type: 'code', attrs, content: code };
}

/** Convert a scanned tag into the widget contract, downgrading unknown types. */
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

/** Parse already-normalized content using ranges from the same text snapshot. */
function parseNormalized(context: ParseContext, limit = context.content.length): Widget[] {
  const { content, fences, inlines } = context;
  const end = Math.max(0, Math.min(limit, content.length));
  if (!content || end === 0) return [{ type: 'text', attrs: {}, content: '' }];

  const widgets: Widget[] = [];
  const openRe = /<widget\b/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  // Emit text and top-level fenced blocks between complete widgets.
  const pushGap = (from: number, to: number): void => {
    if (from >= to) return;
    let position = from;
    for (const fence of fences) {
      if (fence.end <= from || fence.start >= to) continue;
      if (fence.start < from || fence.end > to) continue;
      if (fence.start > position) {
        widgets.push({ type: 'text', attrs: {}, content: content.slice(position, fence.start) });
      }
      widgets.push(fenceWidget(content, fence));
      position = fence.end;
    }
    if (position < to) {
      widgets.push({ type: 'text', attrs: {}, content: content.slice(position, to) });
    }
  };

  while ((match = openRe.exec(content)) !== null) {
    const openStart = match.index;
    if (openStart >= end) break;

    const shielded = fenceAt(fences, openStart) ?? inlineAt(inlines, openStart);
    if (shielded) {
      openRe.lastIndex = shielded.end;
      continue;
    }

    const tag = scanOpenTag(content, openStart);
    if (!tag || tag.endIndex > end) {
      // Keep searching after an incomplete tag; the remaining prefix is text.
      openRe.lastIndex = openStart + 1;
      continue;
    }
    const openEnd = tag.endIndex;

    if (openStart > lastIndex) pushGap(lastIndex, openStart);

    if (tag.selfClosing) {
      widgets.push(makeWidget(tag.type, tag.attrs, undefined, content.slice(openStart, openEnd)));
      lastIndex = openEnd;
      openRe.lastIndex = lastIndex;
      continue;
    }

    const close = findClose(content, openEnd, fences, inlines, end);
    if (!close) {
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
    widgets.push(
      makeWidget(tag.type, tag.attrs, innerContent, content.slice(openStart, close.end)),
    );
    lastIndex = close.end;
    openRe.lastIndex = lastIndex;
  }

  if (lastIndex < end) pushGap(lastIndex, end);
  return widgets.filter(
    (widget) => widget.type !== 'text' || (widget.content ?? '').trim().length > 0,
  );
}

/** Parse raw RP text into an array of widgets. */
export function parseWidgets(content: string): Widget[] {
  return parseNormalized(prepareParseContext(content, true));
}

/** An in-progress widget; the public fields are kept for caller compatibility. */
export interface PendingWidget {
  /** Parsed type; null when the opening tag itself is not terminated yet. */
  type: WidgetType | null;
  /** Raw type name from the tag (may be unrecognized or not yet typed). */
  rawType: string;
  /** Index in the content where the opening tag starts. */
  start: number;
}

/** Streaming-aware render result. */
export interface StreamRender {
  widgets: Widget[];
  pending: PendingWidget | null;
}

/** Find the first unfinished top-level widget or fenced code block. */
function findPendingInContext(context: ParseContext): PendingWidget | null {
  const { content, fences, inlines } = context;
  if (!content) return null;

  const openRe = /<widget\b/g;
  const completeSpans: Array<{ start: number; end: number }> = [];
  let match: RegExpExecArray | null;
  while ((match = openRe.exec(content)) !== null) {
    const shielded = fenceAt(fences, match.index) ?? inlineAt(inlines, match.index);
    if (shielded) {
      openRe.lastIndex = shielded.end;
      continue;
    }

    const tag = scanOpenTag(content, match.index);
    if (!tag) {
      return { type: null, rawType: partialType(content, match.index), start: match.index };
    }
    if (tag.selfClosing) {
      completeSpans.push({ start: match.index, end: tag.endIndex });
      openRe.lastIndex = tag.endIndex;
      continue;
    }

    const close = findClose(content, tag.endIndex, fences, inlines);
    if (close) {
      completeSpans.push({ start: match.index, end: close.end });
      openRe.lastIndex = close.end;
      continue;
    }

    return {
      type: (tag.type || null) as WidgetType | null,
      rawType: tag.type,
      start: match.index,
    };
  }

  for (const fence of fences) {
    if (fence.closed) continue;
    if (completeSpans.some((span) => fence.start >= span.start && fence.start < span.end)) continue;
    return { type: 'code', rawType: 'code', start: fence.start };
  }
  return null;
}

/** Find a pending canonical `<widget>` tag without applying shorthand rules. */
export function findPendingWidget(content: string): PendingWidget | null {
  return findPendingInContext(prepareParseContext(content, false));
}

/** Parse a message snapshot while withholding its unfinished RP suffix. */
export function parseWidgetsStreaming(content: string): StreamRender {
  const context = prepareParseContext(content, true);
  const pending = findPendingInContext(context);
  return {
    widgets: pending ? parseNormalized(context, pending.start) : parseNormalized(context),
    pending,
  };
}
