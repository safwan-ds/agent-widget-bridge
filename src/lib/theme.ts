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
  bg: '#170f13',
  bg2: '#120b0f',
  panel: '#24151a',
  panel2: '#2f1c22',
  panel3: '#3a232b',
  well: '#140d11',
  line: '#462730',
  line2: '#2e1b22',
  line3: '#5d3340',
  crimson: '#ef2d56',
  crimsonDeep: '#d11f43',
  coral: '#ff7a93',
  ink: '#fbeef1',
  ink2: '#ecd7dc',
  ink3: '#c79ba4',
  ink4: '#8a5c68',
  ok: '#3dd68c',
  warn: '#ff8a4d',
  danger: '#ff4757',
  crimsonFg: '#160b0f',
  overlayBg: '#0b06089e',
  alertInfoBg: '#2a1219',
  alertInfoBorder: '#7a4a2a',
  alertSuccessBg: '#123020',
  alertSuccessBorder: '#236b45',
  alertWarnBg: '#331c10',
  alertWarnBorder: '#7a4a2a',
  alertDangerBg: '#2e1016',
  alertDangerBorder: '#a62a38',
  /** Derived crimson shade — TS-only, no direct CSS token. */
  crimsonShade: '#a3304a',
  /** Derived panel-3 / line-3 mix — TS-only, no direct CSS token. */
  panelLineMix: '#5f2b3a',
} as const;
/** Color palette for donut chart segments. */
export const DONUT_COLORS: string[] = [
  THEME.crimson,
  THEME.crimsonShade,
  THEME.coral,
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
