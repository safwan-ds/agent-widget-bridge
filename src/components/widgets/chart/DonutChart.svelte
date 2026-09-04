<script lang="ts">
  interface Props {
    total: number;
    r: number;
    circ: number;
    segments: Array<{ color: string; dash: number; offset: number }>;
    activeIdx: number | null;
    cx: number;
    cy: number;
  }

  let { total, r, circ, segments, activeIdx, cx, cy }: Props = $props();

  function formatTotal(n: number): string {
    if (Number.isInteger(n)) return String(n);
    // Eliminate binary floating artifacts (e.g. 2.8400000000000003 → 2.84)
    // Fixed to 2 decimals per spec.
    const fixed = n.toFixed(2);
    return parseFloat(fixed).toString();
  }

  let formattedTotal: string = $derived(formatTotal(total));
</script>

{#each segments as seg, i (i)}
  <circle
    {cx}
    {cy}
    {r}
    fill="none"
    stroke={seg.color}
    stroke-width={i === activeIdx ? 34 : 26}
    opacity={activeIdx !== null && i !== activeIdx ? 0.3 : 1}
    stroke-dasharray="{seg.dash} {circ - seg.dash}"
    stroke-dashoffset={seg.offset}
    transform="rotate(-90 {cx} {cy})"
    style="transition: stroke-width 0.12s ease, opacity 0.12s ease"
  />
{/each}
<text class="donut-total" font-size="22" font-weight="700" text-anchor="middle" x={cx} y={cy - 4}
  >{formattedTotal}</text
>
<text class="axis-label" font-size="11" text-anchor="middle" x={cx} y={cy + 16}>total</text>

<style>
  .axis-label {
    fill: var(--ink-4);
  }

  .donut-total {
    fill: var(--ink);
  }
</style>
