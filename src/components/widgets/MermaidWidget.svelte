<script lang="ts" module>
    // Shared across all widget instances — mermaid's internal state breaks under
    // concurrent render() calls, so the queue must be module-level.
    let renderChain: Promise<void> = Promise.resolve();
</script>

<script lang="ts">
    import {Workflow} from '@lucide/svelte';
    import DOMPurify from 'dompurify';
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
        const src = content;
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

<div class="mermaid-widget">
    <div class="mm-bar">
        <span class="mm-icon" aria-hidden="true"><Workflow size={14}/></span>
        <span class="mm-title">{title}</span>
    </div>
    {#if error}
        <div class="mm-error">
            <div class="mm-error-label">diagram failed to render</div>
            <div class="mm-error-msg">{error}</div>
            <pre class="mm-source">{content}</pre>
        </div>
    {:else if rendering}
        <div class="mm-loading" role="status">rendering diagram…</div>
    {:else if svg}
        <div class="mm-svg" aria-label={title}>{@html svg}</div>
    {/if}
</div>

<style>
    .mermaid-widget {
        border: 2px solid var(--line);
        background: var(--bg);
        overflow: hidden;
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

    .mm-svg {
        padding: 0.75rem;
        overflow-x: auto;
    }

    .mm-svg :global(svg) {
        display: block;
        max-width: 100%;
        height: auto;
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