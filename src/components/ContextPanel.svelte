<script lang="ts">
    import type {ProviderConfig} from '../lib/providers.ts';
    import {getProvider} from '../lib/providers.ts';
    import type {ChatMessage} from '../lib/types.ts';
    import {sessionAtMessageLimit, sessionOverTokenBudget, sessionTokens} from '../lib/session.ts';

    interface Props {
        messages: ChatMessage[];
        config: ProviderConfig | null;
        open: boolean;
        maxMessages: number;
        maxTokens: number;
    }

    let {messages, config, open, maxMessages, maxTokens}: Props = $props();

    let tokenCount = $derived(sessionTokens(messages));
    let atMessageLimit = $derived(sessionAtMessageLimit(messages, maxMessages));
    let overTokens = $derived(sessionOverTokenBudget(messages, maxTokens));
    let providerLabel = $derived(config ? getProvider(config.providerId).label : 'Not connected');
    let providerModel = $derived(config ? config.model : '');
</script>

{#if open}
    <div class="context-panel" aria-label="Session context">
        <div class="cp-row">
            <span class="cp-label">Provider</span>
            <span class="cp-chip">
        {providerLabel}
                {#if config}<span class="cp-model">{providerModel}</span>{/if}
      </span>
        </div>
        <div class="cp-row">
            <span class="cp-label">Messages</span>
            <span class="cp-value {atMessageLimit ? 'at-limit' : ''}">{messages.length} / {maxMessages}</span>
        </div>
        <div class="cp-row">
            <span class="cp-label">Estimated tokens</span>
            <span class="cp-value {overTokens ? 'over-budget' : ''}">{tokenCount} / {maxTokens}</span>
        </div>
        <div class="cp-note">Messages beyond the token budget are dropped oldest-first when sent.</div>
    </div>
{/if}

<style>
    .context-panel {
        background: var(--panel-2);
        border: 2px solid var(--line-3);
        border-top: none;
        padding: 0.7rem 1.5rem;
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
    }

    .cp-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        font-size: 0.78rem;
    }

    .cp-label {
        color: var(--ink-4);
        text-transform: uppercase;
        letter-spacing: 0.05em;
        font-size: 0.68rem;
        font-weight: 600;
        font-family: var(--font-display), sans-serif;
    }

    .cp-chip {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        color: var(--ink-2);
        background: var(--panel-3);
        border: 1px solid var(--line-3);
        padding: 0.2rem 0.5rem;
        max-width: 60%;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
    }

    .cp-model {
        color: var(--coral);
        font-family: var(--font-mono), monospace;
        font-size: 0.7rem;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .cp-value {
        color: var(--ink-2);
        font-family: var(--font-mono), monospace;
        font-size: 0.75rem;
    }

    .cp-value.at-limit {
        color: var(--warn);
    }

    .cp-value.over-budget {
        color: var(--danger);
    }

    .cp-note {
        font-size: 0.7rem;
        color: var(--ink-4);
        line-height: 1.4;
    }

    @media (max-width: 600px) {
        .context-panel {
            padding: 0.7rem 1rem;
        }
    }
</style>
