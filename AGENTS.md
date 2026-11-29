# AGENTS.md

Frontend-only Svelte 5 + Vite + TypeScript. No backend — chat and API calls run in the browser directly to providers.

## Commands

- `npm install` — requires Node `>=22.6` (`engines` in `package.json`)
- `npm run dev` — Vite dev server (auto port, default 5173; `host: true`)
- `npm run check` — `svelte-check --tsconfig ./tsconfig.json` — static typecheck only (no eslint/prettier)
- `npm run test` — `node --experimental-strip-types --test "src/**/*.test.ts"` — offline/mocked (recursive: covers `lib/`, `lib/chart/`, `lib/providers/`, `data/`)
- `npm run test:live` — `LIVE=1 node --test "src/**/*.test.ts"` — hits real providers, fails offline
- Single test: `node --experimental-strip-types --test src/lib/<name>.test.ts`
- Tests live next to their modules (`*.test.ts` colocated, e.g. `src/lib/providers/probe` → `src/lib/providers/providers.test.ts`)
- `npm run build` — `vite build` to `dist/`; `npm run preview` serves it
- Verify before finishing: `npm run check && npm run test && npm run build`

## Architecture

- Entrypoints: `src/main.ts` → `src/App.svelte`; components in `src/components/`, widgets in `src/components/widgets/`.
- Providers: `src/lib/providers/*` is source of truth; `src/lib/providers.ts` is a barrel re-export. Registry
  `PROVIDERS` in `src/lib/providers/registry.ts` (openai/groq/openrouter/anthropic). Config persisted to `localStorage` key
  `agent-widget-bridge-provider-config` as `{providerId, apiKeys: Record<id,string>, model}`. Use
  `getProviderApiKey(config, id)` — single settings field shows/saves active provider's key.
- Runtime CORS probe `src/lib/providers/probe.ts`: keyless GET on `<baseUrl>/modelsPath` without `Content-Type`; gates
  on fetch resolve/reject, never on `Access-Control-Allow-Origin` (not safelisted). Re-checks each session.
- Render Protocol (RP): model emits `<widget type="…">` XML. Pipeline `parse.ts` → `validate.ts` (`sanitizeWidgets` →
  `Widget[]`) → `WidgetRenderer.svelte`. Self-correction loop `correction.ts` → `feedback.ts`: on invalid widgets
  re-requests once (`maxRetries: 1`) with transient
  `[System Error]: widget 'x' is invalid… Expected: <sig>. Please retry.` appended to retry's system prompt only (never
  visible history); fallback is literal-text downgrade. Streaming uses `parseWidgetsStreaming` + `PendingWidget`
  placeholder to avoid leaking raw RP syntax.
- State: Svelte 5 runes `$state`/`$derived`/`$props`/`$effect` only (no stores). Message list + `streamingId` in
  `App.svelte`; per-message raw toggle in `ChatPanel.svelte`.
- `vite.config.ts:8` `base: '/agent-widget-bridge/'` — single source of truth for GitHub Pages; update if repo renamed.
  `tsconfig.json` `allowImportingTsExtensions: true` — imports like `from './providers.ts'` are intentional.

## Widget System

- Types: `src/lib/types.ts` `WidgetType` union. `WIDGET_TYPES`/`VALIDATORS` derived from `WIDGET_SPECS` in
  `src/lib/widgetspec.ts`.
- `prompt.ts` `buildSystemPrompt()` teaches model `<widget>` syntax + `buildWidgetsPromptSection()` signature catalog;
  `src/data/knowledge.ts` `WIDGET_CATALOG`.
- `src/WelcomeMessage.ts` is plain TS module demoing every widget type — keep in sync when adding widgets.
- Supported: alert, panel, chart (`chartType` bar/line/donut, CSV/JSON data via `chart/parseData.ts`), steps, action
  (`Label|copy|url|prompt:value`), yesno, choice (`Label|value`), code, image (`size sm|md|lg`), divider, terminal,
  mermaid.

**Adding a new widget type** — touch all of:
`types.ts` union → `parse.ts` `makeWidget` → `validate.ts` (`WIDGET_TYPES`+`VALIDATORS`) → `widgetspec.ts`
`WIDGET_SPECS` → `prompt.ts` → `WidgetRenderer.svelte` (import+branch) → `PendingWidget.svelte` `LABELS` →
`src/data/knowledge.ts` `WIDGET_CATALOG` → `src/WelcomeMessage.ts` → tests (`validate.test.ts`, `widgetspec.test.ts`,
`parse.test.ts`)

## Conventions

- Svelte 5 runes only. Theme via CSS vars on `:root` in `src/lib/markdown.css` (`--brand`, `--bg`, `--ink`, `--line`,
  etc.); never hardcode hex per component. Global markdown styles `.markdown-body` in same file.
- Flat design: squared corners, 2px hairline borders, Rajdhani / Sentient / JetBrains Mono (portfolio palette).
- `ImageWidget.svelte` prefixes root-absolute `url` with `import.meta.env.BASE_URL` for deploy base.
- Mermaid: lazy `import('mermaid')` (code-split), module-level render queue (shared state), `htmlLabels: false` +
  DOMPurify svg `foreignObject`/`style` allow, theme derived at runtime via `getComputedStyle` with hex fallback
  (mermaid needs inline attrs, not CSS vars).

### Svelte 5 patterns

- **Runes only** — `$state`, `$derived`, `$derived.by`, `$props`, `$effect`. Never use `let`/`$:` reactive
  statements or Svelte stores (`writable`/`readable`/`derived` from `svelte/store`).
- **Event handlers** — use `onclick={}` syntax (Svelte 5), never `on:click={}` (Svelte 4). Same for all
  events: `onchange`, `oninput`, `onkeydown`, `onpointerdown`, etc.
- **Props** — `let { foo, bar }: Props = $props()` in `<script lang="ts">`. Never `export let`.
- **Slots** — use `{@render children?.()}` with the `children` snippet prop (Svelte 5). Never `<slot>`.
- **Refs** — `let el: HTMLElement = $state()` + `bind:this={el}`. Never `use:` actions for DOM measurement.
- **Transitions** — use CSS `transition:` property for state changes (hover, focus, active). Use Svelte
  `transition:`, `in:`, `out:` directives only for enter/exit animations on `{#if}`/`{#each}` block changes.
- **Scoped styles** — prefer `<style>` blocks in components. Global styles go in `src/lib/markdown.css` only.
  Never add global styles to individual component files.

### Visual rules

- **No shadows** — never use `box-shadow`, `text-shadow`, or `drop-shadow` (colored or neutral). Depth comes
  from flat 1px hairline borders, solid color blocks, and spacing only.
- **No glow** — never use colored box-shadow glows, text-shadow glow, or `shadow-[0_0_*]` patterns. Flat, crisp
  borders and solid accents only.
- **No instant flips** — every hover/focus/active/expand state change must have a CSS transition. Scope
  transitions to the animated props (`border-color`, `color`, `background`, `opacity`). Duration 100–300ms.
- **Reduced motion** — respect `prefers-reduced-motion: reduce`. Disable transitions and animations in that
  media query. Already enforced in WidgetRenderer, PendingWidget, TerminalWidget, ChartWidget, and markdown.css.
- **No duplication** — if a 3+ line block or 3+ token class set appears in a second place, extract it. In Svelte:
  (1) extend an existing component with props, (2) create a new shared component in `src/components/widgets/`, or
  (3) extract non-visual logic to `src/lib/`. Before adding, search the codebase — if it exists, reuse it.

## Accessibility

- Interactive elements (`<button>`, `<input>`, `<select>`, `<textarea>`) must have an accessible name: visible text
  content, `aria-label`, or an associated `<label>`. Prefer `aria-label` for icon-only or terse-text buttons where
  the visible label alone is ambiguous (e.g. `aria-label="Toggle panel: {title}"` on a `▾` toggle).
- Use semantic HTML: `<ol>` for numbered lists (steps), `<nav>` for navigation, `<header>` for banners, `<main>` for
  the primary content region, `<aside>` for side panels.
- `role="alert"` for error/status messages that should be announced immediately (alert widget, session limit notice).
- `role="log"` for the chat message container (append-only live region).
- `aria-expanded` on collapsible triggers (panel headers).
- `aria-live="polite"` on status regions that update without focus (pending widget, thinking indicator, mermaid
  zoom level).
- `:focus-visible` outlines on all interactive elements (brand 1px outline, 2px offset) — keyboard users must
  always see where focus is.
- Minimum touch target 44×44px on mobile for all interactive elements (already enforced via `min-height: 44px` in
  responsive breakpoints).

## Git Hygiene

- Do not enable format-on-save in the IDE — run `npm run format` manually or let CI enforce it.
- Do not auto-stash before pull or rebase — resolve conflicts explicitly.
- Do not force push (`--force`, `--force-with-lease`) unless the user explicitly requests it.
- Do not rebase branches that have been pushed/publicly shared without user confirmation.
- Do not install commit hooks that auto-format or auto-modify files — the CI pipeline runs
  `check → lint → format:check → test → build` and catches issues there.
- Branch protection: `main` is the deploy branch. Direct pushes to `main` are the norm (user manages git);
  no PR requirement unless the user sets one up.

## Gotchas

- `.env*` baked demo keys (`VITE_GROQ_API_KEY` etc.) are build-time only for GH Pages demo; user keys in `localStorage`.
  `.env` is gitignored — see `.env.example`.
- Large chunk warnings for mermaid/cytoscape in `npm run build` are expected (lazy chunk).
- `dist/` and `node_modules/.vite` are generated — never hand-edit.
- Deploy: `.github/workflows/deploy.yml` on `push: main` (or `workflow_dispatch`) — `npm ci` → `npm run build` (with
  `VITE_*` secrets) → `upload-pages-artifact` `dist/` → `deploy-pages`. Requires Pages `Source = GitHub Actions`.
- `svelte.config.ts` uses `vitePreprocess()` only (plain Svelte+Vite, no SvelteKit).
- Do not commit/stash/rewrite history unless asked; user manages git.
