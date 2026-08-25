<script lang="ts">
    import {Terminal} from '@lucide/svelte';
    import {parseTerminal, type TerminalLine} from '../../lib/terminal.ts';
    import type {WidgetAttrs} from '../../lib/types.ts';

    interface Props {
        attrs?: WidgetAttrs;
        content?: string;
    }

    let {attrs = {}, content = ''}: Props = $props();

    const title: string = $derived(attrs.title || 'terminal');
    const user: string = $derived(attrs.user || '$');
    let lines: TerminalLine[] = $derived(parseTerminal(content, user));


</script>

<div class="terminal" role="region" aria-label="Terminal output">
    <div class="term-bar">
        <span class="term-icon" aria-hidden="true"><Terminal size={14}/></span>
        <span class="term-title">{title}</span>
    </div>
    <div class="term-body">
        {#each lines as line}
            {#if line.kind === 'prompt'}
                <div class="term-line prompt">
                    <span class="term-prompt">{line.text}</span>
                </div>
            {:else}
                <div class="term-line output">{line.text}</div>
            {/if}
        {/each}
        <span class="term-cursor"></span>
    </div>
</div>

<style>
    .terminal {
        border: 2px solid var(--line);
        background: var(--bg);
        font-family: var(--font-mono, 'JetBrains Mono', monospace), monospace;
        font-size: 0.85rem;
        overflow: hidden;
        max-width: 100%;
    }

    .term-bar {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.45rem 0.75rem;
        border-bottom: 1px solid var(--line);
    }

    .term-icon {
        display: inline-flex;
        color: var(--ink-3);
        flex: none;
    }

    .term-icon :global(svg) {
        display: block;
    }

    .term-title {
        color: var(--ink);
        opacity: 0.6;
    }

    .term-body {
        padding: 0.75rem;
        overflow-x: auto;
        -webkit-overflow-scrolling: touch;
        max-width: 100%;
    }

    .term-line {
        white-space: pre;
        line-height: 1.5;
        min-height: 1.5em;
    }

    .term-line.prompt {
        display: flex;
        align-items: baseline;
        gap: 0.75rem;
    }

    .term-prompt {
        color: var(--ok, #3dd68c);
    }

    .term-cursor {
        display: inline-block;
        width: 0.6em;
        height: 1.1em;
        background: var(--ink);
        vertical-align: text-bottom;
        animation: term-blink 1.1s steps(1) infinite;
    }

    @keyframes term-blink {
        0%, 60% {
            opacity: 1;
        }
        61%, 100% {
            opacity: 0;
        }
    }

    @media (prefers-reduced-motion: reduce) {
        .term-cursor {
            animation: none;
        }
    }
</style>