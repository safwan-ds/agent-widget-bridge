import type {ChartKind} from '../types.ts';

/** SVG viewBox width for chart rendering. */
export const W = 340;
/** SVG viewBox height for chart rendering. */
export const H = 260;
/** Padding (in SVG units) around the chart plot area: `{ top, right, bottom, left }`. */
export const PAD = {top: 24, right: 16, bottom: 36, left: 44};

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
