<script lang="ts">
    import WidgetRenderer from './WidgetRenderer.svelte';
    import {renderMarkdown} from '../lib/markdown.ts';
    import {highlightRp} from '../lib/highlightRp.ts';
    import {copyWithFallback} from '../lib/clipboard.ts';
    import type {ChatMessage} from '../lib/types.ts';

    interface Props {
        messages?: ChatMessage[];
        streamingId?: number | null;
        onAction?: (prompt: string) => void;
    }

    let {
        messages = [], streamingId = null, onAction = () => {
        }
    }: Props = $props();

    let chatContainer: HTMLDivElement | undefined = $state();

    // Per-message copy feedback: the copy icon flips to a check for 2s after copying.
    let copied: Record<number, boolean> = $state({});

    // Per-message raw-view toggle: show the literal model output (<widget> tags
    // visible and highlighted) beside the rendered view.
    let rawOpen: Record<number, boolean> = $state({});

    let copyTimers: Record<number, ReturnType<typeof setTimeout>> = {};

    $effect(() => {
        return () => {
            for (const t of Object.values(copyTimers)) clearTimeout(t);
        };
    });

    async function copyMessage(id: number, text: string): Promise<void> {
        const ok = await copyWithFallback(text);
        if (!ok) return;
        if (copyTimers[id]) clearTimeout(copyTimers[id]);
        copied[id] = true;
        copyTimers[id] = setTimeout(() => {
            copied[id] = false;
            delete copyTimers[id];
        }, 2000);
    }

    $effect(() => {
        if (chatContainer && messages.length > 0) {
            chatContainer.scrollTop = chatContainer.scrollHeight;
        }
    });
</script>

<div class="chat-panel" role="log" aria-label="Chat messages" bind:this={chatContainer}>
    {#each messages as msg (msg.id)}
        <div class="message {msg.role}">

            <div class="bubble">
                <div class="meta">
                    <span class="role">{msg.role === 'user' ? 'You' : 'Agent'}</span>
                    <span class="time">{new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit'
                    })}</span>
                </div>

                <div class="content" class:raw-mode={rawOpen[msg.id]}>
                    {#if msg.role === 'assistant'}
                        {#if rawOpen[msg.id]}
                            <div class="raw-pane">
                                <div class="raw-head">raw response</div>
                                <pre class="rp-raw">{@html highlightRp(msg.content)}</pre>
                            </div>
                        {/if}
                        <div class="rendered-pane">
                            <WidgetRenderer content={msg.content} streaming={msg.id === streamingId}
                                            onAction={onAction}/>
                        </div>
                    {:else}
                        <div class="markdown-body">{@html renderMarkdown(msg.content)}</div>
                    {/if}
                </div>

                {#if msg.role === 'assistant'}
                    <div class="actions">
                        <button
                                class="action-btn"
                                class:copied={copied[msg.id]}
                                aria-label="Copy message"
                                title="Copy message"
                                onclick={() => copyMessage(msg.id, msg.content)}
                        >
                            {#if copied[msg.id]}
                                <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor"
                                     stroke-width="1.5" aria-hidden="true">
                                    <circle cx="8" cy="8" r="6.25"/>
                                    <path d="M5 8.1l2.05 2.05L11 6.2" stroke-linecap="round" stroke-linejoin="round"/>
                                </svg>
                            {:else}
                                <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor"
                                     stroke-width="1.5" aria-hidden="true">
                                    <rect x="5.75" y="5.75" width="7.5" height="7.5"/>
                                    <path d="M10.25 5.75v-2a1 1 0 0 0-1-1h-5.5a1 1 0 0 0-1 1v5.5a1 1 0 0 0 1 1h2"/>
                                </svg>
                            {/if}
                        </button>
                        <button
                                class="action-btn"
                                class:active={rawOpen[msg.id]}
                                aria-pressed={rawOpen[msg.id]}
                                aria-label="Show raw response"
                                title="Show raw response"
                                onclick={() => (rawOpen[msg.id] = !rawOpen[msg.id])}
                        >
                            <span class="raw-label">raw</span>
                        </button>
                    </div>
                {/if}
            </div>
        </div>
    {/each}
</div>

<style>
    .chat-panel {
        flex: 1;
        overflow-y: auto;
        padding: 1.5rem;
        display: flex;
        flex-direction: column;
        gap: 1rem;
        -webkit-overflow-scrolling: touch;
        overscroll-behavior: contain;
        min-width: 0;
    }

    .chat-panel::-webkit-scrollbar {
        width: 6px;
    }

    .chat-panel::-webkit-scrollbar-track {
        background: transparent;
    }

    .chat-panel::-webkit-scrollbar-thumb {
        background: var(--line);
    }

    .message {
        display: flex;
        gap: 0.75rem;
        max-width: 82%;
        min-width: 0;
    }

    .message.user {
        align-self: flex-end;
        flex-direction: row-reverse;
    }

    .message.assistant {
        align-self: flex-start;
        max-width: 92%;
    }

    @media (max-width: 600px) {
        .chat-panel {
            padding: 0.75rem;
            gap: 0.75rem;
        }

        .message {
            max-width: 88%;
        }

        .message.assistant {
            max-width: 96%;
        }

        .bubble {
            padding: 0.65rem 0.75rem;
        }
    }

    .bubble {
        background: var(--panel);
        padding: 0.8rem 1rem;
        border: 1px solid var(--line-2);
        min-width: 0;
        flex: 1;
    }

    .user .bubble {
        background: var(--panel-3);
        border-color: var(--line-3);
    }

    .meta {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        margin-bottom: 0.35rem;
    }

    .role {
        font-size: 0.72rem;
        font-weight: 600;
        color: var(--ink-3);
    }

    .time {
        font-size: 0.65rem;
        color: var(--ink-4);
    }

    /* markdown styles are global in src/lib/markdown.css — no duplication here */

    .actions {
        display: flex;
        margin-top: 0.5rem;
        gap: 0.5rem;
    }

    .action-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 26px;
        height: 26px;
        background: var(--bg);
        border: 1px solid var(--line-3);
        color: var(--ink-3);
        cursor: pointer;
        transition: border-color 0.15s, color 0.15s;
    }

    @media (max-width: 600px) {
        .action-btn {
            width: 44px;
            height: 44px;
        }
    }

    .action-btn:hover {
        border-color: var(--crimson);
        color: var(--crimson);
    }

    .action-btn:focus-visible {
        outline: 1px solid var(--crimson);
        outline-offset: 2px;
    }

    .action-btn.copied {
        border-color: var(--ok);
        color: var(--ok);
    }

    .action-btn.active {
        outline: 2px solid var(--accent, var(--ink));
    }

    .action-btn svg {
        display: block;
    }

    .raw-label {
        font-family: var(--font-mono, 'JetBrains Mono', monospace), monospace;
        font-size: 0.65rem;
        text-transform: uppercase;
    }

    .content.raw-mode {
        display: grid;
        gap: 1rem;
    }

    @media (min-width: 900px) {
        .content.raw-mode {
            grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        }
    }

    .raw-pane {
        min-width: 0;
        border: 2px solid var(--line);
        background: var(--bg);
    }

    .raw-head {
        font-size: 0.65rem;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        opacity: 0.6;
        padding: 0.4rem 0.6rem;
        border-bottom: 1px solid var(--line);
    }

    .rp-raw {
        margin: 0;
        padding: 0.75rem;
        font-family: var(--font-mono, 'JetBrains Mono', monospace), monospace;
        font-size: 0.8rem;
        white-space: pre-wrap;
        word-break: break-word;
        overflow-x: auto;
    }

    .rendered-pane {
        min-width: 0;
    }
</style>
