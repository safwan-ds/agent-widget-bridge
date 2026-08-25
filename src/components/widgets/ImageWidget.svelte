<script lang="ts">
    import type {WidgetAttrs} from '../../lib/types.ts';

    interface Props {
        attrs?: WidgetAttrs;
    }

    let {attrs = {}}: Props = $props();

    // GitHub Pages serves the app under /agent-widget-bridge/, but the model is
    // taught root-relative /samples/ paths (and history echoes them back), so
    // root-absolute local URLs are prefixed with the deploy base at render time.
    // External (http(s), //, relative) URLs are left untouched.
    const BASE = import.meta.env.BASE_URL;

    function resolveUrl(url: string): string {
        if (url.startsWith('/') && !url.startsWith('//')) return `${BASE}${url.slice(1)}`;
        return url;
    }

    let src: string = $derived(attrs.url ? resolveUrl(attrs.url) : '');

    const sizes: Record<string, string> = {
        sm: 'clamp(120px, 30vw, 180px)',
        md: 'clamp(180px, 40vw, 320px)',
        lg: '100%',
    };

    let maxWidth: string = $derived(sizes[attrs.size ?? 'md'] || sizes.md);
    let expanded: boolean = $state(false);
</script>

<div class="image-widget" class:expanded>
    {#if attrs.url}
        <button
                class="img-btn"
                class:expanded
                type="button"
                aria-label={attrs.alt ? `Toggle expanded image: ${attrs.alt}` : 'Toggle expanded image'}
                onclick={() => (expanded = !expanded)}
        >
            <img
                    src={src}
                    alt={attrs.alt || 'Generated image'}
                    class:expanded
                    style="max-width: {expanded ? '100%' : maxWidth}"
            />
        </button>
        {#if attrs.caption}
            <div class="caption">{attrs.caption}</div>
        {/if}
        {#if attrs.alt && !attrs.caption}
            <div class="caption sr-only">{attrs.alt}</div>
        {/if}
    {:else}
        <div class="placeholder">No image URL provided</div>
    {/if}
</div>

<style>
    .image-widget {
        margin: 0.5rem 0;
        max-width: 100%;
        overflow: hidden;
    }

    .image-widget .img-btn {
        display: block;
        max-width: 100%;
        padding: 0;
        border: none;
        background: none;
        cursor: zoom-in;
        touch-action: manipulation;
    }

    .image-widget .img-btn.expanded {
        cursor: zoom-out;
    }

    .image-widget img {
        border: 1px solid var(--line-2);
        display: block;
        max-width: 100%;
        height: auto;
        transition: border-color 0.15s;
    }

    .image-widget img:hover {
        border-color: var(--line-3);
    }

    .image-widget img.expanded {
        cursor: zoom-out;
        max-width: 100% !important;
        width: 100%;
    }

    .caption {
        font-size: 0.75rem;
        color: var(--ink-3);
        margin-top: 0.35rem;
        line-height: 1.4;
    }

    .placeholder {
        border: 1px dashed var(--line-3);
        padding: 1.5rem;
        text-align: center;
        color: var(--ink-4);
        font-size: 0.85rem;
    }

    @media (max-width: 600px) {
        .placeholder {
            padding: 1rem;
        }
    }

    .sr-only {
        position: absolute;
        width: 1px;
        height: 1px;
        padding: 0;
        margin: -1px;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        border: 0;
    }
</style>
