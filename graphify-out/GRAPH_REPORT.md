# Graph Report - agent-widget-bridge (2026-09-04)

## Corpus Check

- cluster-only mode — file stats not available

## Summary

- 478 nodes · 945 edges · 31 communities (14 shown, 7 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 12 edges (avg confidence: 0.77)
- Token cost: 1,240 input · 2,968 output

## Graph Freshness

- Built from commit: `1e459311`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)

- Knowledge Widget System
- Chat API Handler
- Development Guidelines
- Code Linting Tools
- Provider Model Config
- Chart UI Components
- Widget Parser Logic
- Package Dependencies
- Chart Constants Setup
- Build Tool Configuration
- Session History Manager
- Core App Types
- Chat Widget Renderer
- Action Widget Handler
- Image Widget Parser
- Code Highlighting Widget
- Terminal Display Widget
- App Main Entry
- Steps Parsing Logic
- Widget Highlighter
- Vite Environment Types

## God Nodes (most connected - your core abstractions)

1. `parseWidgets()` - 20 edges
2. `compilerOptions` - 15 edges
3. `ApiError` - 14 edges
4. `buildChatHeaders()` - 11 edges
5. `handleMoveCoarse()` - 11 edges
6. `findPendingWidget()` - 11 edges
7. `scripts` - 11 edges
8. `WidgetType` - 10 edges
9. `ProviderConfig` - 10 edges
10. `sendChat()` - 10 edges

## Surprising Connections (you probably didn't know these)

- `plugins` --extends--> `prettier-plugin-svelte` [EXTRACTED]
  .prettierrc.json → package.json
- `CorrectionResult` --references--> `InvalidWidget` [EXTRACTED]
  src/lib/correction.ts → src/lib/validate.ts
- `PendingWidget` --references--> `WidgetType` [EXTRACTED]
  src/lib/parse.ts → src/lib/types.ts
- `SyntaxDef` --references--> `WidgetType` [EXTRACTED]
  src/lib/prompt.ts → src/lib/types.ts
- `InvalidWidget` --references--> `Widget` [EXTRACTED]
  src/lib/validate.ts → src/lib/types.ts

## Import Cycles

- None detected.

## Hyperedges (group relationships)

- **Svelte 5 patterns to follow** — svelte5_runes, event_handlers, props, slots, refs, transitions, scoped_styles [EXTRACTED 1.00]
- **Visual and accessibility guidelines** — visual_rules, accessibility, src_lib_markdown_css [EXTRACTED 1.00]
- **Files to touch when adding a new widget type** — src_lib_types_ts, src_lib_parse_ts, src_lib_validate_ts, src_lib_widgetspec_ts, src_lib_prompt_ts, src_lib_widgetrenderer_svelte, src_data_knowledge_ts, src_welcomemessage_ts [EXTRACTED 1.00]

## Communities (31 total, 7 thin omitted)

### Community 0 - "Knowledge Widget System"

Cohesion: 0.07
Nodes (39): buildKnowledgeBase(), _catalogByKey, CatalogEntry, SAMPLE_IMAGES, WIDGET_CATALOG, CorrectionOptions, CorrectionResult, MAX_FEEDBACK_CHARS (+31 more)

### Community 1 - "Chat API Handler"

Cohesion: 0.16
Nodes (30): errorDetail(), getErrorDetail(), postChat(), sendChat(), SendChatOptions, sendChatStream(), StreamCallbacks, stripToolCallTokens() (+22 more)

### Community 2 - "Development Guidelines"

Cohesion: 0.07
Nodes (39): Accessibility guidelines, .github/workflows/deploy.yml, dist/, .env.example, .env, Svelte 5 event handlers, Git Hygiene guidelines, npm install (+31 more)

### Community 3 - "Code Linting Tools"

Cohesion: 0.05
Nodes (41): eslint-config-prettier, @eslint/js, eslint-plugin-svelte, globals, jsdom, devDependencies, eslint, eslint-config-prettier (+33 more)

### Community 4 - "Provider Model Config"

Cohesion: 0.11
Nodes (31): demo, onFilterKeydown(), pickModel(), save(), testConnection(), DEMO_MODEL, DEMO_MODEL_GROQ, DEMO_MODEL_OPENROUTER (+23 more)

### Community 5 - "Chart UI Components"

Cohesion: 0.11
Nodes (32): bars, clearHoldTimer(), clearHover(), didHold, donut, handleCancel(), handleClick(), handleDown() (+24 more)

### Community 6 - "Widget Parser Logic"

Cohesion: 0.13
Nodes (32): fenceAt(), FenceRange, fenceWidget(), findClose(), findFences(), findInlineCodeSpans(), findPendingWidget(), inlineAt() (+24 more)

### Community 7 - "Package Dependencies"

Cohesion: 0.07
Nodes (29): highlight.js, @lucide/svelte, marked, dependencies, dompurify, highlight.js, @lucide/svelte, marked (+21 more)

### Community 8 - "Chart Constants Setup"

Cohesion: 0.09
Nodes (21): on, truncatedData, CHART_TYPES, DONUT_COLORS, H, MIN_BW, MIN_BW_MIN, MODE_LABELS (+13 more)

### Community 9 - "Build Tool Configuration"

Cohesion: 0.09
Nodes (21): node, src, svelte.config.ts, vite/client, vite.config.ts, compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly (+13 more)

### Community 10 - "Session History Manager"

Cohesion: 0.25
Nodes (13): estimateTokens(), MAX_HISTORY_TOKENS, prepareHistory(), DEFAULT_MAX_MESSAGES, DEFAULT_MAX_TOKENS, getSessionLimits(), sessionAtMessageLimit(), sessionOverTokenBudget() (+5 more)

### Community 11 - "Core App Types"

Cohesion: 0.15
Nodes (6): ActionLine, AlertVariant, ChatRole, ImageSize, PanelVariant, WELCOME

### Community 14 - "Image Widget Parser"

Cohesion: 0.27
Nodes (6): string, parseData(), attrs(), tryParseChartData(), ScannedTag, WidgetAttrs

### Community 15 - "Code Highlighting Widget"

Cohesion: 0.29
Nodes (5): highlightCode(), NOTE: Keeping generic <span check — TypeScript uses same hljs-keyword as JS, NOTE: Auto-detection result is implementation-dependent; generic span check is…, NOTE: Unknown language falls back to auto-detection; generic span check is the…, code()

## Knowledge Gaps

- **128 isolated node(s):** `CatalogEntry`, `RequestFn`, `ValidationResult`, `ValidatorFn`, `AttrSpec` (+123 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 171 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions

_Questions this graph is uniquely positioned to answer:_

- **Why does `devDependencies` connect `Code Linting Tools` to `Package Dependencies`?**
  _High betweenness centrality (0.017) - this node is a cross-community bridge._
- **Why does `ProviderConfig` connect `Chat API Handler` to `Session History Manager`, `Provider Model Config`?**
  _High betweenness centrality (0.013) - this node is a cross-community bridge._
- **Why does `ChatMessageIn` connect `Chat API Handler` to `Session History Manager`?**
  _High betweenness centrality (0.012) - this node is a cross-community bridge._
- **What connects `CatalogEntry`, `RequestFn`, `ValidationResult` to the rest of the system?**
  _128 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Knowledge Widget System` be split into smaller, more focused modules?**
  _Cohesion score 0.07329462989840348 - nodes in this community are weakly interconnected._
- **Should `Development Guidelines` be split into smaller, more focused modules?**
  _Cohesion score 0.06852497096399536 - nodes in this community are weakly interconnected._
- **Should `Code Linting Tools` be split into smaller, more focused modules?**
  _Cohesion score 0.047619047619047616 - nodes in this community are weakly interconnected._
