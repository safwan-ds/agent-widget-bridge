<script lang="ts">
    import {renderMarkdown} from '../../lib/markdown.ts';
    import {parseWidgets} from '../../lib/parse.ts';
    import {sanitizeWidgets} from '../../lib/validate.ts';
    import WidgetRenderer from '../WidgetRenderer.svelte';
    import type {WidgetAttrs} from '../../lib/types.ts';

    interface Props {
        attrs?: WidgetAttrs;
        content?: string;
        onAction?: (prompt: string) => void;
        /** Nesting depth; guards against unbounded panel-in-panel recursion. */
        depth?: number;
    }

    let {
        attrs = {}, content = '', onAction = () => {
        }, depth = 0
    }: Props = $props();

    // Panels are the protocol's container widget: their content is itself Render
    // Protocol, so nested widgets (alerts, charts, panels, …) render as widgets
    // instead of raw <widget> text. Prose-only content falls back to plain
    // markdown, which is byte-for-byte the previous behavior.
    const MAX_NESTING = 5;

    const variants: Record<string, { border: string; icon: string }> = {
        info: {border: 'var(--crimson)', icon: 'ℹ'},
        success: {border: 'var(--ok)', icon: '✓'},
        warning: {border: 'var(--warn)', icon: '⚠'},
        danger: {border: 'var(--danger)', icon: '!'},
        default: {border: 'var(--ink-4)', icon: '•'},
    };

    let variant = $derived(variants[attrs.variant] || variants.default);
    // svelte-ignore state_referenced_locally: initial open is intentionally snapshot; synced via effect below
    let open = $state(attrs.open === 'true');
    // svelte-ignore state_referenced_locally: snapshot for change detection
    let lastExternalOpen: string | undefined = $state(attrs.open);
    $effect(() => {
        if (attrs.open !== lastExternalOpen) {
            lastExternalOpen = attrs.open;
            open = attrs.open === 'true';
        }
    });
    let parsed = $derived(sanitizeWidgets(parseWidgets(content)));
    let hasWidgets = $derived(parsed.some((b) => b.type !== 'text'));
    let canNest = $derived(depth < MAX_NESTING);
</script>

<div class="panel-widget" style="--accent: {variant.border}">
    <button type="button" class="panel-header" aria-expanded={open} onclick={() => (open = !open)}>
        <span class="panel-icon">{variant.icon}</span>
        <span class="panel-title">{attrs.title || 'Details'}</span>
        <span class="panel-toggle">{open ? '▾' : '▸'}</span>
    </button>

    {#if open}
        <div class="panel-body">
            {#if hasWidgets && canNest}
                <WidgetRenderer content={content} onAction={onAction} depth={depth + 1}/>
            {:else}
                <div class="markdown-body">{@html renderMarkdown(content)}</div>
            {/if}
        </div>
    {/if}
</div>

<style>
    .panel-widget {
        border: 1px solid var(--accent);
        margin: 0.5rem 0;
        overflow: hidden;
        background: var(--bg-2);
        max-width: 100%;
    }

    .panel-header {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.6rem 0.75rem;
        min-height: 44px;
        cursor: pointer;
        user-select: none;
        background: color-mix(in srgb, var(--accent) 10%, transparent);
        transition: background 0.15s;
        width: 100%;
        border: none;
        font: inherit;
        text-align: left;
        color: inherit;
        margin: 0;
        touch-action: manipulation;
    }

    .panel-header:hover {
        background: color-mix(in srgb, var(--accent) 18%, transparent);
    }

    .panel-header:focus-visible {
        outline: 1px solid var(--crimson);
        outline-offset: 2px;
    }

    .panel-icon {
        color: var(--accent);
        font-size: 0.85rem;
        font-weight: 700;
        width: 18px;
        text-align: center;
    }

    .panel-title {
        flex: 1;
        min-width: 0;
        font-size: 0.82rem;
        font-weight: 600;
        color: var(--ink-2);
        font-family: var(--font-display), sans-serif;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .panel-toggle {
        color: var(--ink-3);
        font-size: 0.8rem;
    }

    .panel-body {
        padding: 0.75rem;
        border-top: 1px solid color-mix(in srgb, var(--accent) 28%, transparent);
        overflow-x: auto;
        min-width: 0;
        -webkit-overflow-scrolling: touch;
    }

    @media (max-width: 600px) {
        .panel-body {
            padding: 0.6rem;
        }
    }
</style>