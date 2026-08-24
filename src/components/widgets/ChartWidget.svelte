<script lang="ts">
    import type {ChartKind, WidgetAttrs} from '../../lib/types.ts';
    import {isChartKind} from '../../lib/types.ts';
    import {DONUT_COLORS, H, PAD, W} from '../../lib/chart/constants.ts';
    import {parseData} from '../../lib/chart/parseData.ts';
    import {computeBars, computeDonut, computePoints} from '../../lib/chart/geometry.ts';
    import ChartToolbar from './chart/ChartToolbar.svelte';
    import ChartTooltip from './chart/ChartTooltip.svelte';
    import DonutLegend from './chart/DonutLegend.svelte';
    import BarChart from './chart/BarChart.svelte';
    import LineChart from './chart/LineChart.svelte';
    import DonutChart from './chart/DonutChart.svelte';

    interface Props {
        attrs?: WidgetAttrs;
        content?: string;
    }

    let {attrs = {}, content = ''}: Props = $props();

    let title: string = $derived(attrs.title || '');
    let authoredType: ChartKind = $derived.by(() => {
        const raw = (attrs.chartType || attrs.type || 'bar').trim();
        return isChartKind(raw) ? raw : 'bar';
    });
    let userMode: ChartKind | null = $state(null);
    let mode: ChartKind = $derived(userMode ?? authoredType);
    let hoverIdx: number | null = $state(null);
    let pinnedIdx: number | null = $state(null);
    let tip: { x: number; y: number; label: string; value: number; pct?: number } | null = $state(null);

    let widgetRef = $state<HTMLDivElement | null>(null);
    let svgRef = $state<SVGSVGElement | null>(null);

    let data = $derived(parseData(attrs, content));

    let max: number = $derived(Math.max(...data.map((d) => d.value), 1));
    let plotW: number = $derived(W - PAD.left - PAD.right);
    let plotH: number = $derived(H - PAD.top - PAD.bottom);
    let barW: number = $derived((plotW / Math.max(data.length, 1)) * 0.6);

    let bars = $derived(computeBars(data, plotW, plotH, barW, max));

    let points = $derived(computePoints(data, plotW, plotH, max));

    let donut = $derived(computeDonut(data, DONUT_COLORS));

    let activeIdx: number | null = $derived.by(() => {
        const i = hoverIdx ?? pinnedIdx;
        return i !== null && i >= 0 && i < data.length ? i : null;
    });

    function switchMode(next: ChartKind): void {
        userMode = next;
        hoverIdx = null;
        pinnedIdx = null;
        tip = null;
    }

    function svgPoint(e: PointerEvent | MouseEvent): { x: number; y: number } | null {
        const rect = svgRef?.getBoundingClientRect();
        if (!rect || rect.width === 0 || rect.height === 0) return null;
        return {
            x: ((e.clientX - rect.left) / rect.width) * W,
            y: ((e.clientY - rect.top) / rect.height) * H,
        };
    }

    function widgetPoint(e: PointerEvent | MouseEvent): { x: number; y: number } {
        const rect = widgetRef?.getBoundingClientRect();
        return {x: e.clientX - (rect?.left ?? 0), y: e.clientY - (rect?.top ?? 0)};
    }

    function svgToWidget(sx: number, sy: number): { x: number; y: number } {
        const rect = svgRef?.getBoundingClientRect();
        const brect = widgetRef?.getBoundingClientRect();
        if (!rect || !brect) return {x: 0, y: 0};
        return {
            x: rect.left - brect.left + (sx / W) * rect.width,
            y: rect.top - brect.top + (sy / H) * rect.height,
        };
    }

    function hitTest(x: number, y: number): number | null {
        if (mode === 'bar') {
            const i = bars.findIndex((b) => x >= b.x && x <= b.x + barW);
            return i >= 0 ? i : null;
        }
        if (mode === 'line') {
            if (points.length === 0) return null;
            let best = 0;
            let bestD = Infinity;
            points.forEach((p, i) => {
                const d = Math.abs(p.x - x);
                if (d < bestD) {
                    bestD = d;
                    best = i;
                }
            });
            const bw = plotW / Math.max(points.length - 1, 1);
            return bestD <= bw / 2 + 6 ? best : null;
        }
        const cx = W / 2;
        const cy = PAD.top + plotH / 2 + 6;
        const dist = Math.hypot(x - cx, y - cy);
        // Use geometry.ts radius (80) as source of truth; allow stroke-width slop.
        const inner = donut.r - 20;
        const outer = donut.r + 20;
        if (dist < inner || dist > outer) return null;
        let angle = Math.atan2(x - cx, -(y - cy));
        if (angle < 0) angle += 2 * Math.PI;
        let acc = 0;
        for (let i = 0; i < donut.segments.length; i++) {
            acc += donut.segments[i].frac;
            if (angle <= acc * 2 * Math.PI) return i;
        }
        return donut.segments.length - 1;
    }

    function clampTipPosition(x: number, y: number): { x: number; y: number } {
        const w = widgetRef?.clientWidth ?? 0;
        const h = widgetRef?.clientHeight ?? 0;
        if (w === 0 || h === 0) return {x, y};
        // Estimate tooltip half-width (max content ~ 160px) + padding; keeps tooltip inside borders
        // and prevents it from triggering overflow/scrollbars at the widget edge.
        const halfW = 72;
        const pad = 8;
        const minX = halfW + pad;
        const maxX = w - halfW - pad;
        let cx = x;
        if (maxX > minX) cx = Math.max(minX, Math.min(maxX, x));
        else cx = Math.max(pad, Math.min(w - pad, x));
        // Keep tooltip (which is translated -130% above the point) inside top border.
        const minY = 42;
        let cy = y;
        if (cy < minY) cy = minY;
        if (cy > h - pad) cy = h - pad;
        return {x: cx, y: cy};
    }

    function showTipAt(idx: number, x: number, y: number): void {
        const d = data[idx];
        if (!d) return;
        const seg = donut.segments[idx];
        const p = clampTipPosition(x, y);
        tip = {x: p.x, y: p.y, label: d.label, value: d.value, pct: mode === 'donut' && seg ? seg.pct : undefined};
    }

    function showTipAtIndex(idx: number): void {
        const d = data[idx];
        if (!d) return;
        let sx = 0;
        let sy = 0;
        if (mode === 'bar') {
            const b = bars[idx];
            sx = b.x + barW / 2;
            sy = b.y - 8;
        } else if (mode === 'line') {
            const p = points[idx];
            sx = p.x;
            sy = p.y - 10;
        } else {
            let a = 0;
            for (let j = 0; j < idx; j++) a += donut.segments[j].frac;
            a += donut.segments[idx].frac / 2;
            const ang = a * 2 * Math.PI;
            sx = W / 2 + Math.sin(ang) * donut.r;
            sy = PAD.top + plotH / 2 + 6 - Math.cos(ang) * donut.r;
        }
        const pt = svgToWidget(sx, sy);
        showTipAt(idx, pt.x, pt.y);
    }

    function clearHover(): void {
        hoverIdx = null;
        if (pinnedIdx === null) tip = null;
    }

    function handleMove(e: PointerEvent): void {
        const p = svgPoint(e);
        if (!p) return;
        const idx = hitTest(p.x, p.y);
        hoverIdx = idx;
        if (idx !== null) showTipAt(idx, widgetPoint(e).x, widgetPoint(e).y);
        else if (pinnedIdx === null) tip = null;
    }

    function handleClick(e: MouseEvent): void {
        if (e.detail === 0) return;
        const p = svgPoint(e);
        if (!p) return;
        const idx = hitTest(p.x, p.y);
        if (idx === null) {
            pinnedIdx = null;
            if (hoverIdx === null) tip = null;
            return;
        }
        if (pinnedIdx === idx) {
            pinnedIdx = null;
            tip = null;
            return;
        }
        pinnedIdx = idx;
        const bp = widgetPoint(e);
        showTipAt(idx, bp.x, bp.y);
    }

    function handleKeydown(e: KeyboardEvent): void {
        if (data.length === 0) return;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
            e.preventDefault();
            const next = Math.min(data.length - 1, (activeIdx === null ? -1 : activeIdx) + 1);
            hoverIdx = next;
            showTipAtIndex(next);
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
            e.preventDefault();
            const next = Math.max(0, (activeIdx === null ? data.length : activeIdx) - 1);
            hoverIdx = next;
            showTipAtIndex(next);
        } else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (activeIdx === null) return;
            pinnedIdx = pinnedIdx === activeIdx ? null : activeIdx;
            if (pinnedIdx === null) {
                if (hoverIdx === null) tip = null;
            } else showTipAtIndex(pinnedIdx);
        }
    }
</script>

{#if data.length === 0}
    <div class="chart-empty">No chart data provided</div>
{:else}
    <div class="chart-widget" bind:this={widgetRef} role="group" aria-label={title || 'chart'}
         onpointerleave={clearHover}>
        {#if title}
            <div class="chart-title">{title}</div>
        {/if}
        <ChartToolbar mode={mode} onSwitch={switchMode}/>
        <button type="button" class="chart-surface" aria-label={title ? `${title} chart` : 'chart'}
                onpointermove={handleMove} onclick={handleClick} onkeydown={handleKeydown}>
            <svg bind:this={svgRef} viewBox="0 0 {W} {H}" width="100%" role="img"
                 aria-label={title ? `${title} chart` : 'chart'}>
                {#if mode === 'bar'}
                    <BarChart bars={bars} max={max} barW={barW} activeIdx={activeIdx}/>
                {:else if mode === 'line'}
                    <LineChart points={points} {max} activeIdx={activeIdx}/>
                {:else if mode === 'donut'}
                    <DonutChart total={donut.total} r={donut.r} circ={donut.circ} segments={donut.segments}
                                activeIdx={activeIdx}/>
                {/if}
            </svg>
        </button>
        {#if mode === 'donut'}
            <DonutLegend segments={donut.segments} hoverIdx={hoverIdx} pinnedIdx={pinnedIdx}
                         onHover={(i) => hoverIdx = i} onLeave={(i) => { if (hoverIdx === i) hoverIdx = null; }}
                         onClick={(i) => pinnedIdx = pinnedIdx === i ? null : i}/>
        {/if}
        {#if tip}
            <ChartTooltip x={tip.x} y={tip.y} label={tip.label} value={tip.value} pct={tip.pct}/>
        {/if}
    </div>
{/if}

<style>
    .chart-widget {
        margin: 0.5rem 0;
        border: 1px solid var(--line);
        background: var(--bg-2);
        padding: 0.75rem;
        position: relative;
        width: 100%;
        max-width: min(100%, 34rem);
        overflow: hidden;
        box-sizing: border-box;
        container-type: inline-size;
    }

    .chart-title {
        font-size: 0.82rem;
        font-weight: 600;
        color: var(--ink-2);
        margin-bottom: 0.4rem;
        font-family: var(--font-display), sans-serif;
    }

    .chart-empty {
        border: 1px dashed var(--line-3);
        padding: 1.25rem;
        text-align: center;
        color: var(--ink-4);
        font-size: 0.85rem;
        margin: 0.5rem 0;
    }

    .chart-surface {
        display: block;
        width: 100%;
        padding: 0;
        border: none;
        background: transparent;
        text-align: left;
        font: inherit;
        color: inherit;
        cursor: pointer;
        outline: none;
    }

    .chart-surface svg {
        display: block;
        width: 100%;
        height: auto;
        max-width: 100%;
    }

    .chart-surface:focus-visible {
        outline: 1px solid var(--crimson);
        outline-offset: 2px;
    }

    @media (prefers-reduced-motion: reduce) {
        .chart-surface {
            transition: none !important;
        }
    }
</style>
