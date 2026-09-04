import { PAD } from './constants.ts';
import type { ChartPoint } from '../types.ts';

/** A single arc segment of a donut chart, pre-computed for SVG `stroke-dasharray` rendering. */
export interface DonutSegment {
  /** Fill color for this segment. */
  color: string;
  /** Stroke dash length (fraction of circumference). */
  dash: number;
  /** Stroke dash offset (cumulative from previous segments). */
  offset: number;
  /** Fraction of the total value (0–1). */
  frac: number;
  /** Segment label. */
  label: string;
  /** Raw numeric value. */
  value: number;
  /** Percentage of total (0–100), rounded. */
  pct: number;
}

/**
 * Compute bar chart rectangle positions and dimensions from data points.
 *
 * @param data - Array of chart data points.
 * @param plotW - Usable plot width (after padding).
 * @param plotH - Usable plot height (after padding).
 * @param barW - Width of each bar.
 * @param max - Maximum value in the dataset (for scaling).
 * @returns Array of data points augmented with `x`, `y`, `h`, and `bw` properties.
 */
export function computeBars(
  data: ChartPoint[],
  plotW: number,
  plotH: number,
  barW: number,
  max: number,
): (ChartPoint & { x: number; y: number; h: number; bw: number })[] {
  return data.map((d, i) => {
    const bw = plotW / Math.max(data.length, 1);
    const x = PAD.left + i * bw + (bw - barW) / 2;
    const h = (d.value / max) * plotH;
    return { ...d, x, y: PAD.top + plotH - h, h, bw };
  });
}

export function computePoints(
  data: ChartPoint[],
  plotW: number,
  plotH: number,
  max: number,
): (ChartPoint & {
  x: number;
  y: number;
})[] {
  return data.map((d, i) => {
    const bw = plotW / Math.max(data.length - 1, 1);
    const x = PAD.left + i * bw;
    const y = PAD.top + plotH - (d.value / max) * plotH;
    return { ...d, x, y };
  });
}

export function computeDonut(
  data: ChartPoint[],
  colors: string[],
): {
  total: number;
  r: number;
  circ: number;
  segments: DonutSegment[];
} {
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = 80;
  const circ = 2 * Math.PI * r;
  let acc = 0;
  const segments: DonutSegment[] = data.map((d, i) => {
    const frac = total > 0 ? d.value / total : 0;
    const seg: DonutSegment = {
      color: colors[i % colors.length],
      dash: frac * circ,
      offset: -acc * circ,
      frac,
      label: d.label,
      value: d.value,
      pct: Math.round(frac * 100),
    };
    acc += frac;
    return seg;
  });
  return { total, r, circ, segments };
}
// NOTE: pointer-coordinate conversion lives in touchInteraction.ts
// (svgPoint/widgetPoint/svgToWidget take element refs). The older
// rect-taking variants were removed — ChartWidget uses the element-ref ones.
