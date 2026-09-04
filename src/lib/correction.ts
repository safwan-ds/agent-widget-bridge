// Bounded self-correction retry loop for RP text mode. After a reply is
// parsed, widgets that fail validation trigger up to `maxRetries` follow-up
// requests whose system prompt carries the [System Error] feedback
// (buildCorrectionPrompt). The correction is transient — it never appears in
// visible chat history. On budget exhaustion the last reply is returned
// unchanged; callers fall back to the literal-text downgrade.

import { parseWidgets } from './parse.ts';
import { collectInvalidDeep, type InvalidWidget } from './validate.ts';
import { buildCorrectionPrompt } from './feedback.ts';

export interface CorrectionResult {
  text: string;
  retried: number;
  invalid: InvalidWidget[];
}

export interface CorrectionOptions {
  maxRetries?: number;
}

export type RequestFn = (system: string) => Promise<string>;

/**
 * Cap for the accumulated `[System Error]` feedback passed to `request`.
 * Retries concatenate, so without a cap a high `maxRetries` could grow the
 * prompt without bound; when exceeded, the oldest feedback is dropped.
 */
export const MAX_FEEDBACK_CHARS = 2000;

/** Object-style options for {@link resolveWithCorrection} — preferred for new callers. */
export interface ResolveWithCorrectionOpts extends CorrectionOptions {
  /** Initial model text to validate before any request. If omitted, the first text comes from `request('')`. */
  initialText?: string;
  /** Function that performs a chat request given incremental system feedback. */
  request: RequestFn;
}

/**
 * Bounded self-correction loop. Parses `initialText` (or fetches via `request`
 * when none is provided), collects invalid widgets, and re-requests with
 * `[System Error]` feedback until valid or `maxRetries` is exhausted.
 *
 * Contract for `request`: the `system` argument is *cumulative incremental*
 * feedback — `''` on the first call, then all `[System Error]` messages so
 * far concatenated (capped at {@link MAX_FEEDBACK_CHARS}, newest wins). It is
 * NOT the full system prompt: the caller prepends the base prompt and is
 * responsible for keeping this transient feedback out of visible chat history.
 * Note each retry is a full extra LLM call (`maxRetries: 1` = up to 2 calls).
 *
 * Supports both legacy positional overloads and the preferred object form:
 * `resolveWithCorrection({ initialText, request, maxRetries })`.
 */
export async function resolveWithCorrection(
  initialText: string,
  request: RequestFn,
  opts?: CorrectionOptions,
): Promise<CorrectionResult>;
export async function resolveWithCorrection(
  request: RequestFn,
  opts?: CorrectionOptions,
): Promise<CorrectionResult>;
export async function resolveWithCorrection(
  opts: ResolveWithCorrectionOpts,
): Promise<CorrectionResult>;
export async function resolveWithCorrection(
  a: string | RequestFn | ResolveWithCorrectionOpts,
  b?: CorrectionOptions | RequestFn,
  c?: CorrectionOptions,
): Promise<CorrectionResult> {
  let initialText: string | null = null;
  let request: RequestFn;
  let opts: CorrectionOptions;

  function isResolveOpts(v: unknown): v is ResolveWithCorrectionOpts {
    return (
      typeof v === 'object' &&
      v !== null &&
      'request' in (v as Record<string, unknown>) &&
      typeof (v as Record<string, unknown>)['request'] === 'function'
    );
  }

  if (isResolveOpts(a)) {
    initialText = a.initialText ?? null;
    request = a.request;
    opts = { maxRetries: a.maxRetries };
  } else if (typeof a === 'string') {
    initialText = a;
    if (typeof b !== 'function')
      throw new Error('resolveWithCorrection: request function required');
    request = b as RequestFn;
    opts = c ?? {};
  } else {
    if (typeof a !== 'function')
      throw new Error('resolveWithCorrection: request function required');
    request = a as RequestFn;
    opts = (b as CorrectionOptions) ?? {};
  }

  const max = opts.maxRetries ?? 1;
  let system = '';
  let text: string;
  let invalid: InvalidWidget[];
  let retried = 0;

  if (initialText !== null) {
    text = initialText;
    invalid = collectInvalidDeep(parseWidgets(text));
  } else {
    text = await request(system);
    invalid = collectInvalidDeep(parseWidgets(text));
  }

  while (invalid.length > 0 && retried < max) {
    system += `${system ? '\n' : ''}${buildCorrectionPrompt(invalid)}`;
    if (system.length > MAX_FEEDBACK_CHARS) system = system.slice(-MAX_FEEDBACK_CHARS);
    text = await request(system);
    retried++;
    invalid = collectInvalidDeep(parseWidgets(text));
  }
  return { text, retried, invalid };
}
