<script lang="ts" module>
    // Shared across all widget instances — mermaid's internal state breaks under
    // concurrent render() calls, so the queue must be module-level.
    let renderChain: Promise<void> = Promise.resolve();
</script>

<script lang="ts">
    import {Workflow} from '@lucide/svelte';
    import DOMPurify from 'dompurify';
    import {copyWithFallback} from '../../lib/clipboard.ts';
    import type {WidgetAttrs} from '../../lib/types.ts';

    interface Props {
        attrs?: WidgetAttrs;
        content?: string;
    }

    let {attrs = {}, content = ''}: Props = $props();

    const title: string = $derived(attrs.title || 'diagram');
    let svg = $state('');
    let error = $state('');
    let rendering = $state(true);
    const rawSource: string = $derived((content ?? '').trim());

    // Viewport scaling — Fit width is default (per spec). Actual size shows
    // intrinsic width with horizontal scroll; zoom scales the diagram via CSS
    // transform. Native `resize: both` on the viewport gives the drag corner.
    let zoom = $state(1);
    let fitMode: 'fit' | 'actual' = $state('fit');
    let viewportEl: HTMLDivElement | undefined = $state();
    let widgetEl: HTMLDivElement | undefined = $state();
    let isFullscreen = $state(false);
    let showCode = $state(false);
    let copied = $state(false);
    let copyTimer: ReturnType<typeof setTimeout> | null = null;
    const ZOOM_MIN = 0.5;
    const ZOOM_MAX = 2.5;
    const ZOOM_STEP = 0.25;

    function zoomIn() {
        zoom = Math.min(ZOOM_MAX, Number((zoom + ZOOM_STEP).toFixed(2)));
    }

    function zoomOut() {
        zoom = Math.max(ZOOM_MIN, Number((zoom - ZOOM_STEP).toFixed(2)));
    }

    function resetZoom() {
        zoom = 1;
        fitMode = 'fit';
    }

    function toggleFit() {
        fitMode = fitMode === 'fit' ? 'actual' : 'fit';
    }

    function toggleCode() {
        showCode = !showCode;
    }

    async function copyRaw() {
        const ok = await copyWithFallback(rawSource);
        if (!ok) return;
        copied = true;
        if (copyTimer) clearTimeout(copyTimer);
        copyTimer = setTimeout(() => {
            copied = false;
            copyTimer = null;
        }, 2000);
    }

    function toggleFullscreen() {
        const target = widgetEl ?? viewportEl;
        if (!target) return;
        // Fullscreen API is guarded for SSR/tests where document may be undefined
        try {
            if (typeof document === 'undefined') return;
            if (document.fullscreenElement) {
                void document.exitFullscreen();
            } else {
                void target.requestFullscreen();
            }
        } catch {
            // ignore — fullscreen is progressive enhancement
        }
    }

    function handleFsChange() {
        if (typeof document === 'undefined') return;
        // widgetEl goes fullscreen, but viewportEl may also be the fs element if widgetEl missing
        isFullscreen = document.fullscreenElement === widgetEl || document.fullscreenElement === viewportEl;
    }

    $effect(() => {
        if (typeof document === 'undefined') return;
        document.addEventListener('fullscreenchange', handleFsChange);
        return () => document.removeEventListener('fullscreenchange', handleFsChange);
    });
    $effect(() => {
        return () => {
            if (copyTimer) clearTimeout(copyTimer);
        };
    });

    // Mermaid is heavy; load it lazily on first use so the main bundle stays
    // small (Vite code-splits the dynamic import).
    let mermaidMod: Promise<typeof import('mermaid')> | null = null;

    // (render queue is module-level — see <script module> above)

    // Mermaid writes inline SVG attributes and cannot read CSS custom
    // properties — hex values mirror src/lib/markdown.css tokens. getMermaidTheme()
    // reads computed --crimson etc. at runtime (guarded for SSR/tests where
    // document is undefined) so restyling tokens stays in sync without manual hex sync.
    function cssVar(name: string, fallback: string): string {
        if (typeof document === 'undefined') return fallback;
        const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
        return v || fallback;
    }

    function getMermaidTheme() {
        return {
            background: 'transparent',
            primaryColor: cssVar('--panel', '#24151a'),
            primaryTextColor: cssVar('--ink', '#fbeef1'),
            primaryBorderColor: cssVar('--line', '#462730'),
            lineColor: cssVar('--line', '#462730'),
            secondaryColor: cssVar('--panel-2', '#2f1c22'),
            tertiaryColor: cssVar('--panel-3', '#3a232b'),
            clusterBkg: cssVar('--bg', '#170f13'),
            clusterBorder: cssVar('--line', '#462730'),
            edgeLabelBackground: cssVar('--panel', '#24151a'),
            titleColor: cssVar('--ink', '#fbeef1'),
            actorBkg: cssVar('--panel', '#24151a'),
            actorBorder: cssVar('--line', '#462730'),
            actorTextColor: cssVar('--ink', '#fbeef1'),
            noteBkgColor: cssVar('--panel-2', '#2f1c22'),
            noteTextColor: cssVar('--ink-2', '#ecd7dc'),
            noteBorderColor: cssVar('--line-3', '#5d3340'),
            activationBkgColor: cssVar('--line', '#462730'),
            activationBorderColor: cssVar('--line-3', '#5d3340'),
            labelBoxBkgColor: cssVar('--panel', '#24151a'),
            labelTextColor: cssVar('--ink', '#fbeef1'),
            labelBoxBorderColor: cssVar('--line', '#462730'),
            classText: cssVar('--ink-2', '#ecd7dc'),
            pie1: cssVar('--crimson', '#ef2d56'),
            pie2: cssVar('--coral', '#ff7a93'),
            pie3: cssVar('--crimson-deep', '#d11f43'),
            pie4: cssVar('--ink-3', '#c79ba4'),
            pie5: cssVar('--line-3', '#5d3340'),
            pie6: cssVar('--panel-3', '#3a232b'),
        } as const;
    }

    function getMermaidFont(): string {
        if (typeof document === 'undefined') return 'Inter, Segoe UI, system-ui, sans-serif';
        const v = getComputedStyle(document.documentElement).getPropertyValue('--font-body').trim();
        return v ? `${v}, sans-serif` : 'Inter, Segoe UI, system-ui, sans-serif';
    }

    function buildMermaidConfig() {
        return {
            startOnLoad: false,
            securityLevel: 'strict',
            theme: 'base',
            // Labels as plain SVG <text>, not HTML inside <foreignObject>: DOMPurify's
            // svg profile strips foreignObject, which made every label disappear.
            htmlLabels: false,
            fontFamily: getMermaidFont(),
            themeVariables: getMermaidTheme(),
        } as const;
    }

    function renderMermaid(id: string, src: string): Promise<string> {
        const run = renderChain.then(async () => {
            const mod = mermaidMod ?? (mermaidMod = import('mermaid'));
            const m = (await mod).default;
            m.initialize(buildMermaidConfig());
            const out = await m.render(id, src);
            return out.svg;
        });
        renderChain = run.then(
            () => undefined,
            () => undefined
        );
        return run;
    }

    // intentionally plain let — counter must not retrigger $effect
    let seq = 0;

    $effect(() => {
        const src = rawSource;
        const id = `mermaid-${++seq}-${Math.random().toString(36).slice(2, 8)}`;
        let cancelled = false;
        svg = '';
        error = '';
        rendering = true;
        renderMermaid(id, src)
            .then((out) => {
                if (cancelled) return;
                svg = DOMPurify.sanitize(out, {
                    USE_PROFILES: {svg: true, svgFilters: true},
                    // Defense-in-depth for any diagram that still emits foreignObject
                    // labels despite htmlLabels: false.
                    ADD_TAGS: ['foreignObject'],
                    ADD_ATTR: ['style'],
                });
                rendering = false;
            })
            .catch((e) => {
                if (cancelled) return;
                error = e instanceof Error ? e.message : String(e);
                rendering = false;
            });
        return () => {
            cancelled = true;
        };
    });
</script>

<div class="mermaid-widget" bind:this={widgetEl}>
    <div class="mm-bar">
        <span class="mm-icon" aria-hidden="true"><Workflow size={14}/></span>
        <span class="mm-title">{title}</span>
        {#if isFullscreen}
            <button class="mm-btn mm-exit-fs" type="button" onclick={toggleFullscreen} aria-label="Exit fullscreen"
                    title="Exit fullscreen (Esc)">✕ Exit fullscreen
            </button>
        {/if}
    </div>
    {#if error}
        <div class="mm-error">
            <div class="mm-error-label">diagram failed to render</div>
            <div class="mm-error-msg">{error}</div>
            <pre class="mm-source">{rawSource}</pre>
        </div>
    {:else if rendering}
        <div class="mm-loading" role="status">rendering diagram…</div>
    {:else if svg}
        <div class="mm-toolbar" role="toolbar" aria-label="Diagram controls">
            <button class="mm-btn" type="button" onclick={zoomOut} disabled={zoom <= ZOOM_MIN} aria-label="Zoom out"
                    title="Zoom out">−
            </button>
            <span class="mm-zoom-label" aria-live="polite" aria-label="Zoom level">{Math.round(zoom * 100)}%</span>
            <button class="mm-btn" type="button" onclick={zoomIn} disabled={zoom >= ZOOM_MAX} aria-label="Zoom in"
                    title="Zoom in">+
            </button>
            <button class="mm-btn" type="button" onclick={resetZoom} aria-label="Reset zoom and fit" title="Reset zoom">
                Reset
            </button>
            <button class="mm-btn" type="button" onclick={toggleFit} aria-pressed={fitMode === 'actual'}
                    aria-label="Toggle fit mode"
                    title={fitMode === 'fit' ? 'Show actual size (horizontal scroll)' : 'Fit to width'}>
                {fitMode === 'fit' ? 'Actual size' : 'Fit width'}
            </button>
            <button
                    class="mm-btn"
                    class:copied
                    type="button"
                    onclick={copyRaw}
                    aria-label={copied ? 'Copied' : 'Copy mermaid source'}
                    title={copied ? 'Copied' : 'Copy mermaid source'}
            >
                {#if copied}
                    <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5"
                         aria-hidden="true">
                        <circle cx="8" cy="8" r="6.25"/>
                        <path d="M5 8.1l2.05 2.05L11 6.2" stroke-linecap="round" stroke-linejoin="round"/>
                    </svg>
                {:else}
                    <svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5"
                         aria-hidden="true">
                        <rect x="5.75" y="5.75" width="7.5" height="7.5"/>
                        <path d="M10.25 5.75v-2a1 1 0 0 0-1-1h-5.5a1 1 0 0 0-1 1v5.5a1 1 0 0 0 1 1h2"/>
                    </svg>
                {/if}
            </button>
            <button class="mm-btn" type="button" onclick={toggleCode} aria-pressed={showCode}
                    aria-label={showCode ? 'Hide code' : 'Show code'}
                    title={showCode ? 'Hide code' : 'Show code beside diagram'}>
                {showCode ? 'Hide code' : 'Show code'}
            </button>
            <button class="mm-btn mm-btn-icon" type="button" onclick={toggleFullscreen} aria-pressed={isFullscreen}
                    aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                    title={isFullscreen ? 'Exit fullscreen (Esc)' : 'Fullscreen'}>{isFullscreen ? '⤡' : '⤢'}</button>
            <span class="mm-hint">{isFullscreen ? 'press Esc to exit' : 'drag bottom edge to resize'}</span>
        </div>
        <div class="mm-body" class:with-raw={showCode}>
            <div
                    class="mm-viewport"
                    class:fit={fitMode === 'fit'}
                    class:actual={fitMode === 'actual'}
                    bind:this={viewportEl}
                    data-fit={fitMode}
            >
                <div class="mm-viewport-inner" style:transform={`scale(${zoom})`} style:transform-origin="top left">
                    <div class="mm-svg" aria-label={title}>{@html svg}</div>
                </div>
            </div>
            {#if showCode}
                <div class="mm-raw" role="region" aria-label="Mermaid source">
                    <div class="mm-raw-head">mermaid source</div>
                    <pre class="mm-raw-body"><code>{rawSource}</code></pre>
                </div>
            {/if}
        </div>
    {/if}
</div>

<style>
    .mermaid-widget {
        border: 2px solid var(--line);
        background: var(--bg);
        overflow: hidden;
        display: flex;
        flex-direction: column;
        max-width: 100%;
    }

    .mm-bar {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.45rem 0.75rem;
        border-bottom: 1px solid var(--line);
    }

    .mm-icon {
        display: inline-flex;
        color: var(--ink-3);
        flex: none;
    }

    .mm-icon :global(svg) {
        display: block;
    }

    .mm-title {
        color: var(--ink);
        opacity: 0.6;
        font-family: var(--font-body), sans-serif;
        font-size: 0.8rem;
    }

    .mm-loading {
        padding: 0.75rem;
        font-family: var(--font-body), sans-serif;
        font-size: 0.8rem;
        color: var(--ink-3);
    }

    .mm-toolbar {
        display: flex;
        align-items: center;
        gap: 0.3rem;
        padding: 0.4rem 0.5rem;
        border-bottom: 1px solid var(--line);
        background: var(--bg-2);
        flex-wrap: wrap;
    }

    .mm-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 28px;
        height: 26px;
        padding: 0 0.45rem;
        background: var(--bg);
        border: 1px solid var(--line-3);
        color: var(--ink-3);
        font-family: var(--font-body), sans-serif;
        font-size: 0.75rem;
        line-height: 1;
        cursor: pointer;
        transition: border-color 0.15s, color 0.15s;
        touch-action: manipulation;
    }

    .mm-btn:hover:not(:disabled) {
        border-color: var(--crimson);
        color: var(--crimson);
    }

    .mm-btn:disabled {
        opacity: 0.4;
        cursor: not-allowed;
    }

    .mm-btn[aria-pressed='true'] {
        border-color: var(--crimson);
        color: var(--crimson);
        background: var(--panel-2);
    }

    .mm-btn:focus-visible {
        outline: 1px solid var(--crimson);
        outline-offset: 2px;
    }

    .mm-btn.copied {
        border-color: var(--ok);
        color: var(--ok);
    }

    .mm-btn-icon {
        min-width: 26px;
        font-size: 0.9rem;
    }

    .mm-btn svg {
        display: block;
    }

    .mm-zoom-label {
        min-width: 3ch;
        text-align: center;
        font-family: var(--font-mono), monospace;
        font-size: 0.72rem;
        color: var(--ink-3);
        padding: 0 0.15rem;
    }

    .mm-hint {
        margin-left: auto;
        font-family: var(--font-body), sans-serif;
        font-size: 0.65rem;
        color: var(--ink-4);
        white-space: nowrap;
    }

    .mm-body {
        display: contents;
    }

    .mm-body.with-raw {
        display: grid;
        grid-template-columns: minmax(0, 1.2fr) minmax(220px, 0.9fr);
        gap: 0;
        min-height: 180px;
        max-height: 70vh;
    }

    .mm-body.with-raw .mm-viewport {
        resize: none;
        min-height: 0;
        max-height: none;
        height: 100%;
        align-self: stretch;
    }

    .mm-raw {
        display: flex;
        flex-direction: column;
        min-width: 0;
        min-height: 0;
        max-height: 100%;
        border-left: 1px solid var(--line);
        background: var(--well);
        overflow: hidden;
    }

    .mm-raw-head {
        flex: none;
        font-family: var(--font-body), sans-serif;
        font-size: 0.65rem;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--ink);
        opacity: 0.6;
        padding: 0.4rem 0.6rem;
        border-bottom: 1px solid var(--line);
        background: var(--bg-2);
    }

    .mm-raw-body {
        flex: 1;
        min-height: 0;
        margin: 0;
        padding: 0.6rem 0.75rem;
        overflow: auto;
        font-family: var(--font-mono), monospace;
        font-size: 0.78rem;
        line-height: 1.55;
        white-space: pre-wrap;
        word-break: break-word;
        color: var(--ink-2);
        background: transparent;
        scrollbar-width: thin;
        scrollbar-color: var(--line-3) var(--bg-2);
    }

    .mm-raw-body::-webkit-scrollbar {
        width: 8px;
        height: 8px;
    }

    .mm-raw-body::-webkit-scrollbar-track {
        background: var(--bg-2);
        border: 1px solid var(--line-2);
    }

    .mm-raw-body::-webkit-scrollbar-thumb {
        background: var(--line-3);
        border: 1px solid var(--line-2);
    }

    .mm-raw-body::-webkit-scrollbar-thumb:hover {
        background: var(--crimson);
        border-color: var(--crimson-deep);
    }

    .mm-raw-body::-webkit-scrollbar-thumb:active {
        background: var(--crimson-deep);
    }

    .mm-raw-body::-webkit-scrollbar-corner {
        background: var(--bg-2);
        border-top: 1px solid var(--line-2);
        border-left: 1px solid var(--line-2);
    }

    @media (max-width: 900px) {
        .mm-body.with-raw {
            grid-template-columns: 1fr;
        }

        .mm-raw {
            border-left: none;
            border-top: 1px solid var(--line);
            max-height: 260px;
        }
    }

    .mermaid-widget:fullscreen .mm-body.with-raw {
        flex: 1;
        min-height: 0;
        max-height: none;
        height: 100%;
    }

    .mermaid-widget:fullscreen .mm-body.with-raw .mm-raw {
        max-height: none;
    }

    .mm-viewport {
        overflow: auto;
        resize: vertical;
        width: 100%;
        max-width: 100%;
        box-sizing: border-box;
        min-height: 180px;
        max-height: 70vh;
        min-width: 0;
        background: var(--bg);
        /* resize requires overflow != visible — already auto; vertical only so width stays within panel/bubble */
        scrollbar-width: thin;
        scrollbar-color: var(--line-3) var(--bg-2);
    }

    .mm-viewport::-webkit-scrollbar {
        width: 8px;
        height: 8px;
    }

    .mm-viewport::-webkit-scrollbar-track {
        background: var(--bg-2);
        border: 1px solid var(--line-2);
    }

    .mm-viewport::-webkit-scrollbar-thumb {
        background: var(--line-3);
        border: 1px solid var(--line-2);
    }

    .mm-viewport::-webkit-scrollbar-thumb:hover {
        background: var(--crimson);
        border-color: var(--crimson-deep);
    }

    .mm-viewport::-webkit-scrollbar-thumb:active {
        background: var(--crimson-deep);
    }

    .mm-viewport::-webkit-scrollbar-corner {
        background: var(--bg-2);
        border-top: 1px solid var(--line-2);
        border-left: 1px solid var(--line-2);
    }

    .mm-viewport:fullscreen {
        max-height: none;
        min-height: 100vh;
        background: var(--bg);
        border: 2px solid var(--line);
    }

    .mermaid-widget:fullscreen {
        background: var(--bg);
        border: 2px solid var(--line);
        width: 100vw;
        height: 100vh;
        max-height: 100vh;
        overflow: hidden;
        display: flex;
        flex-direction: column;
    }

    .mermaid-widget:fullscreen .mm-viewport {
        flex: 1;
        min-height: 0;
        max-height: none;
        resize: none;
    }

    .mermaid-widget:fullscreen .mm-toolbar {
        flex: none;
    }

    .mm-exit-fs {
        margin-left: auto;
        border-color: var(--crimson);
        color: var(--crimson);
    }

    .mm-viewport-inner {
        display: inline-block;
        min-width: 100%;
    }

    .mm-svg {
        padding: 0.75rem;
    }

    /* Fit width (default): constrain to container width */
    .mm-viewport.fit .mm-svg :global(svg) {
        display: block;
        max-width: 100%;
        height: auto;
    }

    /* Actual size: honor intrinsic diagram width — scroll when it overflows */
    .mm-viewport.actual .mm-svg :global(svg) {
        display: block;
        max-width: none;
        width: auto;
        height: auto;
    }

    @media (max-width: 600px) {
        .mm-hint {
            display: none;
        }

        .mm-toolbar {
            gap: 0.25rem;
        }

        .mm-btn {
            min-height: 44px;
            min-width: 32px;
            height: auto;
            padding: 0.45rem 0.5rem;
        }

        .mm-viewport {
            min-height: 140px;
            max-height: 50dvh;
        }

        .mm-body.with-raw .mm-viewport {
            max-height: none;
        }
    }

    .mm-error {
        padding: 0.75rem;
    }

    .mm-error-label {
        font-family: var(--font-body), sans-serif;
        font-size: 0.65rem;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--warn);
        margin-bottom: 0.35rem;
    }

    .mm-error-msg {
        font-family: var(--font-body), sans-serif;
        font-size: 0.8rem;
        color: var(--danger);
        margin-bottom: 0.5rem;
    }

    .mm-source {
        margin: 0;
        font-family: var(--font-mono), monospace;
        font-size: 0.8rem;
        white-space: pre-wrap;
        word-break: break-word;
        color: var(--ink);
    }
</style>
