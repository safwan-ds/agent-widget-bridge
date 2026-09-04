// [System Error] correction prompt builder — the self-correction shape from
// the RP conventions note: name the widget, list the validation errors, show
// the expected compact signature, ask for a retry. The message is appended to
// the retry request's system prompt, never to visible chat history.

import type { InvalidWidget } from './validate.ts';
import { signatureFor } from './widgetspec.ts';
import type { WidgetType } from './types.ts';

/**
 * Build a `[System Error]` correction prompt from invalid widgets.
 * The message names each widget, lists its validation errors, shows the
 * expected compact signature, and asks the model to retry. The result is
 * appended to the retry request's system prompt, never to visible chat history.
 *
 * @param invalid - Array of invalid widgets with their error messages.
 * @returns A multi-line error string, or empty string if no invalid widgets.
 */
export function buildCorrectionPrompt(invalid: InvalidWidget[]): string {
  if (!invalid.length) return '';
  const lines = invalid.map(({ widget, errors }) => {
    if (widget.type === 'text') {
      // Unclosed or malformed tag syntax — there is no widget signature to
      // show (signatureFor('text') would emit the nonsense `Expected: text`).
      return `[System Error]: malformed widget syntax: ${errors.join('; ')}. Expected: a well-formed <widget type="…">…</widget> tag from the catalog. Please retry.`;
    }
    const expected = signatureFor(widget.type as WidgetType);
    return `[System Error]: widget '${widget.type}' is invalid: ${errors.join('; ')}. Expected: ${expected}. Please retry.`;
  });
  return lines.join('\n');
}
