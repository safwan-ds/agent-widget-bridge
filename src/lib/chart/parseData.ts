import type {ChartPoint, WidgetAttrs} from '../types.ts';

/**
 * Strict chart data parser — single source of truth for chart data.
 * Prefer `tryParseChartData` for validation (null on failure); `parseData`
 * is the lenient UI helper that returns `[]` on failure.
 *
 * @param attrs - Widget attributes (may contain a `data` JSON string).
 * @param content - Inner content of the chart widget (CSV lines).
 * @returns Array of {@link ChartPoint} on success, `null` on any validation failure.
 */
export function tryParseChartData(attrs: WidgetAttrs, content: string): ChartPoint[] | null {
    if (attrs.data) {
        try {
            const parsed: unknown = JSON.parse(attrs.data);
            if (!Array.isArray(parsed) || parsed.length === 0) return null;
            const points: ChartPoint[] = [];
            for (const d of parsed) {
                if (
                    typeof d !== 'object' ||
                    d === null ||
                    typeof (d as { label?: unknown }).label !== 'string' ||
                    typeof (d as { value?: unknown }).value !== 'number' ||
                    Number.isNaN((d as { value: number }).value)
                )
                    return null;
                points.push({label: (d as { label: string }).label, value: (d as { value: number }).value});
            }
            return points;
        } catch {
            return null;
        }
    }
    const lines = (content || '')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
    if (lines.length === 0) return null;
    const points: ChartPoint[] = [];
    for (const line of lines) {
        const idx = line.indexOf(',');
        if (idx === -1) return null;
        const label = line.slice(0, idx).trim();
        const valueStr = line.slice(idx + 1).trim();
        if (!label) return null;
        const value = Number(valueStr);
        if (Number.isNaN(value)) return null;
        points.push({label, value});
    }
    return points.length > 0 ? points : null;
}

/**
 * Parse chart data from widget attributes or CSV content.
 * Prefers the `data` JSON attribute; falls back to parsing `label,value` lines.
 * Strict: rejects NaN (unlike legacy `parseFloat(...)||0` silent coercion).
 *
 * @param attrs - Widget attributes (may contain a `data` JSON string).
 * @param content - Inner content of the chart widget (CSV lines).
 * @returns Array of {@link ChartPoint} objects (empty array if invalid).
 */
export function parseData(attrs: WidgetAttrs, content: string): ChartPoint[] {
    return tryParseChartData(attrs, content) ?? [];
}
