import {PAD} from './constants.ts';
import type {ChartPoint} from '../types.ts';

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
    max: number
): (ChartPoint & { x: number; y: number; h: number; bw: number })[] {
    return data.map((d, i) => {
        const bw = plotW / Math.max(data.length, 1);
        const x = PAD.left + i * bw + (bw - barW) / 2;
        const h = (d.value / max) * plotH;
        return {...d, x, y: PAD.top + plotH - h, h, bw};
    });
}

export function computePoints(data: ChartPoint[], plotW: number, plotH: number, max: number): (ChartPoint & {
    x: number;
    y: number
})[] {
    return data.map((d, i) => {
        const bw = plotW / Math.max(data.length - 1, 1);
        const x = PAD.left + i * bw;
        const y = PAD.top + plotH - (d.value / max) * plotH;
        return {...d, x, y};
    });
}

export function computeDonut(data: ChartPoint[], colors: string[]): {
    total: number;
    r: number;
    circ: number;
    segments: DonutSegment[]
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
    return {total, r, circ, segments};
}

export function svgPointFromEvent(
    e: PointerEvent | MouseEvent,
    svgRect: DOMRect | undefined,
    W: number,
    H: number
): { x: number; y: number } | null {
    if (!svgRect || svgRect.width === 0 || svgRect.height === 0) return null;
    return {
        x: ((e.clientX - svgRect.left) / svgRect.width) * W,
        y: ((e.clientY - svgRect.top) / svgRect.height) * H,
    };
}

export function widgetPointFromEvent(e: PointerEvent | MouseEvent, widgetRect: DOMRect | undefined): {
    x: number;
    y: number
} {
    return {x: e.clientX - (widgetRect?.left ?? 0), y: e.clientY - (widgetRect?.top ?? 0)};
}

export function svgToWidgetPoint(
    sx: number,
    sy: number,
    svgRect: DOMRect | undefined,
    widgetRect: DOMRect | undefined,
    W: number,
    H: number
): { x: number; y: number } {
    if (!svgRect || !widgetRect) return {x: 0, y: 0};
    return {
        x: svgRect.left - widgetRect.left + (sx / W) * svgRect.width,
        y: svgRect.top - widgetRect.top + (sy / H) * svgRect.height,
    };
}
