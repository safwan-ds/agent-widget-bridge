import type { WidgetAttrs } from '../types.ts';
import type { FenceRange, InlineCodeSpan } from './markdown-spans.ts';
import { fenceAt, inlineAt } from './markdown-spans.ts';

const ATTR_RE = /([a-zA-Z_-]+)="((?:[^"\\]|\\.)*)"/g;

function parseAttributes(attrString: string): WidgetAttrs {
  const attrs: WidgetAttrs = {};
  const re = new RegExp(ATTR_RE.source, 'g');
  let match: RegExpExecArray | null;
  while ((match = re.exec(attrString)) !== null) {
    attrs[match[1]] = match[2].replace(/\\(["\\])/g, '$1');
  }
  return attrs;
}

/** Parsed opening tag; attrs excludes the `type` selector. */
export interface ScannedTag {
  type: string;
  attrs: WidgetAttrs;
  endIndex: number;
  selfClosing: boolean;
}

/** Scan a quote-aware `<widget …>` opening tag. */
export function scanOpenTag(content: string, openStart: number): ScannedTag | null {
  let i = openStart + '<widget'.length;
  let attrString = '';
  let inQuote = false;

  for (; i < content.length; i++) {
    const char = content[i];
    if (inQuote) {
      attrString += char;
      if (char === '\\' && i + 1 < content.length) {
        attrString += content[i + 1];
        i++;
        continue;
      }
      if (char === '"') inQuote = false;
      continue;
    }
    if (char === '"') {
      inQuote = true;
      attrString += char;
      continue;
    }
    if (char === '>') {
      let source = attrString.trimEnd();
      const selfClosing = source.endsWith('/');
      if (selfClosing) source = source.slice(0, -1).trimEnd();

      const attrs = parseAttributes(source);
      const type = (attrs.type ?? '').trim();
      delete attrs.type;
      return { type, attrs, endIndex: i + 1, selfClosing };
    }
    attrString += char;
  }
  return null;
}

/** Find a matching generic `</widget>` close while respecting nesting and code. */
export function findClose(
  content: string,
  from: number,
  fences: FenceRange[],
  inlines: InlineCodeSpan[],
  limit = content.length,
): { start: number; end: number } | null {
  const re = /<widget\b|<\/widget\s*>/g;
  re.lastIndex = from;
  let depth = 0;

  for (;;) {
    const match = re.exec(content);
    if (!match || match.index + match[0].length > limit) return null;

    const shielded = fenceAt(fences, match.index) ?? inlineAt(inlines, match.index);
    if (shielded) {
      re.lastIndex = shielded.end;
      continue;
    }

    const token = match[0];
    if (token[1] === '/') {
      if (depth === 0) return { start: match.index, end: match.index + token.length };
      depth--;
      continue;
    }

    const tag = scanOpenTag(content, match.index);
    if (!tag || tag.endIndex > limit) {
      re.lastIndex = match.index + 1;
      continue;
    }
    if (!tag.selfClosing) depth++;
    re.lastIndex = tag.endIndex;
  }
}

/** Extract a possibly incomplete type value for the streaming placeholder. */
export function partialType(content: string, start: number): string {
  const match = /type\s*=\s*"([^"]*)"?/.exec(content.slice(start, start + 128));
  return match ? match[1] : '';
}
