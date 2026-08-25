import type {ChartKind} from '../types.ts';

/** SVG viewBox width for chart rendering. */
export const W = 370;
/** SVG viewBox height for chart rendering. */
export const H = 304;
/** Padding (in SVG units) around the chart plot area: `{ top, right, bottom, left }`. */
export const PAD = {top: 24, right: 28, bottom: 44, left: 44};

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

/** Continuous angle 0-90° for x-labels: longer label / more bars = more rotate (pixel-exact via sin). */
export function calcAngle(maxLen: number, n: number): number {
    const raw = (maxLen - 6) * 2.8 + (n - 4) * 1.2;
    return Math.min(90, Math.max(0, Math.round(raw)));
}

/** Display angle capped to 45° — used for truncated labels to bound extra height. */
export function calcAngleCapped(maxLen: number, n: number, cap = 45): number {
    return Math.min(cap, calcAngle(maxLen, n));
}

/** Color palette for donut chart segments — each maps to a CSS token in src/lib/markdown.css: */
export const DONUT_COLORS = [
    '#ef2d56', // --crimson
    '#a3304a', // --crimson shade (derived from --crimson, no direct token)
    '#ff7a93', // --coral
    '#5f2b3a', // --panel-3 tint / --line-3 mix
    '#ff8a4d', // --warn
    '#3dd68c', // --ok
];
// SVG stroke attributes cannot reliably resolve var(--*) in all contexts (SSR/tests, older SVG engines),
// so hex values are kept. To use live tokens, set stroke via inline style="stroke: var(--crimson)" at render time.

/** Ordered list of supported chart kinds. */
export const CHART_TYPES: ChartKind[] = ['bar', 'line', 'donut'];
/** Human-readable labels for each chart kind. */
export const MODE_LABELS: Record<ChartKind, string> = {bar: 'Bar', line: 'Line', donut: 'Donut'};
