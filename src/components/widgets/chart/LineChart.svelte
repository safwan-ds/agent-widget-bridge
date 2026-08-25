<script lang="ts">
    interface Pad {
        top: number;
        right: number;
        bottom: number;
        left: number
    }

    interface Pt {
        x: number;
        y: number;
        label: string; // truncated
        origLabel: string;
        value: number;
    }

    interface Props {
        points: Pt[];
        max: number;
        activeIdx: number | null;
        angle: number;
        ly: number;
        plotH: number;
        dynW: number;
        PADd: Pad;
    }

    let {points, max, activeIdx, angle, ly, plotH, dynW, PADd}: Props = $props();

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
<polyline points={points.map((p) => `${p.x},${p.y}`).join(' ')} fill="none"
          stroke="var(--coral)" stroke-width="2.5" opacity={activeIdx !== null ? 0.55 : 1}
          style="transition: opacity 0.12s ease"/>
{#each points as p, i}
    <circle cx={p.x} cy={p.y} r={i === activeIdx ? 7 : 4}
            fill={i === activeIdx ? 'var(--crimson)' : 'var(--coral)'}
            opacity={activeIdx !== null && i !== activeIdx ? 0.3 : 1}
            stroke="var(--bg-2)" stroke-width="1.5"
            style="transition: r 0.12s ease, fill 0.12s ease, opacity 0.12s ease"/>
    {@const lx = angle === 0 ? p.x : p.x + 3}
    <text
            x={lx}
            y={ly}
            text-anchor={angle === 0 ? (i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle') : 'middle'}
            transform={angle === 0 ? '' : `rotate(-${angle} ${lx} ${ly})`}
            class="axis-label"
            font-size={angle > 30 ? 9 : angle === 0 ? 11 : 10}
    ><title>{p.origLabel}</title>{p.label}</text>
{/each}

<style>
    .axis-label {
        fill: var(--ink-4);
    }
</style>
