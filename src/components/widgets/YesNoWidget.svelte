<script lang="ts">
    import {renderMarkdown} from '../../lib/markdown.ts';
    import type {WidgetAttrs} from '../../lib/types.ts';

    interface Props {
        attrs?: WidgetAttrs;
        content?: string;
        onAction?: (prompt: string) => void;
    }

    let {
        attrs = {}, content = '', onAction = () => {
        }
    }: Props = $props();

    let question: string = $derived((content || '').trim() || attrs.prompt || '');
</script>

<div class="yesno-widget">
    {#if question}
        <div class="yesno-question markdown-body">{@html renderMarkdown(question)}</div>
    {/if}
    <div class="yesno-actions">
        <button class="btn yes" onclick={() => onAction('Yes')}>✓ Yes</button>
        <button class="btn no" onclick={() => onAction('No')}>✗ No</button>
    </div>
</div>

<style>
    .yesno-widget {
        margin: 0.5rem 0;
        border: 1px solid var(--line);
        background: var(--bg-2);
        padding: 0.6rem 0.75rem;
    }

    .yesno-question {
        font-size: 0.85rem;
        color: var(--ink-3);
        margin-bottom: 0.5rem;
    }

    .yesno-question :global(p) {
        margin: 0;
        color: var(--ink-3);
        font-size: 0.85rem;
    }

    .yesno-actions {
        display: flex;
        gap: 0.5rem;
    }

    .btn {
        flex: 1;
        padding: 0.45rem 0.75rem;
        font-size: 0.8rem;
        font-weight: 600;
        cursor: pointer;
        border: 1px solid;
        transition: background 0.15s;
        touch-action: manipulation;
    }

    @media (max-width: 600px) {
        .btn {
            min-height: 44px;
            padding: 0.6rem 0.75rem;
        }
    }

    @media (max-width: 340px) {
        .yesno-actions {
            flex-direction: column;
        }
    }

    .btn.yes {
        background: var(--ok-bg);
        border-color: var(--ok);
        color: var(--ok-text);
    }

    .btn.yes:hover {
        background: color-mix(in srgb, var(--ok) 18%, transparent);
    }

    .btn:focus-visible {
        outline: 1px solid var(--crimson);
        outline-offset: 2px;
    }

    .btn.no {
        background: var(--danger-bg);
        border-color: var(--danger);
        color: var(--danger-text-alt);
    }

    .btn.no:hover {
        background: color-mix(in srgb, var(--danger) 18%, transparent);
    }
</style>
