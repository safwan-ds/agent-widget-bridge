<script lang="ts">
    import type {ChartKind} from '../../../lib/types.ts';
    import {CHART_TYPES, MODE_LABELS} from '../../../lib/chart/constants.ts';

    interface Props {
        mode: ChartKind;
        onSwitch: (next: ChartKind) => void;
    }

    let {mode, onSwitch}: Props = $props();
</script>

<div class="chart-toolbar" aria-label="Chart type">
    {#each CHART_TYPES as t}
        <button class="chart-mode" class:on={mode === t} aria-pressed={mode === t} onclick={() => onSwitch(t)}>
            {MODE_LABELS[t]}
        </button>
    {/each}
</div>

<style>
    .chart-toolbar {
        display: flex;
        gap: 0.25rem;
        margin-bottom: 0.5rem;
    }

    .chart-mode {
        background: transparent;
        color: var(--ink-4);
        border: 1px solid var(--line-2);
        padding: 0.2rem 0.6rem;
        font-family: var(--font-display), sans-serif;
        font-size: 0.68rem;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        cursor: pointer;
        transition: border-color 0.15s, color 0.15s, background 0.15s;
        touch-action: manipulation;
    }

    @media (max-width: 600px) {
        .chart-mode {
            min-height: 44px;
            padding: 0.45rem 0.7rem;
        }
    }

    .chart-mode:hover {
        color: var(--ink-2);
        border-color: var(--line-3);
    }

    .chart-mode.on {
        background: var(--crimson);
        border-color: var(--crimson);
        color: var(--crimson-fg);
    }
</style>
