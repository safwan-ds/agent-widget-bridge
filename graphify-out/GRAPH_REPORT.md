# Graph Report - agent-widget-bridge (2026-11-29)

## Corpus Check

- 97 files · ~56,297 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: (none) 5)

## Summary

- 730 nodes · 1501 edges · 48 communities (34 shown, 14 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 9 edges (avg confidence: 0.77)
- Token cost: 0 input · 0 output

## Graph Freshness

- Built from commit: `84285e66`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)

- validate.ts
- index.ts
- AGENTS.md
- Svelte Dev Dependencies
- API Provider Settings
- Touch Interaction Utilities
- parse.ts
- Development NPM Scripts
- Chart Toolbar Controls
- Build Tool Configuration
- Chat Session Actions
- Yes/No Widget
- Chart Widget Rendering
- .prettierrc.json
- Steps Widget Component
- Chat Message Actions
- highlightCode.test.ts
- Terminal Widget Component
- Mermaid Diagram Rendering
- GitHub Actions Deployment
- Vite Environment Types
- ESLint Svelte Config
- Donut Legend Interactions
- Package Manifest Configuration
- GitHub Pages Deployment
- Chart Geometry Utilities
- Chart Interaction Handlers
- Image Widget Component
- Bar Chart Component
- Line Chart Component
- Choice Widget UI
- Alert Widget
- Chart Tooltip
- Donut Chart
- Workflow Triggers
- App Entry Point
- TypeScript Check Config
- Prettier Dependency
- Node Type Definitions
- TypeScript Dependency
- Vite Dependency

## God Nodes (most connected - your core abstractions)

1. `WidgetAttrs` - 24 edges
2. `parseWidgets()` - 22 edges
3. `ProviderConfig` - 17 edges
4. `ApiError` - 16 edges
5. `compilerOptions` - 15 edges
6. `sendMessage()` - 13 edges
7. `getDemoApiKey()` - 13 edges
8. `getProvider()` - 13 edges
9. `sendChatStream()` - 12 edges
10. `sendChat()` - 12 edges

## Surprising Connections (you probably didn't know these)

- `Props` --references--> `ChatMessage` [EXTRACTED]
  src/components/ChatPanel.svelte → src/lib/types.ts
- `Props` --references--> `ProviderConfig` [EXTRACTED]
  src/components/ProviderSettings.svelte → src/lib/providers/types.ts
- `provider` --calls--> `getProvider()` [EXTRACTED]
  src/components/ProviderSettings.svelte → src/lib/providers/registry.ts
- `refreshModels()` --calls--> `fetchModels()` [EXTRACTED]
  src/components/ProviderSettings.svelte → src/lib/providers/models.ts
- `Props` --references--> `WidgetAttrs` [EXTRACTED]
  src/components/widgets/ActionWidget.svelte → src/lib/types.ts

## Import Cycles

- 2-file cycle: `src/components/WidgetRenderer.svelte -> src/components/widgets/PanelWidget.svelte -> src/components/WidgetRenderer.svelte`

## Hyperedges (group relationships)

- **Svelte 5 patterns to follow** — svelte5_runes, event_handlers, props, slots, refs, transitions, scoped_styles [EXTRACTED 1.00]
- **Visual and accessibility guidelines** — visual_rules, accessibility, src_lib_markdown_css [EXTRACTED 1.00]
- **Files to touch when adding a new widget type** — src_lib_types, src_lib_parse, src_lib_validate, src_lib_widgetspec, src_lib_prompt, src_lib_widgetrenderer_svelte, src_data_knowledge, src_welcomemessage [EXTRACTED 1.00]

## Communities (48 total, 14 thin omitted)

### Community 0 - "validate.ts"

Cohesion: 0.05
Nodes (50): label, LABELS, Props, { widgetType = '' }, buildKnowledgeBase(), _catalogByKey, CatalogEntry, SAMPLE_IMAGES (+42 more)

### Community 1 - "index.ts"

Cohesion: 0.12
Nodes (39): ensureProbeOk(), streamResponse(), { config, onToggleContext, onNewSession, onOpenSettings }, Props, providerLabel(), testConnection(), errorDetail(), getErrorDetail() (+31 more)

### Community 2 - "AGENTS.md"

Cohesion: 0.11
Nodes (19): Accessibility guidelines, .env.example, .env, Svelte 5 event handlers, Git Hygiene guidelines, npm install, npm run dev, npm run preview (+11 more)

### Community 3 - "Svelte Dev Dependencies"

Cohesion: 0.14
Nodes (13): devDependencies, eslint@^9.0.0, prettier-plugin-svelte@^3.0.0, svelte@^5.0.0, svelte-check@^4.7.6, @sveltejs/vite-plugin-svelte@^5.1.1, @types/jsdom@^30.0.0, eslint (+5 more)

### Community 4 - "API Provider Settings"

Cohesion: 0.06
Nodes (57): handleSaveConfig(), apiKey, autoFetch(), demoAvailable, demoProviderId, demoProviders, fetchedModels, handleDemoProviderChange() (+49 more)

### Community 5 - "Touch Interaction Utilities"

Cohesion: 0.28
Nodes (16): handleClick(), handleDown(), handleMove(), handleMoveCoarse(), handleTipMeasure(), showTipAt(), clampTipPosition(), getTouchPeekOffset() (+8 more)

### Community 6 - "parse.ts"

Cohesion: 0.07
Nodes (48): checkExhaustive(), { content = '', streaming = false, onAction = () => {}, depth = 0 }, parsed, Props, showThinking, widgets, { attrs = {}, content = '', onAction = () => {}, depth = 0 }, canNest (+40 more)

### Community 7 - "Development NPM Scripts"

Cohesion: 0.18
Nodes (11): scripts, build, check, dev, format, format:check, lint, lint:fix (+3 more)

### Community 8 - "Chart Toolbar Controls"

Cohesion: 0.17
Nodes (13): { mode, onSwitch }, Props, calcAngleCapped(), CHART_TYPES, H, MIN_BW, MIN_BW_MIN, MODE_LABELS (+5 more)

### Community 9 - "Build Tool Configuration"

Cohesion: 0.13
Nodes (15): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, isolatedModules, module, moduleResolution, noEmit, noUnusedLocals (+7 more)

### Community 10 - "Chat Session Actions"

Cohesion: 0.06
Nodes (48): atMessageLimit, buildHistory(), config, contextOpen, continueAnyway(), formatError(), handleAction(), handleKeydown() (+40 more)

### Community 11 - "Yes/No Widget"

Cohesion: 0.40
Nodes (4): { content = '', onAction = () => {} }, Props, question, renderMarkdown()

### Community 12 - "Chart Widget Rendering"

Cohesion: 0.05
Nodes (42): activeIdx, angle, { attrs = {}, content = '' }, authoredType, availW, bars, barW, data (+34 more)

### Community 13 - ".prettierrc.json"

Cohesion: 0.22
Nodes (8): overrides, plugins, printWidth, semi, singleQuote, tabWidth, trailingComma, useTabs

### Community 14 - "Steps Widget Component"

Cohesion: 0.22
Nodes (9): Props, Props, { attrs = {}, content = '' }, Props, steps, title, Props, ScannedTag (+1 more)

### Community 15 - "Chat Message Actions"

Cohesion: 0.07
Nodes (27): chatContainer, copied, copyMessage(), copyTimers, { messages = [], streamingId = null, onAction = () => {} }, Props, rawOpen, actions (+19 more)

### Community 16 - "highlightCode.test.ts"

Cohesion: 0.24
Nodes (4): highlight.js@^11.12.0, highlight.js, highlightCode(), code()

### Community 17 - "Terminal Widget Component"

Cohesion: 0.27
Nodes (6): { attrs = {}, content = '' }, lines, title, user, parseTerminal(), TerminalLine

### Community 18 - "Mermaid Diagram Rendering"

Cohesion: 0.06
Nodes (29): dependencies, dompurify@^3.4.14, @lucide/svelte@^1.33.0, marked@^18.0.10, mermaid@^12.4.0, dompurify, @lucide/svelte, marked (+21 more)

### Community 19 - "GitHub Actions Deployment"

Cohesion: 0.10
Nodes (22): runs-on, steps, environment, needs, runs-on, steps, VITE_GROQ_API_KEY, VITE_OPENROUTER_API_KEY (+14 more)

### Community 21 - "ESLint Svelte Config"

Cohesion: 0.15
Nodes (10): eslint-config-prettier@^10.0.0, @eslint/js@^9.0.0, eslint-plugin-svelte@^3.0.0, globals@^16.0.0, typescript-eslint@^8.0.0, eslint-config-prettier, @eslint/js, eslint-plugin-svelte (+2 more)

### Community 29 - "Donut Legend Interactions"

Cohesion: 0.22
Nodes (15): clearHoldTimer(), didHold, handleCancel(), handleClickWrapper(), handleDown(), handleEnter(), handleLeave(), handleMove() (+7 more)

### Community 30 - "Package Manifest Configuration"

Cohesion: 0.17
Nodes (11): allowScripts, esbuild@0.25.12, jsdom@^30.0.1, engines, node, name, packageManager, private (+3 more)

### Community 31 - "GitHub Pages Deployment"

Cohesion: 0.18
Nodes (10): dist/, concurrency, cancel-in-progress, group, name, permissions, contents, id-token (+2 more)

### Community 32 - "Chart Geometry Utilities"

Cohesion: 0.36
Nodes (5): PAD, computeBars(), computeDonut(), computePoints(), ChartPoint

### Community 33 - "Chart Interaction Handlers"

Cohesion: 0.32
Nodes (8): clearHoldTimer(), clearHover(), handleCancel(), handleKeydown(), handleUp(), showTipAtIndex(), switchMode(), svgToWidget()

### Community 34 - "Image Widget Component"

Cohesion: 0.25
Nodes (6): { attrs = {} }, expanded, maxWidth, Props, sizes, src

### Community 35 - "Bar Chart Component"

Cohesion: 0.33
Nodes (4): Bar, { bars, max, barW, activeIdx, angle, ly, plotH, dynW, PADd }, Pad, Props

### Community 36 - "Line Chart Component"

Cohesion: 0.33
Nodes (4): Pad, { points, max, activeIdx, angle, ly, plotH, dynW, PADd }, Props, Pt

### Community 37 - "Choice Widget UI"

Cohesion: 0.33
Nodes (5): { content = '', onAction = () => {} }, Option, parsed, Props, CHOICE_LINE_RE

### Community 38 - "Alert Widget"

Cohesion: 0.40
Nodes (4): { attrs = {}, content = '' }, Props, variant, variants

### Community 39 - "Chart Tooltip"

Cohesion: 0.40
Nodes (3): Props, tipEl, { x, y, label, value, pct, onMeasure }

### Community 40 - "Donut Chart"

Cohesion: 0.40
Nodes (3): formattedTotal, Props, { total, r, circ, segments, activeIdx, cx, cy }

### Community 41 - "Workflow Triggers"

Cohesion: 0.50
Nodes (4): on, push, workflow_dispatch, branches

## Knowledge Gaps

- **14 isolated node(s):** `npm install`, `npm run preview`, `npm run test`, `npm run test:live`, `Accessibility guidelines` (+9 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 316 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **14 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions

_Questions this graph is uniquely positioned to answer:_

- **Why does `jobs` connect `GitHub Actions Deployment` to `GitHub Pages Deployment`?**
  _High betweenness centrality (0.055) - this node is a cross-community bridge._
- **What connects `npm install`, `npm run preview`, `npm run test` to the rest of the system?**
  _14 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `validate.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05477477477477478 - nodes in this community are weakly interconnected._
- **Why does `WidgetAttrs` connect `Steps Widget Component` to `validate.ts`, `Image Widget Component`, `Alert Widget`, `parse.ts`, `Chart Widget Rendering`, `Chat Message Actions`, `Terminal Widget Component`, `Mermaid Diagram Rendering`?**
  _High betweenness centrality (0.051) - this node is a cross-community bridge._
- **Should `index.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.1244343891402715 - nodes in this community are weakly interconnected._
- **Why does `compilerOptions` connect `Build Tool Configuration` to `TypeScript Check Config`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Should `AGENTS.md` be split into smaller, more focused modules?**
  _Cohesion score 0.10952380952380952 - nodes in this community are weakly interconnected._
