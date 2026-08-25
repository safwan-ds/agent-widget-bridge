<script lang="ts">
    import type {ChatMessage} from '../lib/types.ts';

    interface Props {
        messages: ChatMessage[];
        maxMessages: number;
        atMessageLimit: boolean;
        show: boolean;
        overridden: boolean;
        onNewSession: () => void;
        onContinue: () => void;
    }

    let {messages, maxMessages, atMessageLimit, show, overridden, onNewSession, onContinue}: Props = $props();
</script>

{#if show && !overridden}
    <div class="limit-notice" role="alert">
        <div class="limit-notice-heading">Session limit reached — start a new session to keep replies fast and cheap.
        </div>
        <div class="limit-notice-context">
            {#if atMessageLimit}Messages: {messages.length} / {maxMessages}{:else}Older context is dropped to fit the
                token budget.
            {/if}
        </div>
        <div class="limit-notice-warning">
            You're using your own API key — continuing consumes your tokens/credits. Beyond the token limit, earlier
            messages are dropped from context.
        </div>
        <div class="limit-notice-actions">
            <button class="limit-notice-btn" onclick={onNewSession}>New session</button>
            <button class="limit-notice-btn primary" onclick={onContinue}>Continue anyway</button>
        </div>
    </div>
{:else if overridden}
    <div class="limit-overridden">Session limits overridden — older context is dropped to fit the token budget.</div>
{/if}

<style>
    .limit-notice {
        display: flex;
        flex-direction: column;
        gap: 0.4rem;
        background: var(--panel-2);
        border: 2px solid var(--warn);
        border-bottom: 2px solid var(--warn);
        padding: 0.75rem 1.5rem;
    }

    .limit-notice-heading {
        font-family: var(--font-display), sans-serif;
        font-size: 0.85rem;
        font-weight: 700;
        color: var(--ink);
    }

    .limit-notice-context {
        font-size: 0.8rem;
        color: var(--warn);
    }

    .limit-notice-warning {
        font-size: 0.78rem;
        color: var(--ink-3);
        line-height: 1.4;
    }

    .limit-notice-actions {
        display: flex;
        gap: 0.5rem;
        flex-wrap: wrap;
    }

    .limit-notice-btn {
        background: var(--panel-3);
        color: var(--ink-2);
        border: 1px solid var(--line-3);
        padding: 0.35rem 0.8rem;
        font-family: var(--font-display), sans-serif;
        font-size: 0.75rem;
        font-weight: 600;
        cursor: pointer;
        touch-action: manipulation;
    }

    .limit-notice-btn:hover {
        border-color: var(--crimson);
        color: var(--ink);
    }

    .limit-notice-btn.primary {
        background: var(--crimson);
        color: var(--crimson-fg);
        border: none;
    }

    .limit-notice-btn.primary:hover {
        background: var(--crimson-deep);
    }

    .limit-overridden {
        background: var(--panel-2);
        border-bottom: 2px solid var(--warn);
        padding: 0.45rem 1.5rem;
        font-size: 0.78rem;
        color: var(--warn);
    }

    @media (max-width: 600px) {
        .limit-notice {
            padding: 0.75rem 1rem;
        }

        .limit-overridden {
            padding: 0.45rem 1rem;
        }

        .limit-notice-btn {
            min-height: 44px;
            padding: 0.45rem 0.7rem;
        }
    }
</style>
