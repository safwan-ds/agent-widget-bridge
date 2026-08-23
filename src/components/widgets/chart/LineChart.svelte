<script lang="ts">
    import {H, PAD, W} from '../../../lib/chart/constants.ts';

    interface Pt {
        x: number;
        y: number;
        label: string;
        value: number;
    }

    interface Props {
        points: Pt[];
        activeIdx: number | null;
    }

    let {points, activeIdx}: Props = $props();
    let plotH = H - PAD.top - PAD.bottom;
</script>

{#each [0, 0.25, 0.5, 0.75, 1] as tick}
    <line x1={PAD.left} y1={PAD.top + plotH * tick} x2={W - PAD.right} y2={PAD.top + plotH * tick}
          stroke="var(--line-2)" stroke-width="1" stroke-dasharray="4 4"/>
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
    <text x={p.x} y={H - 10} text-anchor="middle" class="axis-label" font-size="11">{p.label}</text>
{/each}

<style>
    .axis-label {
        fill: var(--ink-4);
    }
</style>
