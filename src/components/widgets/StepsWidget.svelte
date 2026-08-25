<script lang="ts">
    import {renderMarkdown} from '../../lib/markdown.ts';
    import {parseSteps} from '../../lib/steps.ts';
    import type {WidgetAttrs} from '../../lib/types.ts';

    interface Props {
        attrs?: WidgetAttrs;
        content?: string;
    }

    let {attrs = {}, content = ''}: Props = $props();

    let title: string = $derived(attrs.title || 'Steps');

    // Parse content into steps (formats supported in src/lib/steps.ts).
    let steps = $derived(parseSteps(content));
</script>

{#if steps.length === 0}
    <div class="steps-empty">No steps provided</div>
{:else}
    <div class="steps-widget">
        {#if title}
            <div class="steps-title">{title}</div>
        {/if}
        <ol class="steps-list">
            {#each steps as step, i (i)}
                <li class="step">
                    <span class="step-badge">{step.n}</span>
                    <div class="step-body">
                        <div class="step-title">{step.title}</div>
                        {#if step.body.length > 0}
                            <div class="markdown-body">{@html renderMarkdown(step.body.join('\n'))}</div>
                        {/if}
                    </div>
                </li>
            {/each}
        </ol>
    </div>
{/if}

<style>
    .steps-widget {
        margin: 0.5rem 0;
        border: 1px solid var(--line);
        background: var(--bg-2);
        padding: 0.75rem;
        max-width: 100%;
        overflow: hidden;
    }

    @media (max-width: 600px) {
        .steps-widget {
            padding: 0.6rem;
        }
    }

    .steps-title {
        font-size: 0.82rem;
        font-weight: 600;
        color: var(--ink-2);
        margin-bottom: 0.5rem;
        font-family: var(--font-display), sans-serif;
    }

    .steps-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 0.6rem;
    }

    .step {
        display: flex;
        gap: 0.6rem;
    }

    .step-badge {
        flex-shrink: 0;
        width: 22px;
        height: 22px;
        background: var(--crimson);
        color: var(--crimson-fg);
        font-family: var(--font-display), sans-serif;
        font-size: 0.7rem;
        font-weight: 700;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .step-body {
        flex: 1;
        min-width: 0;
    }

    .step-title {
        font-size: 0.82rem;
        font-weight: 600;
        color: var(--ink);
        font-family: var(--font-display), sans-serif;
    }

    .steps-empty {
        border: 1px dashed var(--line-3);
        padding: 1.25rem;
        text-align: center;
        color: var(--ink-4);
        font-size: 0.85rem;
        margin: 0.5rem 0;
    }
</style>
