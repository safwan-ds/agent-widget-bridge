<script lang="ts">
    interface Pad {
        top: number;
        right: number;
        bottom: number;
        left: number
    }

    interface Bar {
        x: number;
        y: number;
        h: number;
        bw: number;
        label: string; // truncated display label
        origLabel: string; // full label for <title>
        value: number;
    }

    interface Props {
        bars: Bar[];
        max: number;
        barW: number;
        activeIdx: number | null;
        angle: number;
        ly: number;
        plotH: number;
        dynW: number;
        PADd: Pad;
    }

    let {bars, max, barW, activeIdx, angle, ly, plotH, dynW, PADd}: Props = $props();

    function formatTick(v: number): string {
        if (v === 0) return '0';
        if (max >= 100) return Math.round(v).toString();
        if (max >= 1) return v % 1 === 0 ? v.toString() : v.toFixed(1);
        return v.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
    }
</script>

{#each [0, 0.25, 0.5, 0.75, 1] as tick}
    <line x1={PADd.left} y1={PADd.top + plotH * tick} x2={dynW - PADd.right} y2={PADd.top + plotH * tick}
          stroke="var(--line-2)" stroke-width="1" stroke-dasharray="4 4"/>
    <text x={PADd.left - 8} y={PADd.top + plotH * tick + 4} text-anchor="end" class="axis-label" font-size="10">
        {formatTick(max * (1 - tick))}
    </text>
{/each}
{#each bars as b, i}
    <rect x={b.x} y={b.y} width={barW} height={b.h}
          fill={i === activeIdx ? 'var(--coral)' : 'var(--crimson)'}
          opacity={activeIdx !== null && i !== activeIdx ? 0.3 : 0.9}
          style="transition: fill 0.12s ease, opacity 0.12s ease"/>
    <text x={b.x + barW / 2} y={b.y - 6} text-anchor="middle" class="value-label" font-size="11">{b.value}</text>
    {@const lx0 = b.x + barW / 2}
    {@const lx = angle === 0 ? lx0 : lx0 + 3}
    <text
            x={lx}
            y={ly}
            text-anchor={angle === 0 ? 'middle' : 'middle'}
            transform={angle === 0 ? '' : `rotate(-${angle} ${lx} ${ly})`}
            class="axis-label"
            font-size={angle > 30 ? 9 : angle === 0 ? 11 : 10}
    ><title>{b.origLabel}</title>{b.label}</text>
{/each}

<style>
    .axis-label {
        fill: var(--ink-4);
        /* SVG text doesn't support CSS ellipsis directly — truncation is via JS truncateLabel.
           Keep full label in <title> for a11y/hover; this is fallback if foreignObject is used later. */
    }

    .value-label {
        fill: var(--ink-3);
    }
</style>
