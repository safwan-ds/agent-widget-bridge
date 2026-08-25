<script lang="ts">
    import {renderMarkdown} from '../../lib/markdown.ts';
    import type {WidgetAttrs} from '../../lib/types.ts';
    import {CHOICE_LINE_RE} from '../../lib/validate.ts';

    interface Props {
        attrs?: WidgetAttrs;
        content?: string;
        onAction?: (prompt: string) => void;
    }

    let {
        attrs = {}, content = '', onAction = () => {
        }
    }: Props = $props();

    interface Option {
        label: string;
        value: string;
    }

    // Content: optional markdown question — everything before the first
    // option line — then one option per line: Label|value. The value is what
    // gets sent back to the assistant when the option is clicked.
    // Single source of truth is CHOICE_LINE_RE in validate.ts.
    let parsed = $derived.by(() => {
        const lines = (content || '')
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean);
        const options: Option[] = [];
        const questionLines: string[] = [];
        let inOptions = false;
        for (const line of lines) {
            const m = CHOICE_LINE_RE.exec(line);
            if (m) {
                const label = m[1].trim();
                const value = m[2].trim();
                if (label && value) {
                    inOptions = true;
                    options.push({label, value});
                    continue;
                }
            }
            if (!inOptions) {
                questionLines.push(line);
            } else {
                // Stray line after options started — invalid. Validation would have
                // downgraded; in renderer, treat as placeholder (no options).
                return {question: questionLines.join('\n') || attrs.prompt || '', options: [] as Option[]};
            }
        }
        return {question: questionLines.join('\n') || attrs.prompt || '', options};
    });
</script>

<div class="choice-widget">
    {#if parsed.question}
        <div class="choice-question markdown-body">{@html renderMarkdown(parsed.question)}</div>
    {/if}
    {#if parsed.options.length === 0}
        <div class="choice-empty">No options provided</div>
    {:else}
        <div class="choice-options">
            {#each parsed.options as option, i (i)}
                <button class="option-btn" type="button" onclick={() => onAction(option.value)}>
                    <span class="option-key" aria-hidden="true">{String.fromCharCode(65 + i)}</span>
                    <span class="option-label">{option.label}</span>
                </button>
            {/each}
        </div>
    {/if}
</div>

<style>
    .choice-widget {
        margin: 0.5rem 0;
        border: 1px solid var(--line);
        background: var(--bg-2);
        padding: 0.6rem 0.75rem;
    }

    .choice-question {
        font-size: 0.85rem;
        color: var(--ink-3);
        margin-bottom: 0.5rem;
    }

    .choice-question :global(p) {
        margin: 0;
        color: var(--ink-3);
        font-size: 0.85rem;
    }

    .choice-options {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
    }

    .option-btn {
        display: flex;
        align-items: center;
        gap: 0.6rem;
        width: 100%;
        text-align: left;
        border: 1px solid var(--line-3);
        background: var(--bg);
        color: var(--ink-2);
        font-size: 0.8rem;
        font-weight: 600;
        padding: 0.45rem 0.6rem;
        cursor: pointer;
        transition: border-color 0.15s, background 0.15s, color 0.15s;
        touch-action: manipulation;
    }

    @media (max-width: 600px) {
        .option-btn {
            min-height: 44px;
            padding: 0.6rem 0.75rem;
        }
    }

    .option-btn:hover {
        border-color: var(--crimson);
        background: color-mix(in srgb, var(--crimson) 12%, transparent);
        color: var(--coral);
    }

    .option-btn:focus-visible {
        outline: 1px solid var(--crimson);
        outline-offset: 2px;
    }

    .option-key {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 1.3rem;
        height: 1.3rem;
        border: 1px solid var(--line-3);
        font-family: var(--font-mono), monospace;
        font-size: 0.7rem;
        color: var(--ink-3);
        flex-shrink: 0;
        transition: border-color 0.15s, color 0.15s;
    }

    .option-btn:hover .option-key {
        border-color: var(--crimson);
        color: var(--coral);
    }

    .choice-empty {
        border: 1px dashed var(--line-3);
        padding: 0.75rem;
        text-align: center;
        color: var(--ink-4);
        font-size: 0.8rem;
    }
</style>