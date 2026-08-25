<script lang="ts">
    import type {WidgetAttrs} from '../../lib/types.ts';
    import {highlightCode} from '../../lib/highlight.ts';
    import {copyWithFallback} from '../../lib/clipboard.ts';

    interface Props {
        attrs?: WidgetAttrs;
        content?: string;
    }

    let {attrs = {}, content = ''}: Props = $props();

    let copied: boolean = $state(false);
    let copyTimer: ReturnType<typeof setTimeout> | null = null;
    $effect(() => {
        return () => {
            if (copyTimer) clearTimeout(copyTimer);
        };
    });
    let codeText: string = $derived(content?.trim() ?? '');
    let highlighted: string = $derived(highlightCode(codeText, attrs.lang));
    let gutterLines: number[] = $derived(
        Array.from({length: codeText ? codeText.split('\n').length : 1}, (_, i) => i + 1)
    );

    async function copyCode(): Promise<void> {
        const ok = await copyWithFallback(codeText);
        if (!ok) return;
        copied = true;
        if (copyTimer) clearTimeout(copyTimer);
        copyTimer = setTimeout(() => (copied = false), 2000);
    }
</script>

<div class="code-widget">
    <div class="code-header">
        {#if attrs.filename}
            <span class="filename">{attrs.filename}</span>
        {/if}
        {#if attrs.lang}
            <span class="lang">{attrs.lang}</span>
        {/if}
        <button
                class="copy-btn"
                class:copied
                aria-label={copied ? 'Copied' : 'Copy'}
                title={copied ? 'Copied' : 'Copy'}
                onclick={copyCode}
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
    </div>
    <div class="code-body">
        <div class="code-gutter" aria-hidden="true">
            {#each gutterLines as n}<span>{n}</span>{/each}
        </div>
        <pre><code class="hljs">{@html highlighted}</code></pre>
    </div>
</div>

<style>
    .code-widget {
        margin: 0.5rem 0;
        border: 1px solid var(--line);
        overflow: hidden;
        background: var(--bg-2);
    }

    .code-header {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.4rem 0.75rem;
        background: var(--panel);
        border-bottom: 1px solid var(--line);
        flex-wrap: wrap;
        min-width: 0;
    }

    .filename {
        font-size: 0.75rem;
        color: var(--ink-3);
        font-weight: 600;
        font-family: var(--font-mono), monospace;
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        flex: 1;
    }

    .lang {
        font-size: 0.62rem;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--crimson-fg);
        background: var(--crimson);
        padding: 0.12rem 0.35rem;
        font-family: var(--font-display), sans-serif;
        font-weight: 600;
    }

    .copy-btn {
        margin-left: auto;
        background: var(--panel-2);
        border: 1px solid var(--line-3);
        color: var(--ink-3);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
        cursor: pointer;
        transition: background 0.15s, color 0.15s;
        flex-shrink: 0;
        touch-action: manipulation;
    }

    .copy-btn:hover {
        background: var(--panel-3);
        color: var(--ink-2);
    }

    .copy-btn:focus-visible {
        outline: 1px solid var(--crimson);
        outline-offset: 2px;
    }

    .copy-btn.copied {
        border-color: var(--ok);
        color: var(--ok);
    }

    .copy-btn svg {
        display: block;
    }

    @media (max-width: 600px) {
        .code-header {
            padding: 0.5rem 0.6rem;
        }

        .copy-btn {
            width: 44px;
            height: 44px;
        }
    }

    .code-body {
        display: flex;
        align-items: stretch;
        background: var(--well);
    }

    .code-gutter {
        flex: none;
        padding: 0.75rem 0.6rem 0.75rem 0.75rem;
        text-align: right;
        color: var(--ink-4);
        font-family: var(--font-mono), monospace;
        font-size: 0.82rem;
        line-height: 1.55;
        user-select: none;
        border-right: 1px solid var(--line-2);
        background: var(--bg-2);
    }

    .code-gutter span {
        display: block;
    }

    pre {
        flex: 1;
        min-width: 0;
        margin: 0;
        padding: 0.75rem;
        overflow-x: auto;
        background: transparent;
    }

    code {
        font-family: var(--font-mono), monospace;
        font-size: 0.82rem;
        color: var(--ink-2);
        line-height: 1.55;
        /* Soft wrap: long lines fold instead of blowing past the pane width. */
        white-space: pre-wrap;
        overflow-wrap: anywhere;
    }
</style>
