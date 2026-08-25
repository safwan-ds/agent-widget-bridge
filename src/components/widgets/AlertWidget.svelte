<script lang="ts">
    import {renderMarkdown} from '../../lib/markdown.ts';
    import type {WidgetAttrs} from '../../lib/types.ts';

    interface Props {
        attrs?: WidgetAttrs;
        content?: string;
    }

    let {attrs = {}, content = ''}: Props = $props();

    const variants: Record<string, { color: string; bg: string; icon: string }> = {
        info: {color: 'var(--alert-info-border)', bg: 'var(--alert-info-bg)', icon: 'ℹ'},
        success: {color: 'var(--alert-success-border)', bg: 'var(--alert-success-bg)', icon: '✓'},
        warning: {color: 'var(--alert-warn-border)', bg: 'var(--alert-warn-bg)', icon: '⚠'},
        danger: {color: 'var(--alert-danger-border)', bg: 'var(--alert-danger-bg)', icon: '!'},
    };

    let variant = $derived(variants[attrs.variant] || variants.info);
</script>

<div class="alert-widget" role="alert" style="--alt-color: {variant.color}; --alt-bg: {variant.bg}">
    <span class="alert-icon">{variant.icon}</span>
    <div class="alert-content markdown-body">{@html renderMarkdown(content)}</div>
</div>

<style>
    .alert-widget {
        display: flex;
        gap: 0.6rem;
        align-items: flex-start;
        background: var(--alt-bg);
        border: 1px solid var(--alt-color);
        padding: 0.6rem 0.75rem;
        margin: 0.5rem 0;
        max-width: 100%;
        overflow: hidden;
    }

    .alert-icon {
        color: var(--alt-color);
        font-weight: 700;
        line-height: 1.5;
    }

    .alert-content {
        flex: 1;
        min-width: 0;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
    }

    .alert-content :global(p) {
        color: var(--ink-2);
        font-size: 0.85rem;
        line-height: 1.5;
        margin: 0;
    }

    .alert-content :global(strong) {
        color: var(--ink);
    }
</style>
