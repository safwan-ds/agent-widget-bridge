<script lang="ts">
    import type {DonutSegment} from '../../../lib/chart/geometry.ts';

    interface Props {
        segments: DonutSegment[];
        hoverIdx: number | null;
        pinnedIdx: number | null;
        onHover: (i: number) => void;
        onLeave: (i: number) => void;
        onClick: (i: number) => void;
    }

    let {segments, hoverIdx, pinnedIdx, onHover, onLeave, onClick}: Props = $props();
</script>

<div class="donut-legend">
    {#each segments as seg, i}
        <button
                class="legend-item"
                class:active={i === (hoverIdx ?? pinnedIdx)}
                aria-pressed={pinnedIdx === i}
                onpointerenter={() => onHover(i)}
                onpointerleave={() => onLeave(i)}
                onclick={() => onClick(i)}
        >
            <span class="legend-swatch" style="background: {seg.color}"></span>
            <span class="legend-label">{seg.label}</span>
            <span class="legend-value">{seg.value} · {seg.pct}%</span>
        </button>
    {/each}
</div>

<style>
    .donut-legend {
        display: flex;
        flex-wrap: wrap;
        gap: 0.35rem;
        margin-top: 0.5rem;
    }

    .legend-item {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        background: transparent;
        border: 1px solid transparent;
        padding: 0.22rem 0.5rem;
        font-family: var(--font-body), sans-serif;
        font-size: 0.75rem;
        color: var(--ink-3);
        cursor: pointer;
        transition: border-color 0.15s, color 0.15s, background 0.15s;
    }

    .legend-item:hover {
        color: var(--ink);
        border-color: var(--line-3);
    }

    .legend-item.active {
        color: var(--ink);
        border-color: var(--line-3);
        background: var(--panel-3);
    }

    .legend-swatch {
        width: 9px;
        height: 9px;
        flex: none;
    }

    .legend-label {
        font-weight: 600;
    }

    .legend-value {
        color: var(--ink-4);
        font-family: var(--font-mono), monospace;
        font-size: 0.68rem;
    }
</style>
