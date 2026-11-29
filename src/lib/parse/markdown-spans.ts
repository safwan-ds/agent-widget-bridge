/** A fenced code span and the metadata parsed from its info string. */
export interface FenceRange {
  /** Opening fence line start, including at most three leading spaces. */
  start: number;
  /** Offset just past the opening line; retained for API compatibility. */
  openEnd: number;
  /** Offset where code content starts (equal to openEnd). */
  contentStart: number;
  /** Offset where code content ends (closing line start, or EOF). */
  contentEnd: number;
  /** Offset just past the closing line, or EOF when unclosed. */
  end: number;
  /** False when the fence never closes. */
  closed: boolean;
  /** First info-string token when it looks like a language. */
  lang?: string;
  /** filename=… info-string token, if present. */
  filename?: string;
}

/** An inline code span, including both delimiter runs. */
export interface InlineCodeSpan {
  start: number;
  end: number;
}

const LANG_RE = /^[\w+.-]+$/;

function splitInfoTokens(info: string): string[] {
  const out: string[] = [];
  const re = /[^\s"']+|"[^"]*"|'[^']*'/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(info)) !== null) out.push(match[0]);
  return out;
}

function stripQuotes(value: string): string {
  if (
    value.length >= 2 &&
    ((value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'")))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

function parseFenceInfo(info: string): { lang?: string; filename?: string } {
  const text = (info || '').trim();
  if (!text) return {};

  let lang: string | undefined;
  let filename: string | undefined;
  const kvRe = /([A-Za-z_-]+)=("[^"]*"|'[^']*'|\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = kvRe.exec(text)) !== null) {
    const value = stripQuotes(match[2]);
    if (!value) continue;
    if (match[1] === 'filename') filename = value;
    else if (match[1] === 'lang' && LANG_RE.test(value)) lang = value;
  }

  const firstToken = splitInfoTokens(text)[0] ?? '';
  const first = stripQuotes(firstToken);
  if (!first.includes('=') && LANG_RE.test(first) && lang === undefined) lang = first;
  return { lang, filename };
}

/** Find fenced spans, including one trailing unclosed span during streaming. */
export function findFences(content: string): FenceRange[] {
  const ranges: FenceRange[] = [];
  if (!content) return ranges;

  interface FenceLine {
    text: string;
    start: number;
    end: number;
  }
  const lines: FenceLine[] = [];
  let offset = 0;
  const chunks = content.split('\n');
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];
    const start = offset;
    const end = i < chunks.length - 1 ? start + chunk.length + 1 : start + chunk.length;
    lines.push({ text: chunk.endsWith('\r') ? chunk.slice(0, -1) : chunk, start, end });
    offset = end;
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
      const match = /^( {0,3})(`{3,}|~{3,})(.*)$/.exec(line.text);
      if (!match) continue;
      const marker = match[2];
      const info = match[3] ?? '';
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

    const match = /^( {0,3})(`{3,}|~{3,})\s*$/.exec(line.text);
    if (match && match[2][0] === open.char && match[2].length >= open.len) {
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

/** Return the fenced span containing an offset, if any. */
export function fenceAt(ranges: FenceRange[], index: number): FenceRange | undefined {
  return ranges.find((range) => index >= range.start && index < range.end);
}

/** Pair backtick runs using the RP's intentionally minimal Markdown rules. */
export function findInlineCodeSpans(content: string, fences: FenceRange[] = []): InlineCodeSpan[] {
  const spans: InlineCodeSpan[] = [];
  if (!content || !content.includes('`')) return spans;

  const runs: Array<{ start: number; len: number }> = [];
  const re = /`+/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(content)) !== null) {
    if (!fenceAt(fences, match.index)) runs.push({ start: match.index, len: match[0].length });
  }

  // The first equal-length run closes a span; all runs inside it are content.
  for (let i = 0; i < runs.length; i++) {
    for (let j = i + 1; j < runs.length; j++) {
      if (runs[j].len !== runs[i].len) continue;
      spans.push({ start: runs[i].start, end: runs[j].start + runs[j].len });
      i = j;
      break;
    }
  }
  return spans;
}

/** Return the inline code span containing an offset, if any. */
export function inlineAt(spans: InlineCodeSpan[], index: number): InlineCodeSpan | undefined {
  return spans.find((span) => index >= span.start && index < span.end);
}

/** Scan the two Markdown span types used to shield RP tags. */
export function scanMarkdownSpans(content: string): {
  fences: FenceRange[];
  inlines: InlineCodeSpan[];
} {
  const fences = findFences(content);
  return { fences, inlines: findInlineCodeSpans(content, fences) };
}
