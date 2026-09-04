import type { ChartKind } from '../types.ts';
import { DONUT_COLORS } from '../theme.ts';

/** SVG viewBox width for chart rendering. */
export const W = 370;
/** SVG viewBox height for chart rendering. */
export const H = 304;
/** Padding (in SVG units) around the chart plot area: `{ top, right, bottom, left }`. */
export const PAD = { top: 24, right: 28, bottom: 44, left: 44 };

/** Minimum slot width for widening chart when many bars/labels present. */
export const MIN_BW = 48;

/** Minimum slot width before falling back to horizontal scroll (shrink-then-scroll). */
export const MIN_BW_MIN = 28;

/** Max display length for axis labels before truncation (keeps full value in tooltip). */
export const TRUNC_LIMIT = 14;
export const TRUNC_LIMIT_DENSE = 12;

/** Truncate label to maxChars with ellipsis — pure helper for axis display. */
export function truncateLabel(label: string, maxChars: number): string {
  if (label.length <= maxChars) return label;
  if (maxChars <= 1) return '…';
  return label.slice(0, maxChars - 1).trimEnd() + '…';
}

/** Display angle for x-labels (0–90° by content, capped): longer label / more bars = more rotate. */
export function calcAngleCapped(maxLen: number, n: number, cap = 45): number {
  const raw = (maxLen - 6) * 2.8 + (n - 4) * 1.2;
  return Math.min(cap, Math.max(0, Math.round(raw)));
}

/** Color palette for donut chart segments — centralized in src/lib/theme.ts. */
export { DONUT_COLORS };
// SVG stroke attributes cannot reliably resolve var(--*) in all contexts (SSR/tests, older SVG engines),
// so hex values from THEME are kept. To use live tokens, set stroke via inline style="stroke: var(--crimson)" at render time.

/** Ordered list of supported chart kinds. */
export const CHART_TYPES: ChartKind[] = ['bar', 'line', 'donut'];
/** Human-readable labels for each chart kind. */
export const MODE_LABELS: Record<ChartKind, string> = { bar: 'Bar', line: 'Line', donut: 'Donut' };
