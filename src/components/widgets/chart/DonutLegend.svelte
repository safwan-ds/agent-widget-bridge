<script lang="ts">
    import type {DonutSegment} from '../../../lib/chart/geometry.ts';

    interface Props {
        segments: DonutSegment[];
        hoverIdx: number | null;
        pinnedIdx: number | null;
        peekIdx?: number | null;
        onHover: (i: number) => void;
        onLeave: (i: number) => void;
        onClick: (i: number) => void;
    }

    let {segments, hoverIdx, pinnedIdx, peekIdx = null, onHover, onLeave, onClick}: Props = $props();

    let holdTimer: ReturnType<typeof setTimeout> | null = null;
    let downPt: { x: number; y: number } | null = null;
    let holdFired = $state(false);
    let didHold = $state(false);
    let holdIdx: number | null = null;

    function isFineHover(e: PointerEvent): boolean {
        if (typeof window === 'undefined') return false;
        return e.pointerType === 'mouse' && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    }

    function clearHoldTimer(): void {
        if (holdTimer !== null) {
            clearTimeout(holdTimer);
            holdTimer = null;
        }
    }

    $effect(() => {
        return () => clearHoldTimer();
    });

    function handleDown(i: number, e: PointerEvent): void {
        if (isFineHover(e)) {
            onHover(i);
            return;
        }
        holdIdx = i;
        downPt = {x: e.clientX, y: e.clientY};
        didHold = false;
        holdFired = false;
        clearHoldTimer();
        holdTimer = setTimeout(() => {
            holdFired = true;
            didHold = true;
            onHover(i);
            try {
                (e.currentTarget as HTMLElement | null)?.setPointerCapture?.(e.pointerId);
            } catch { /* ignore */
            }
            if (shouldVibrate()) try {
                (navigator as unknown as { vibrate?: (n: number) => void }).vibrate?.(20);
            } catch { /* ignore */
            }
        }, 450);
    }

    function handleMove(e: PointerEvent): void {
        if (isFineHover(e)) return;
        if (holdTimer !== null && downPt) {
            const dx = e.clientX - downPt.x;
            const dy = e.clientY - downPt.y;
            if (Math.hypot(dx, dy) > 10) {
                clearHoldTimer();
                downPt = null;
                if (!holdFired && holdIdx !== null) {
                    onLeave(holdIdx);
                    holdIdx = null;
                }
            }
        }
    }

    function handleUp(e: PointerEvent, i: number): void {
        const wasHold = holdFired;
        clearHoldTimer();
        try {
            (e.currentTarget as HTMLElement | null)?.releasePointerCapture?.(e.pointerId);
        } catch { /* ignore */
        }
        if (wasHold) {
            // peek was shown — hide on release if not pinned, suppress click
            if (pinnedIdx !== i) onLeave(i);
            setTimeout(() => {
                didHold = false;
                holdFired = false;
                holdIdx = null;
            }, 500);
            e.preventDefault();
            downPt = null;
            return;
        }
        downPt = null;
        holdIdx = null;
        setTimeout(() => {
            didHold = false;
            holdFired = false;
        }, 50);
    }

    function handleCancel(e: PointerEvent | null, i: number): void {
        clearHoldTimer();
        try {
            (e?.currentTarget as HTMLElement | null)?.releasePointerCapture?.(e?.pointerId ?? 0);
        } catch { /* ignore */
        }
        downPt = null;
        if (holdFired) {
            onLeave(i);
        }
        holdFired = false;
        didHold = false;
        holdIdx = null;
    }

    function shouldVibrate(): boolean {
        if (typeof window === 'undefined') return true;
        try {
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
        } catch { /* ignore */
        }
        return true;
    }

    function handleClickWrapper(i: number, e: MouseEvent): void {
        if (didHold) {
            e.preventDefault();
            e.stopPropagation();
            return;
        }
        onClick(i);
        if (shouldVibrate()) try {
            (navigator as unknown as { vibrate?: (n: number) => void }).vibrate?.(15);
        } catch { /* ignore */
        }
    }

    function handleEnter(i: number, e: PointerEvent): void {
        if (isFineHover(e)) onHover(i);
    }

    function handleLeave(i: number, e: PointerEvent): void {
        if (isFineHover(e)) onLeave(i);
    }
</script>

<div class="donut-legend">
    {#each segments as seg, i}
        <button
                class="legend-item"
                class:active={i === (peekIdx ?? hoverIdx ?? pinnedIdx)}
                aria-pressed={pinnedIdx === i}
                onpointerenter={(e) => handleEnter(i, e as PointerEvent)}
                onpointerleave={(e) => handleLeave(i, e as PointerEvent)}
                onpointerdown={(e) => handleDown(i, e as PointerEvent)}
                onpointermove={handleMove as unknown as (e: PointerEvent) => void}
                onpointerup={(e) => handleUp(e as PointerEvent, i)}
                onpointercancel={(e) => handleCancel(e as unknown as PointerEvent, i)}
                onclick={(e) => handleClickWrapper(i, e as MouseEvent)}
        >
            <span class="legend-swatch" style="background: {seg.color}"></span>
            <span class="legend-label" title={seg.label}>{seg.label}</span>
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
        touch-action: manipulation;
        user-select: none;
        -webkit-touch-callout: none;
    }

    @media (max-width: 600px) {
        .legend-item {
            min-height: 44px;
            padding: 0.35rem 0.6rem;
        }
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
        max-width: 12ch;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .legend-value {
        color: var(--ink-4);
        font-family: var(--font-mono), monospace;
        font-size: 0.68rem;
    }
</style>
