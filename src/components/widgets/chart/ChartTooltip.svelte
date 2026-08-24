<script lang="ts">
    interface Props {
        x: number;
        y: number;
        label: string;
        value: number;
        pct?: number;
    }

    let {x, y, label, value, pct}: Props = $props();
</script>

<div class="tooltip" style="left: {x}px; top: {y}px" role="status">
    <span class="t-label">{label}</span>
    <span class="t-val">{value}</span>
    {#if pct !== undefined}<span class="t-pct">({pct}%)</span>{/if}
</div>

<style>
    .tooltip {
        position: absolute;
        z-index: 6;
        transform: translate(-50%, -130%);
        pointer-events: none;
        background: var(--panel-3);
        border: 1px solid var(--line-3);
        padding: 0.32rem 0.55rem;
        white-space: nowrap;
        display: flex;
        align-items: baseline;
        gap: 0.35rem;
        max-width: calc(100% - 16px);
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .t-label {
        font-family: var(--font-body), sans-serif;
        font-size: 0.74rem;
        color: var(--ink-2);
    }

    .t-val {
        font-family: var(--font-mono), monospace;
        font-size: 0.74rem;
        font-weight: 600;
        color: var(--coral);
    }

    .t-pct {
        font-family: var(--font-mono), monospace;
        font-size: 0.68rem;
        color: var(--ink-4);
    }
</style>
