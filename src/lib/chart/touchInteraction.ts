/**
 * Pure helper functions for chart touch/pointer interaction.
 * Extracted from ChartWidget.svelte — no Svelte state dependencies.
 */

/** Compute offset so finger doesn't cover peek on phones vs tablets. */
export function getTouchPeekOffset(): number {
  if (typeof window === 'undefined') return 40;
  return Math.round(Math.min(48, Math.max(28, window.innerHeight * 0.05)));
}

/** Check prefers-reduced-motion — returns true if vibration should proceed. */
export function shouldVibrate(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  } catch {
    /* ignore */
  }
  return true;
}

/** True when pointer is mouse with fine hover capability. */
export function isFineHover(e: PointerEvent): boolean {
  if (typeof window === 'undefined') return false;
  return (
    e.pointerType === 'mouse' && window.matchMedia('(hover: hover) and (pointer: fine)').matches
  );
}

/**
 * Attempt a haptic tick if enough time has elapsed.
 * Pure state machine: takes lastVibrateAt in, returns updated timestamp out.
 */
export function tryVibrateTick(lastVibrateAt: number, minInterval: number, tickMs: number): number {
  if (!shouldVibrate()) return lastVibrateAt;
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return lastVibrateAt;
  const now =
    typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  if (now - lastVibrateAt < minInterval) return lastVibrateAt;
  try {
    (navigator as unknown as { vibrate?: (n: number) => void }).vibrate?.(tickMs);
  } catch {
    /* ignore */
  }
  return now;
}

/** Convert pointer/mouse client coords to SVG viewBox coords. */
export function svgPoint(
  e: PointerEvent | MouseEvent,
  svgRef: SVGSVGElement | null,
  dynW: number,
  dynH: number,
): { x: number; y: number } | null {
  const rect = svgRef?.getBoundingClientRect();
  if (!rect || rect.width === 0 || rect.height === 0) return null;
  return {
    x: ((e.clientX - rect.left) / rect.width) * dynW,
    y: ((e.clientY - rect.top) / rect.height) * dynH,
  };
}

/** Convert pointer/mouse client coords to widget-relative coords. */
export function widgetPoint(
  e: PointerEvent | MouseEvent,
  widgetRef: HTMLDivElement | null,
): { x: number; y: number } {
  const rect = widgetRef?.getBoundingClientRect();
  return { x: e.clientX - (rect?.left ?? 0), y: e.clientY - (rect?.top ?? 0) };
}

/** Convert SVG viewBox coords to widget-relative coords. */
export function svgToWidget(
  sx: number,
  sy: number,
  svgRef: SVGSVGElement | null,
  widgetRef: HTMLDivElement | null,
  dynW: number,
  dynH: number,
): { x: number; y: number } {
  const rect = svgRef?.getBoundingClientRect();
  const brect = widgetRef?.getBoundingClientRect();
  if (!rect || !brect) return { x: 0, y: 0 };
  return {
    x: rect.left - brect.left + (sx / dynW) * rect.width,
    y: rect.top - brect.top + (sy / dynH) * rect.height,
  };
}

/** Peek position from pointer event, offset upward so finger doesn't cover tip. */
export function peekPos(
  e: PointerEvent | MouseEvent,
  widgetRef: HTMLDivElement | null,
): { x: number; y: number } {
  const p = widgetPoint(e, widgetRef);
  // Keep tip inside bounds via clampTipPosition — stop at edge, don't flip below finger
  return { x: p.x, y: p.y - getTouchPeekOffset() };
}

/** Peek position from raw client coords, offset upward so finger doesn't cover tip. */
export function peekPosFromXY(
  clientX: number,
  clientY: number,
  widgetRef: HTMLDivElement | null,
): { x: number; y: number } {
  const brect = widgetRef?.getBoundingClientRect();
  const off = getTouchPeekOffset();
  const x = clientX - (brect?.left ?? 0);
  const y = clientY - (brect?.top ?? 0) - off;
  return { x, y };
}

/** Hit test across bar/line/donut modes — returns nearest data index or null. */
export function hitTest(
  x: number,
  y: number,
  mode: string,
  bars: { x: number; y: number }[],
  barW: number,
  points: { x: number; y: number }[],
  plotW: number,
  dynW: number,
  plotH: number,
  PADd: { top: number },
  donut: { r: number; segments: { frac: number }[] },
): number | null {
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

/** Clamp tooltip position inside widget bounds. */
export function clampTipPosition(
  x: number,
  y: number,
  widgetRef: HTMLDivElement | null,
  measuredTipW: number,
  measuredTipH: number,
): { x: number; y: number } {
  const rect = widgetRef?.getBoundingClientRect();
  const w = rect?.width ?? widgetRef?.clientWidth ?? 0;
  const h = rect?.height ?? widgetRef?.clientHeight ?? 0;
  if (w === 0 || h === 0) return { x, y };
  // Measure real tip size ( capped 180px via max-width:min(180px,...) ), fallback to estimate.
  const halfW = measuredTipW > 0 ? measuredTipW / 2 : 90;
  const estH = measuredTipH > 0 ? measuredTipH : 32;
  const pad = 14;
  const minX = halfW + pad;
  const maxX = w - halfW - pad;
  let cx: number;
  if (maxX > minX) cx = Math.max(minX, Math.min(maxX, x));
  else cx = Math.max(pad, Math.min(w - pad, x));
  // translate -130% ≈ 1.3 * tip height above anchor, plus title+toolbar chrome (~18-24px)
  const minY = estH * 1.3 + 18;
  let cy = y;
  if (cy < minY) cy = minY;
  if (cy > h - pad) cy = h - pad;
  return { x: cx, y: cy };
}
