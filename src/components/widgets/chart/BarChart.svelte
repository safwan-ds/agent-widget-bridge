<script lang="ts">
    import {H, PAD, W} from '../../../lib/chart/constants.ts';

    interface Bar {
        x: number;
        y: number;
        h: number;
        bw: number;
        label: string;
        value: number;
    }

    interface Props {
        bars: Bar[];
        max: number;
        barW: number;
        activeIdx: number | null;
    }

    let {bars, max, barW, activeIdx}: Props = $props();
    let plotH = H - PAD.top - PAD.bottom;

    function formatTick(v: number): string {
        if (v === 0) return '0';
        if (max >= 100) return Math.round(v).toString();
        if (max >= 1) return v % 1 === 0 ? v.toString() : v.toFixed(1);
        return v.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
    }
</script>

{#each [0, 0.25, 0.5, 0.75, 1] as tick}
    <line x1={PAD.left} y1={PAD.top + plotH * tick} x2={W - PAD.right} y2={PAD.top + plotH * tick}
          stroke="var(--line-2)" stroke-width="1" stroke-dasharray="4 4"/>
    <text x={PAD.left - 8} y={PAD.top + plotH * tick + 4} text-anchor="end" class="axis-label" font-size="10">
        {formatTick(max * (1 - tick))}
    </text>
{/each}
{#each bars as b, i}
    <rect x={b.x} y={b.y} width={barW} height={b.h}
          fill={i === activeIdx ? 'var(--coral)' : 'var(--crimson)'}
          opacity={activeIdx !== null && i !== activeIdx ? 0.3 : 0.9}
          style="transition: fill 0.12s ease, opacity 0.12s ease"/>
    <text x={b.x + barW / 2} y={b.y - 6} text-anchor="middle" class="value-label" font-size="11">{b.value}</text>
    <text x={b.x + barW / 2} y={H - 10} text-anchor="middle" class="axis-label" font-size="11">{b.label}</text>
{/each}

<style>
    .axis-label {
        fill: var(--ink-4);
    }

    .value-label {
        fill: var(--ink-3);
    }
</style>
