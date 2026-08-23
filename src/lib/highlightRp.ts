// Raw RP view: render a message's literal content (<widget> tags visible)
// with the tag syntax highlighted. Input is untrusted model output — escape
// first, then wrap tag tokens in spans, then sanitize the result.

import DOMPurify from 'dompurify';

// Opening <widget type="…"> (incl. self-closing <widget … />) and closing
// </widget> tags, matched against the escaped form (&lt; / &gt;) because
// escaping runs first. Attributes are matched as name="value" tokens so a tag
// ends at its own &gt;, never over-running later text (there are no literal >
// characters left after escaping).
const TAG_RE = /&lt;\/?widget(?=\s|[/>&gt])(?:\s[a-zA-Z_-]+="[^"]*")*\s*\/?&gt;/gi;

/**
 * Highlight Render Protocol widget tags in raw RP text for the raw-view toggle.
 * Input is untrusted model output — escaped first, then `<widget>` tags are
 * wrapped in `<span class="rp-tag">` for styling, and the result is sanitized
 * with DOMPurify.
 *
 * @param raw - Raw RP text from the model (may contain `<widget>` tags).
 * @returns Sanitized HTML with widget tags highlighted.
 */
export function highlightRp(raw: string): string {
    const escaped = raw
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const highlighted = escaped.replace(TAG_RE, (m) => `<span class="rp-tag">${m}</span>`);
    // Under node --test, dompurify's default export is the FACTORY, not an
    // instance (no window in node; its exports map has no node/browser condition
    // — verified: `m.default.sanitize` is undefined in Node 24), so calling
    // sanitize directly throws TypeError. The guard keeps the function
    // unit-testable; the input is escaped before wrapping, so the fallback is
    // safe. In the browser (Vite) the same import self-initializes and sanitize
    // runs as defense-in-depth.
    return typeof DOMPurify.sanitize === 'function' ? DOMPurify.sanitize(highlighted) : highlighted;
}