<script lang="ts">
    import type {ChartKind, WidgetAttrs} from '../../lib/types.ts';
    import {isChartKind} from '../../lib/types.ts';
    import {
        calcAngleCapped,
        DONUT_COLORS,
        H,
        MIN_BW,
        MIN_BW_MIN,
        PAD,
        TRUNC_LIMIT,
        TRUNC_LIMIT_DENSE,
        truncateLabel,
        W
    } from '../../lib/chart/constants.ts';
    import {parseData} from '../../lib/chart/parseData.ts';
    import {computeBars, computeDonut, computePoints} from '../../lib/chart/geometry.ts';
    import ChartToolbar from './chart/ChartToolbar.svelte';
    import ChartTooltip from './chart/ChartTooltip.svelte';
    import DonutLegend from './chart/DonutLegend.svelte';
    import BarChart from './chart/BarChart.svelte';
    import LineChart from './chart/LineChart.svelte';
    import DonutChart from './chart/DonutChart.svelte';

    interface Props {
        attrs?: WidgetAttrs;
        content?: string;
    }

    let {attrs = {}, content = ''}: Props = $props();

    let title: string = $derived(attrs.title || '');
    let authoredType: ChartKind = $derived.by(() => {
        const raw = (attrs.chartType || attrs.type || 'bar').trim();
        return isChartKind(raw) ? raw : 'bar';
    });
    let userMode: ChartKind | null = $state(null);
    let mode: ChartKind = $derived(userMode ?? authoredType);
    let hoverIdx: number | null = $state(null);
    let pinnedIdx: number | null = $state(null);
    let tip: { x: number; y: number; label: string; value: number; pct?: number } | null = $state(null);

    let widgetRef = $state<HTMLDivElement | null>(null);
    let svgRef = $state<SVGSVGElement | null>(null);
    let scrollRef = $state<HTMLDivElement | null>(null);
    let availW = $state(0);

    let data = $derived(parseData(attrs, content));

    let max: number = $derived(Math.max(...data.map((d) => d.value), 1));

    // --- truncation: axis labels are truncated, full value stays in tooltip ---
    let truncLimit: number = $derived(data.length >= 6 ? TRUNC_LIMIT_DENSE : TRUNC_LIMIT);
    let truncatedData = $derived(data.map((d) => ({...d, label: truncateLabel(d.label, truncLimit)})));
    // truncated length drives layout so extra height never explodes
    let maxLen: number = $derived(Math.max(...truncatedData.map((d) => d.label.length), 0));
    // cap angle to 45° — bounds extraH and keeps truncated text inside viewBox
    let angle: number = $derived(calcAngleCapped(maxLen, data.length, 45));

    // --- shrink-then-scroll: measure container, shrink down to MIN_BW_MIN, else scroll ---
    let idealW: number = $derived(Math.max(W, PAD.left + PAD.right + data.length * MIN_BW));
    let minW: number = $derived(PAD.left + PAD.right + data.length * MIN_BW_MIN);
    let dynW: number = $derived.by(() => {
        if (availW <= 0) return idealW;
        // donut: fixed-size circle, always center in available width
        if (mode === 'donut') return availW;
        // stretch: chart smaller than container → fill available width
        if (idealW <= availW) return availW;
        // shrink: check if labels fit and bars are usable
        if (minW <= availW) {
            const slotW = (availW - PAD.left - PAD.right) / Math.max(data.length, 1);
            // bars must be ≥ 16px (60% of slot)
            if (slotW * 0.6 < 16) return idealW;
            // rotated labels must fit within the slot
            if (angle > 0 && maxLen > 0) {
                const charW = angle > 30 ? 5.2 : 6;
                const rotatedW = maxLen * charW * Math.cos((angle * Math.PI) / 180);
                if (rotatedW > slotW) return idealW;
            }
            return availW;
        }
        return idealW;
    });
    let isScrollable: boolean = $derived(availW > 0 && idealW > availW && dynW === idealW);
    let extraH: number = $derived.by(() => {
        if (angle === 0) return 0;
        const charW = angle > 30 ? 5.2 : 6;
        const need = Math.ceil(Math.abs(Math.sin((angle * Math.PI) / 180)) * maxLen * charW) + 12;
        const availBottom = H - (PAD.top + (H - PAD.top - PAD.bottom) + 8);
        const raw = Math.max(0, need - availBottom);
        // clamp so added height never dominates — max 48px covers 45° with 12ch
        return Math.min(raw, 48);
    });
    // Keep plotH 206 via growing both PAD.bottom and H together
    let PADd = $derived({...PAD, bottom: PAD.bottom + extraH});
    let dynH: number = $derived(H + extraH);
    let plotW: number = $derived(dynW - PADd.left - PADd.right);
    let plotH: number = $derived(dynH - PADd.top - PADd.bottom);
    let barW: number = $derived((plotW / Math.max(data.length, 1)) * 0.6);
    // ly shared with children — avoids duplicate calc
    let ly: number = $derived.by(() => {
        if (angle === 0) return PADd.top + plotH + 14;
        const charW = angle > 30 ? 5.2 : 6;
        const need = Math.ceil(Math.abs(Math.sin((angle * Math.PI) / 180)) * maxLen * charW);
        return PADd.top + plotH + 14 + Math.ceil(need * 0.35 + 4);
    });

    // geometry uses truncated labels for positioning but original labels for tooltip
    let bars = $derived(
        computeBars(truncatedData, plotW, plotH, barW, max).map((b, i) => ({
            ...b,
            origLabel: data[i]?.label ?? b.label
        }))
    );

    let points = $derived(
        computePoints(truncatedData, plotW, plotH, max).map((p, i) => ({
            ...p,
            origLabel: data[i]?.label ?? p.label
        }))
    );

    let donut = $derived(computeDonut(data, DONUT_COLORS));
    let donutCx: number = $derived(dynW / 2);
    let donutCy: number = $derived(PADd.top + plotH / 2 + 6);

    // --- mobile hold peek (B clean separation) ---
    let peekIdx: number | null = $state(null);
    let savedTip: { x: number; y: number; label: string; value: number; pct?: number } | null = null;
    let savedHover: number | null = null;
    let holdTimer: ReturnType<typeof setTimeout> | null = null;
    let downPt: { x: number; y: number } | null = null;
    let lastMoveX = 0;
    let scrolling = false;
    let holdFired = $state(false);
    let didHold = $state(false);

    // relative offset so finger doesn't cover peek on phones vs tablets
    function getTouchPeekOffset(): number {
        if (typeof window === 'undefined') return 40;
        return Math.round(Math.min(48, Math.max(28, window.innerHeight * 0.05)));
    }

    let lastPeekVibrateAt = 0;
    const PEEK_TICK_MS = 10;
    const PEEK_TICK_MIN_INTERVAL = 35;

    function shouldVibrate(): boolean {
        if (typeof window === 'undefined') return true;
        try {
            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
        } catch { /* ignore */
        }
        return true;
    }

    let measuredTipW = $state(0);
    let measuredTipH = $state(0);

    function handleTipMeasure(w: number, h: number): void {
        measuredTipW = w;
        measuredTipH = h;
        // re-clamp current tip if already shown
        if (tip) {
            const p = clampTipPosition(tip.x, tip.y);
            // only update if clamp changes meaningfully (avoid jitter)
            if (Math.abs(p.x - tip.x) > 1 || Math.abs(p.y - tip.y) > 1) tip = {...tip, x: p.x, y: p.y};
        }
    }

    function tryVibrateTick(): void {
        if (!shouldVibrate()) return;
        if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
        const now = (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
        if (now - lastPeekVibrateAt < PEEK_TICK_MIN_INTERVAL) return;
        lastPeekVibrateAt = now;
        try {
            (navigator as unknown as { vibrate?: (n: number) => void }).vibrate?.(PEEK_TICK_MS);
        } catch { /* ignore */
        }
    }

    let activeIdx: number | null = $derived.by(() => {
        const i = peekIdx ?? hoverIdx ?? pinnedIdx;
        return i !== null && i >= 0 && i < data.length ? i : null;
    });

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

    // Dynamic shrink-then-scroll: observe available width for responsive sizing
    $effect(() => {
        const widget = widgetRef;
        const scrollEl = scrollRef;
        if (!widget) return;
        const compute = (): void => {
            const target = scrollEl ?? widget;
            let w = 0;
            if (scrollEl) {
                w = scrollEl.clientWidth;
            } else {
                // fallback: widget inner width (subtract padding)
                try {
                    const cs = getComputedStyle(widget);
                    const padL = parseFloat(cs.paddingLeft) || 0;
                    const padR = parseFloat(cs.paddingRight) || 0;
                    w = widget.clientWidth - padL - padR;
                } catch {
                    w = widget.clientWidth;
                }
            }
            if (w > 0 && Math.abs(w - availW) > 1) availW = Math.floor(w);
        };
        compute();
        let ro: ResizeObserver | null = null;
        if (typeof ResizeObserver !== 'undefined') {
            ro = new ResizeObserver(() => compute());
            ro.observe(widget);
            if (scrollEl) ro.observe(scrollEl);
        }
        const onWinResize = (): void => compute();
        if (typeof window !== 'undefined') window.addEventListener('resize', onWinResize);
        return () => {
            ro?.disconnect();
            if (typeof window !== 'undefined') window.removeEventListener('resize', onWinResize);
        };
    });

    function cancelHold(): void {
        clearHoldTimer();
        downPt = null;
        holdFired = false;
    }

    function switchMode(next: ChartKind): void {
        userMode = next;
        peekIdx = null;
        hoverIdx = null;
        pinnedIdx = null;
        tip = null;
        savedTip = null;
        savedHover = null;
        clearHoldTimer();
        downPt = null;
        holdFired = false;
        didHold = false;
        lastPeekVibrateAt = 0;
    }

    function svgPoint(e: PointerEvent | MouseEvent): { x: number; y: number } | null {
        const rect = svgRef?.getBoundingClientRect();
        if (!rect || rect.width === 0 || rect.height === 0) return null;
        return {
            x: ((e.clientX - rect.left) / rect.width) * dynW,
            y: ((e.clientY - rect.top) / rect.height) * dynH,
        };
    }

    function widgetPoint(e: PointerEvent | MouseEvent): { x: number; y: number } {
        const rect = widgetRef?.getBoundingClientRect();
        return {x: e.clientX - (rect?.left ?? 0), y: e.clientY - (rect?.top ?? 0)};
    }

    function svgToWidget(sx: number, sy: number): { x: number; y: number } {
        const rect = svgRef?.getBoundingClientRect();
        const brect = widgetRef?.getBoundingClientRect();
        if (!rect || !brect) return {x: 0, y: 0};
        return {
            x: rect.left - brect.left + (sx / dynW) * rect.width,
            y: rect.top - brect.top + (sy / dynH) * rect.height,
        };
    }

    function peekPos(e: PointerEvent | MouseEvent): { x: number; y: number } {
        const p = widgetPoint(e);
        // Keep tip inside bounds via clampTipPosition — stop at edge, don't flip below finger
        return {x: p.x, y: p.y - getTouchPeekOffset()};
    }

    function peekPosFromXY(clientX: number, clientY: number): { x: number; y: number } {
        const brect = widgetRef?.getBoundingClientRect();
        const off = getTouchPeekOffset();
        const x = clientX - (brect?.left ?? 0);
        const y = clientY - (brect?.top ?? 0) - off;
        return {x, y};
    }

    function hitTest(x: number, y: number): number | null {
        if (mode === 'bar') {
            const i = bars.findIndex((b) => x >= b.x && x <= b.x + barW);
            return i >= 0 ? i : null;
        }
        if (mode === 'line') {
            if (points.length === 0) return null;
            let best = 0;
            let bestD = Infinity;
            points.forEach((p, i) => {
                const d = Math.abs(p.x - x);
                if (d < bestD) {
                    bestD = d;
                    best = i;
                }
            });
            const bw = plotW / Math.max(points.length - 1, 1);
            return bestD <= bw / 2 + 6 ? best : null;
        }
        const cx = dynW / 2;
        const cy = PADd.top + plotH / 2 + 6;
        const dist = Math.hypot(x - cx, y - cy);
        // Use geometry.ts radius (80) as source of truth; allow stroke-width slop.
        const inner = donut.r - 20;
        const outer = donut.r + 20;
        if (dist < inner || dist > outer) return null;
        let angle = Math.atan2(x - cx, -(y - cy));
        if (angle < 0) angle += 2 * Math.PI;
        let acc = 0;
        for (let i = 0; i < donut.segments.length; i++) {
            acc += donut.segments[i].frac;
            if (angle <= acc * 2 * Math.PI) return i;
        }
        return donut.segments.length - 1;
    }

    function clampTipPosition(x: number, y: number): { x: number; y: number } {
        const rect = widgetRef?.getBoundingClientRect();
        const w = rect?.width ?? widgetRef?.clientWidth ?? 0;
        const h = rect?.height ?? widgetRef?.clientHeight ?? 0;
        if (w === 0 || h === 0) return {x, y};
        // Measure real tip size ( capped 180px via max-width:min(180px,...) ), fallback to estimate.
        const halfW = measuredTipW > 0 ? measuredTipW / 2 : 90;
        const estH = measuredTipH > 0 ? measuredTipH : 32;
        const pad = 14;
        const minX = halfW + pad;
        const maxX = w - halfW - pad;
        let cx = x;
        if (maxX > minX) cx = Math.max(minX, Math.min(maxX, x));
        else cx = Math.max(pad, Math.min(w - pad, x));
        // translate -130% ≈ 1.3 * tip height above anchor, plus title+toolbar chrome (~18-24px)
        const minY = estH * 1.3 + 18;
        let cy = y;
        if (cy < minY) cy = minY;
        if (cy > h - pad) cy = h - pad;
        return {x: cx, y: cy};
    }

    function showTipAt(idx: number, x: number, y: number): void {
        const d = data[idx];
        if (!d) return;
        const seg = donut.segments[idx];
        const p = clampTipPosition(x, y);
        tip = {x: p.x, y: p.y, label: d.label, value: d.value, pct: mode === 'donut' && seg ? seg.pct : undefined};
    }

    function showTipAtIndex(idx: number): void {
        const d = data[idx];
        if (!d) return;
        let sx = 0;
        let sy = 0;
        if (mode === 'bar') {
            const b = bars[idx];
            sx = b.x + barW / 2;
            sy = b.y - 8;
        } else if (mode === 'line') {
            const p = points[idx];
            sx = p.x;
            sy = p.y - 10;
        } else {
            let a = 0;
            for (let j = 0; j < idx; j++) a += donut.segments[j].frac;
            a += donut.segments[idx].frac / 2;
            const ang = a * 2 * Math.PI;
            sx = dynW / 2 + Math.sin(ang) * donut.r;
            sy = PADd.top + plotH / 2 + 6 - Math.cos(ang) * donut.r;
        }
        const pt = svgToWidget(sx, sy);
        showTipAt(idx, pt.x, pt.y);
    }

    function clearHover(): void {
        if (peekIdx !== null) {
            peekIdx = null;
            if (pinnedIdx !== null) {
                if (savedTip) {
                    tip = savedTip;
                    hoverIdx = savedHover;
                    savedTip = null;
                    savedHover = null;
                } else {
                    showTipAtIndex(pinnedIdx);
                    hoverIdx = null;
                }
            } else {
                tip = null;
                hoverIdx = null;
            }
            savedTip = null;
            savedHover = null;
            return;
        }
        hoverIdx = null;
        if (pinnedIdx === null) tip = null;
    }

    // Desktop hover (fine pointer)
    function handleMove(e: PointerEvent): void {
        // On coarse/touch, hover is handled via hold — ignore fine-hover path
        if (!isFineHover(e)) return;
        const p = svgPoint(e);
        if (!p) return;
        const idx = hitTest(p.x, p.y);
        hoverIdx = idx;
        if (idx !== null) showTipAt(idx, widgetPoint(e).x, widgetPoint(e).y);
        else if (pinnedIdx === null) tip = null;
    }

    function handleClick(e: MouseEvent): void {
        // Suppress ghost click after a long hold
        if (didHold) {
            e.preventDefault();
            e.stopPropagation();
            return;
        }
        if (e.detail === 0) return;
        const p = svgPoint(e);
        if (!p) return;
        const idx = hitTest(p.x, p.y);
        if (idx === null) {
            pinnedIdx = null;
            if (hoverIdx === null && peekIdx === null) tip = null;
            return;
        }
        if (pinnedIdx === idx) {
            pinnedIdx = null;
            tip = null;
            if (shouldVibrate()) try {
                (navigator as unknown as { vibrate?: (n: number) => void }).vibrate?.(15);
            } catch { /* ignore */
            }
            return;
        }
        pinnedIdx = idx;
        const bp = widgetPoint(e);
        showTipAt(idx, bp.x, bp.y);
        if (shouldVibrate()) try {
            (navigator as unknown as { vibrate?: (n: number) => void }).vibrate?.(15);
        } catch { /* ignore */
        }
    }

    // --- Mobile: touch-and-hold (450ms, 10px slop, haptic) + tap without hold ---
    function handleDown(e: PointerEvent): void {
        if (isFineHover(e)) return;
        // Only for touch/pen/coarse
        downPt = {x: e.clientX, y: e.clientY};
        lastMoveX = e.clientX;
        didHold = false;
        holdFired = false;
        lastPeekVibrateAt = 0;
        clearHoldTimer();
        const startX = e.clientX;
        const startY = e.clientY;
        const target = e.currentTarget as HTMLElement | null;
        holdTimer = setTimeout(() => {
            holdFired = true;
            didHold = true;
            // Hit test using the original down position (widgetPoint/svgPoint use client coords)
            const rect = svgRef?.getBoundingClientRect();
            if (!rect || rect.width === 0 || rect.height === 0) return;
            const sx = ((startX - rect.left) / rect.width) * dynW;
            const sy = ((startY - rect.top) / rect.height) * dynH;
            const idx = hitTest(sx, sy);
            if (idx !== null) {
                // Save pinned tip to restore on release
                if (pinnedIdx !== null && savedTip === null) {
                    savedTip = tip ? {...tip} : null;
                    savedHover = hoverIdx;
                }
                peekIdx = idx;
                // Use widget coords from original point, offset up so finger doesn't cover peek (flip below if near top)
                const pos = peekPosFromXY(startX, startY);
                showTipAt(idx, pos.x, pos.y);
                try {
                    target?.setPointerCapture?.(e.pointerId);
                } catch { /* ignore */
                }
                if (shouldVibrate()) try {
                    (navigator as unknown as { vibrate?: (n: number) => void }).vibrate?.(20);
                } catch { /* ignore */
                }
            }
        }, 450);
    }

    function handleMoveCoarse(e: PointerEvent): void {
        if (isFineHover(e)) {
            handleMove(e);
            return;
        }
        // Phase 1: hold countdown — finger hasn't moved yet, wait for hold or movement
        if (holdTimer !== null && downPt) {
            const dx = e.clientX - downPt.x;
            const dy = e.clientY - downPt.y;
            if (Math.hypot(dx, dy) > 10) {
                clearHoldTimer();
                downPt = null;
                if (!holdFired) {
                    // Cancel before peek shown — just restore if pinned else clear
                    if (peekIdx !== null) {
                        peekIdx = null;
                        if (pinnedIdx !== null) {
                            if (savedTip) {
                                tip = savedTip;
                                hoverIdx = savedHover;
                            } else {
                                showTipAtIndex(pinnedIdx);
                            }
                            savedTip = null;
                            savedHover = null;
                        } else {
                            tip = null;
                        }
                    } else {
                        clearHover();
                    }
                }
                // Transition to scroll mode (not peek mode)
                if (!holdFired) {
                    scrolling = true;
                    lastMoveX = e.clientX;
                }
                return;
            }
            return;
        }
        // Phase 2: scroll mode — hold was cancelled, user is dragging to scroll
        if (scrolling && !holdFired) {
            const dx = e.clientX - lastMoveX;
            if (scrollRef) scrollRef.scrollLeft -= dx;
            lastMoveX = e.clientX;
            return;
        }
        // Phase 3: peek mode — hold fired, scrub across bars
        if (holdFired) {
            const p = svgPoint(e);
            if (!p) return;
            const idx = hitTest(p.x, p.y);
            if (idx !== null) {
                const pos = peekPos(e);
                if (idx !== peekIdx) {
                    peekIdx = idx;
                    showTipAt(idx, pos.x, pos.y);
                    tryVibrateTick();
                } else {
                    showTipAt(idx, pos.x, pos.y);
                }
            } else {
                peekIdx = null;
                if (pinnedIdx === null) tip = null;
                else if (savedTip) {
                    tip = savedTip;
                }
            }
        }
    }

    function handleUp(e: PointerEvent): void {
        const wasHold = holdFired;
        clearHoldTimer();
        scrolling = false;
        if (wasHold) {
            try {
                (e.currentTarget as HTMLElement | null)?.releasePointerCapture?.(e.pointerId);
            } catch { /* ignore */
            }
            // Restore pinned tip if exists, else clear peek
            if (peekIdx !== null) {
                peekIdx = null;
                if (pinnedIdx !== null) {
                    if (savedTip) {
                        tip = savedTip;
                        hoverIdx = savedHover;
                    } else {
                        showTipAtIndex(pinnedIdx);
                        hoverIdx = null;
                    }
                    savedTip = null;
                    savedHover = null;
                } else {
                    tip = null;
                    hoverIdx = null;
                }
            } else if (pinnedIdx === null) {
                hoverIdx = null;
                tip = null;
            }
            setTimeout(() => {
                didHold = false;
                holdFired = false;
            }, 500);
            e.preventDefault();
            downPt = null;
            return;
        }
        // Quick tap — let click handler pin; just cleanup
        downPt = null;
        holdFired = false;
        peekIdx = null;
        try {
            (e.currentTarget as HTMLElement | null)?.releasePointerCapture?.(e.pointerId);
        } catch { /* ignore */
        }
        setTimeout(() => {
            didHold = false;
        }, 50);
    }

    function handleCancel(): void {
        clearHoldTimer();
        scrolling = false;
        downPt = null;
        if (holdFired || peekIdx !== null) {
            peekIdx = null;
            if (pinnedIdx !== null) {
                if (savedTip) {
                    tip = savedTip;
                    hoverIdx = savedHover;
                } else {
                    showTipAtIndex(pinnedIdx);
                    hoverIdx = null;
                }
                savedTip = null;
                savedHover = null;
            } else {
                tip = null;
                hoverIdx = null;
            }
            holdFired = false;
            didHold = false;
            return;
        }
        clearHover();
    }

    function handleContextMenu(e: MouseEvent): void {
        if (typeof window !== 'undefined' && window.matchMedia('(hover: none), (pointer: coarse)').matches) {
            e.preventDefault();
        }
    }

    function handleKeydown(e: KeyboardEvent): void {
        if (data.length === 0) return;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
            e.preventDefault();
            const next = Math.min(data.length - 1, (activeIdx === null ? -1 : activeIdx) + 1);
            hoverIdx = next;
            showTipAtIndex(next);
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
            e.preventDefault();
            const next = Math.max(0, (activeIdx === null ? data.length : activeIdx) - 1);
            hoverIdx = next;
            showTipAtIndex(next);
        } else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (activeIdx === null) return;
            pinnedIdx = pinnedIdx === activeIdx ? null : activeIdx;
            if (pinnedIdx === null) {
                if (hoverIdx === null) tip = null;
            } else showTipAtIndex(pinnedIdx);
        }
    }
</script>

{#if data.length === 0}
    <div class="chart-empty">No chart data provided</div>
{:else}
    <div class="chart-widget" bind:this={widgetRef} role="group" aria-label={title || 'chart'}
         onpointerleave={clearHover}>
        {#if title}
            <div class="chart-title">{title}</div>
        {/if}
        <ChartToolbar mode={mode} onSwitch={switchMode}/>
        <div class="chart-scroll" bind:this={scrollRef} class:scrollable={isScrollable}>
            <button type="button" class="chart-surface"
                    aria-label={title ? `${title} chart — ${data.length} items, use arrow keys or hold to inspect` : `chart — ${data.length} items`}
                    onpointerdown={handleDown} onpointermove={handleMoveCoarse} onpointerup={handleUp}
                    onpointercancel={handleCancel} oncontextmenu={handleContextMenu} onclick={handleClick}
                    onkeydown={handleKeydown}>
                <svg bind:this={svgRef} viewBox="0 0 {dynW} {dynH}" width="{dynW}" height="{dynH}"
                     preserveAspectRatio="xMinYMid meet" style="width:{dynW}px; height:{dynH}px" role="img"
                     aria-label={title ? `${title} chart` : 'chart'}>
                    {#if mode === 'bar'}
                        <BarChart bars={bars} max={max} barW={barW} activeIdx={activeIdx} angle={angle} ly={ly}
                                  plotH={plotH} dynW={dynW} PADd={PADd}/>
                    {:else if mode === 'line'}
                        <LineChart points={points} {max} activeIdx={activeIdx} angle={angle} ly={ly} plotH={plotH}
                                   dynW={dynW} PADd={PADd}/>
                    {:else if mode === 'donut'}
                        <DonutChart total={donut.total} r={donut.r} circ={donut.circ} segments={donut.segments}
                                    activeIdx={activeIdx} cx={donutCx} cy={donutCy}/>
                    {/if}
                </svg>
            </button>
        </div>
        {#if mode === 'donut'}
            <DonutLegend segments={donut.segments} hoverIdx={hoverIdx} pinnedIdx={pinnedIdx} peekIdx={peekIdx}
                         onHover={(i) => hoverIdx = i} onLeave={(i) => { if (hoverIdx === i) hoverIdx = null; }}
                         onClick={(i) => pinnedIdx = pinnedIdx === i ? null : i}/>
        {/if}
        {#if tip}
            <ChartTooltip x={tip.x} y={tip.y} label={tip.label} value={tip.value} pct={tip.pct}
                          onMeasure={handleTipMeasure}/>
        {/if}
    </div>
{/if}

<style>
    .chart-widget {
        margin: 0.5rem auto;
        border: 1px solid var(--line);
        background: var(--bg-2);
        padding: 0.75rem;
        position: relative;
        width: 100%;
        max-width: 480px;
        overflow: hidden;
        box-sizing: border-box;
        container-type: inline-size;
        align-self: center;
    }

    .chart-scroll {
        overflow-x: auto;
        overflow-y: hidden;
        max-width: 100%;
        -webkit-overflow-scrolling: touch;
        touch-action: pan-x pan-y;
        overscroll-behavior-x: contain;
        scrollbar-width: thin;
        scrollbar-color: var(--line-3) var(--bg-2);
    }

    .chart-scroll::-webkit-scrollbar {
        width: 8px;
        height: 8px;
    }

    .chart-scroll::-webkit-scrollbar-track {
        background: var(--bg-2);
        border: 1px solid var(--line-2);
    }

    .chart-scroll::-webkit-scrollbar-thumb {
        background: var(--line-3);
        border: 1px solid var(--line-2);
    }

    .chart-scroll::-webkit-scrollbar-thumb:hover {
        background: var(--crimson);
        border-color: var(--crimson-deep);
    }

    .chart-scroll::-webkit-scrollbar-thumb:active {
        background: var(--crimson-deep);
    }

    .chart-scroll::-webkit-scrollbar-corner {
        background: var(--bg-2);
        border-top: 1px solid var(--line-2);
        border-left: 1px solid var(--line-2);
    }

    .chart-title {
        font-size: 0.82rem;
        font-weight: 600;
        color: var(--ink-2);
        margin-bottom: 0.4rem;
        font-family: var(--font-display), sans-serif;
    }

    .chart-empty {
        border: 1px dashed var(--line-3);
        padding: 1.25rem;
        text-align: center;
        color: var(--ink-4);
        font-size: 0.85rem;
        margin: 0.5rem 0;
    }

    .chart-surface {
        display: block;
        width: 100%;
        padding: 0;
        border: none;
        background: transparent;
        text-align: left;
        font: inherit;
        color: inherit;
        cursor: pointer;
        outline: none;
        touch-action: pan-y;
        user-select: none;
        -webkit-touch-callout: none;
    }

    .chart-surface svg {
        display: block;
        width: auto;
        height: auto;
        max-width: none;
        overflow: visible;
    }

    .chart-surface:focus-visible {
        outline: 1px solid var(--crimson);
        outline-offset: 2px;
    }

    @media (max-width: 600px) {
        .chart-widget {
            padding: 0.6rem;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .chart-surface {
            transition: none !important;
        }
    }
</style>
