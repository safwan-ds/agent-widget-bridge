import type { WidgetType } from '../types.ts';
import { WIDGET_SPECS } from '../widgetspec.ts';
import type { FenceRange, InlineCodeSpan } from './markdown-spans.ts';
import { scanMarkdownSpans } from './markdown-spans.ts';

const KNOWN_WIDGET_TYPES = (Object.keys(WIDGET_SPECS) as WidgetType[]).filter(
  (type) => type !== 'code' && type !== 'text',
);

function normalizeShorthandTagsInText(content: string): string {
  let result = content;

  // Self-closing shorthand: <image ... /> → <widget type="image" ... />.
  for (const type of KNOWN_WIDGET_TYPES) {
    const re = new RegExp(`<${type}(\\s[^>]*)?/>`, 'g');
    result = result.replace(re, (_match, attrs) => `<widget type="${type}"${attrs ?? ''} />`);
  }

  // Opening shorthand: <panel ...> → <widget type="panel" ...>.
  for (const type of KNOWN_WIDGET_TYPES) {
    const re = new RegExp(`<${type}(\\s[^>]*)?(?!/)>`, 'g');
    result = result.replace(re, (_match, attrs) => `<widget type="${type}"${attrs ?? ''}>`);
  }

  // Closing shorthand: </panel> → </widget>.
  for (const type of KNOWN_WIDGET_TYPES) {
    const re = new RegExp(`</${type}>`, 'g');
    result = result.replace(re, '</widget>');
  }

  return result;
}

/**
 * Normalize shorthand only outside the Markdown code spans discovered in the
 * original text. The parser supplies these ranges to avoid scanning twice.
 */
export function normalizeShorthandTagsWithSpans(
  content: string,
  fences: FenceRange[],
  inlines: InlineCodeSpan[],
): string {
  if (!content) return content;

  const spans = [...fences, ...inlines].sort((a, b) => a.start - b.start);
  const protectedSpans: Array<{ start: number; end: number }> = [];
  for (const span of spans) {
    const previous = protectedSpans[protectedSpans.length - 1];
    if (previous && span.start <= previous.end) {
      previous.end = Math.max(previous.end, span.end);
    } else {
      protectedSpans.push({ start: span.start, end: span.end });
    }
  }

  if (protectedSpans.length === 0) return normalizeShorthandTagsInText(content);

  let result = '';
  let cursor = 0;
  for (const span of protectedSpans) {
    result += normalizeShorthandTagsInText(content.slice(cursor, span.start));
    result += content.slice(span.start, span.end);
    cursor = span.end;
  }
  result += normalizeShorthandTagsInText(content.slice(cursor));
  return result;
}

/** Convert known shorthand widget tags while preserving code examples. */
export function normalizeShorthandTags(content: string): string {
  if (!content) return content;
  const { fences, inlines } = scanMarkdownSpans(content);
  return normalizeShorthandTagsWithSpans(content, fences, inlines);
}
