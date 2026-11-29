/**
 * Central color tokens — single TS source of truth mirroring `:root` in
 * `src/lib/markdown.css` plus TS-only derived shades.
 *
 * CSS in Svelte `<style>` blocks must keep using `var(--*)` (TS cannot be
 * imported from CSS). Use these constants for JS/TS-side hex needs only:
 * mermaid inline SVG attrs and SVG stroke attributes, which cannot reliably
 * resolve `var(--*)` in all contexts (SSR/tests, older SVG engines).
 */

/** Named theme colors mirroring `:root` custom properties in `src/lib/markdown.css`. */
export const THEME = {
  bg: '#1e233f',
  bg2: '#151a2e',
  panel: '#151a2e',
  panel2: '#202644',
  panel3: '#2e3147',
  well: '#131729',
  line: '#31466e',
  line2: '#27264d',
  line3: '#4b527a',
  brand: '#895dcd',
  brandDeep: '#723ec3',
  peach: '#ffcf95',
  ink: '#fff0d9',
  ink2: '#fff0d9d1',
  ink3: '#fff0d99e',
  ink4: '#fff0d961',
  ok: '#1a7a4a',
  warn: '#ffd49f',
  danger: '#c0392b',
  brandFg: '#fff0d9',
  overlayBg: '#04060999',
  alertInfoBg: '#895dcd1f',
  alertInfoBorder: '#895dcd',
  alertSuccessBg: '#1a7a4a26',
  alertSuccessBorder: '#1a7a4a',
  alertWarnBg: '#ffcf951f',
  alertWarnBorder: '#ffcf95',
  alertDangerBg: '#c0392b26',
  alertDangerBorder: '#c0392b',
  /** Derived accent shade — TS-only, no direct CSS token. */
  brandShade: '#723ec3',
  /** Derived panel-3 / line-3 mix — TS-only, no direct CSS token. */
  panelLineMix: '#4b527a',
} as const;
/** Color palette for donut chart segments. */
export const DONUT_COLORS: string[] = [
  THEME.brand,
  THEME.brandShade,
  THEME.peach,
  THEME.panelLineMix,
  THEME.warn,
  THEME.ok,
];

/**
 * Read a CSS custom property at runtime, falling back to the central token
 * when `document` is unavailable (SSR/tests) or the property is unset.
 * Keeps mermaid/SVG colors in sync with live tokens without manual hex sync.
 */
export function cssVar(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}
