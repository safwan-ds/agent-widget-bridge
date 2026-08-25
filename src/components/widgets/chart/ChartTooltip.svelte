<script lang="ts">
    interface Props {
        x: number;
        y: number;
        label: string;
        value: number;
        pct?: number;
        onMeasure?: (w: number, h: number) => void;
    }

    let {x, y, label, value, pct, onMeasure}: Props = $props();

    let tipEl: HTMLDivElement | null = $state(null);

    function measure(): void {
        if (!tipEl || !onMeasure) return;
        const r = tipEl.getBoundingClientRect();
        onMeasure(r.width, r.height);
    }

    $effect(() => {
        // re-measure when content changes
        void label;
        void value;
        void pct;
        if (tipEl && onMeasure) queueMicrotask(measure);
    });

    $effect(() => {
        if (!tipEl || !onMeasure || typeof ResizeObserver === 'undefined') return;
        const ro = new ResizeObserver(() => measure());
        ro.observe(tipEl);
        return () => ro.disconnect();
    });
</script>

<div bind:this={tipEl} class="tooltip" style="left: {x}px; top: {y}px" role="status">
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
        display: inline-flex;
        align-items: baseline;
        gap: 0.35rem;
        max-width: calc(100% - 28px);
        width: max-content;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .t-label {
        font-family: var(--font-body), sans-serif;
        font-size: 0.74rem;
        color: var(--ink-2);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        min-width: 0;
        flex: 1 1 auto;
    }

    .t-val {
        font-family: var(--font-mono), monospace;
        font-size: 0.74rem;
        font-weight: 600;
        color: var(--coral);
        white-space: nowrap;
        flex: none;
    }

    .t-pct {
        font-family: var(--font-mono), monospace;
        font-size: 0.68rem;
        color: var(--ink-4);
        white-space: nowrap;
        flex: none;
    }
</style>
