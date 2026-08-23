<script lang="ts">
    import {H, PAD, W} from '../../../lib/chart/constants.ts';

    interface Props {
        total: number;
        r: number;
        circ: number;
        segments: Array<{ color: string; dash: number; offset: number }>;
        activeIdx: number | null;
    }

    let {total, r, circ, segments, activeIdx}: Props = $props();
    let plotH = H - PAD.top - PAD.bottom;
    let cy = PAD.top + plotH / 2 + 6;
    let cx = W / 2;
</script>

{#each segments as seg, i}
    <circle cx={cx} cy={cy} r={r} fill="none" stroke={seg.color}
            stroke-width={i === activeIdx ? 34 : 26}
            opacity={activeIdx !== null && i !== activeIdx ? 0.3 : 1}
            stroke-dasharray="{seg.dash} {circ - seg.dash}" stroke-dashoffset={seg.offset}
            transform="rotate(-90 {cx} {cy})"
            style="transition: stroke-width 0.12s ease, opacity 0.12s ease"/>
{/each}
<text x={cx} y={cy - 4} text-anchor="middle" class="donut-total" font-size="22" font-weight="700">{total}</text>
<text x={cx} y={cy + 16} text-anchor="middle" class="axis-label" font-size="11">total</text>

<style>
    .axis-label {
        fill: var(--ink-4);
    }

    .donut-total {
        fill: var(--ink);
    }
</style>
