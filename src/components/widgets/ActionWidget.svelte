<script lang="ts">
    import type {ActionKind, WidgetAttrs} from '../../lib/types.ts';
    import {isActionKind} from '../../lib/types.ts';
    import {ACTION_LINE_RE} from '../../lib/validate.ts';
    import {copyWithFallback} from '../../lib/clipboard.ts';

    interface Props {
        attrs?: WidgetAttrs;
        content?: string;
        onAction?: (prompt: string) => void;
    }

    interface ParsedAction {
        label: string;
        type: ActionKind;
        value: string;
    }

    let {
        attrs = {}, content = '', onAction = () => {
        }
    }: Props = $props();

    let title: string = $derived(attrs.title || '');

    // Each line: Label|type:value — single source of truth is ACTION_LINE_RE in validate.ts
    let actions: ParsedAction[] = $derived.by(() => {
        const lines = (content || '')
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean);
        const out: ParsedAction[] = [];
        for (const line of lines) {
            const m = ACTION_LINE_RE.exec(line);
            if (!m) {
                // Invalid line — validation would have downgraded this widget to text,
                // but handle gracefully in the renderer: show placeholder.
                return [];
            }
            const kind = m[2].trim();
            if (!isActionKind(kind)) return [];
            out.push({label: (m[1] || 'Run').trim(), type: kind, value: m[3].trim()});
        }
        return out;
    });

    let copiedIdx: number | null = $state(null);
    let copyTimer: ReturnType<typeof setTimeout> | null = null;
    $effect(() => {
        return () => {
            if (copyTimer) clearTimeout(copyTimer);
        };
    });

    async function run(action: ParsedAction, idx: number): Promise<void> {
        if (action.type === 'copy') {
            const ok = await copyWithFallback(action.value);
            if (!ok) return;
            copiedIdx = idx;
            if (copyTimer) clearTimeout(copyTimer);
            copyTimer = setTimeout(() => (copiedIdx = null), 1500);
        } else if (action.type === 'url') {
            const url = action.value;
            if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('/')) {
                window.open(url, '_blank', 'noopener');
            } else {
                try {
                    new URL(url);
                    window.open(url, '_blank', 'noopener');
                } catch {
                    /* invalid URL — do not open */
                }
            }
        } else if (action.type === 'prompt') {
            onAction(action.value);
        }
    }
</script>

{#if actions.length === 0}
    <div class="action-empty">No actions provided</div>
{:else}
    <div class="action-widget">
        {#if title}
            <div class="action-title">{title}</div>
        {/if}
        <div class="action-row">
            {#each actions as action, i (i)}
                <button
                        class="action-btn {action.type}"
                        onclick={() => run(action, i)}
                >
                    {#if action.type === 'copy'}
                        {copiedIdx === i ? '✓ Copied' : (action.label || 'Copy')}
                    {:else}
                        {action.label}
                    {/if}
                </button>
            {/each}
        </div>
    </div>
{/if}

<style>
    .action-widget {
        margin: 0.5rem 0;
    }

    .action-title {
        font-size: 0.72rem;
        font-weight: 600;
        color: var(--ink-3);
        margin-bottom: 0.4rem;
        font-family: var(--font-display), sans-serif;
        text-transform: uppercase;
        letter-spacing: 0.05em;
    }

    .action-row {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
    }

    .action-btn {
        border: 1px solid var(--line-3);
        background: var(--bg);
        color: var(--ink-2);
        font-size: 0.78rem;
        font-weight: 600;
        padding: 0.4rem 0.8rem;
        cursor: pointer;
        transition: border-color 0.15s, color 0.15s, background 0.15s;
        touch-action: manipulation;
    }

    @media (max-width: 600px) {
        .action-btn {
            min-height: 44px;
            padding: 0.6rem 1rem;
        }
    }

    .action-btn:hover {
        border-color: var(--crimson);
        background: color-mix(in srgb, var(--crimson) 12%, transparent);
        color: var(--coral);
    }

    .action-btn:focus-visible {
        outline: 1px solid var(--crimson);
        outline-offset: 2px;
    }

    .action-btn.copy {
        border-color: var(--crimson);
        background: color-mix(in srgb, var(--crimson) 12%, transparent);
        color: var(--coral);
    }

    .action-btn.copy:hover {
        background: color-mix(in srgb, var(--crimson) 22%, transparent);
    }

    .action-btn.prompt {
        border-color: var(--warn);
        background: color-mix(in srgb, var(--warn) 10%, transparent);
        color: var(--warn-text);
    }

    .action-btn.prompt:hover {
        background: color-mix(in srgb, var(--warn) 20%, transparent);
    }

    .action-empty {
        border: 1px dashed var(--line-3);
        padding: 1.25rem;
        text-align: center;
        color: var(--ink-4);
        font-size: 0.85rem;
        margin: 0.5rem 0;
    }
</style>
