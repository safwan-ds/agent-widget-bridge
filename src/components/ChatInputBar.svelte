<script lang="ts">
    interface Props {
        value: string;
        loading: boolean;
        disabled?: boolean;
        onSend: () => void;
        onKeydown: (e: KeyboardEvent) => void;
    }

    let {value = $bindable(''), loading, disabled = false, onSend, onKeydown}: Props = $props();
</script>

<div class="input-bar">
  <textarea
          bind:value
          onkeydown={onKeydown}
          placeholder="Ask to generate images, panels, or UI…"
          aria-label="Message"
          rows="1"
          disabled={loading}
  ></textarea>
    <button onclick={onSend} disabled={loading || !value.trim() || disabled} aria-label="Send message">
        {#if loading}<span class="spinner" role="status" aria-label="Sending"></span>{:else}Send{/if}
    </button>
</div>

<style>
    .input-bar {
        display: flex;
        gap: 0.5rem;
        padding: 0.9rem 1.5rem calc(0.9rem + env(safe-area-inset-bottom, 0px));
        background: var(--panel);
        border-top: 2px solid var(--crimson);
    }

    .input-bar textarea {
        flex: 1;
        min-height: 44px;
        max-height: 120px;
        background: var(--bg);
        border: 2px solid var(--line-3);
        padding: 0.7rem 0.9rem;
        color: var(--ink-2);
        font-family: var(--font-body), sans-serif;
        font-size: 0.9rem;
        resize: none;
        outline: none;
        transition: border-color 0.15s;
    }

    .input-bar textarea:focus {
        border-color: var(--crimson);
    }

    .input-bar textarea:focus-visible {
        outline: 1px solid var(--crimson);
        outline-offset: 2px;
    }

    .input-bar button:focus-visible {
        outline: 1px solid var(--crimson);
        outline-offset: 2px;
    }

    .input-bar textarea::placeholder {
        color: var(--ink-4);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .input-bar button {
        background: var(--crimson);
        color: var(--crimson-fg);
        border: none;
        padding: 0 1.5rem;
        font-family: var(--font-display), sans-serif;
        font-weight: 700;
        font-size: 0.85rem;
        cursor: pointer;
        transition: background 0.15s;
        min-width: 80px;
        min-height: 44px;
        align-self: flex-end;
    }

    .input-bar button:hover:not(:disabled) {
        background: var(--crimson-deep);
    }

    .input-bar button:disabled {
        opacity: 0.45;
        cursor: not-allowed;
    }

    .spinner {
        display: inline-block;
        width: 12px;
        height: 12px;
        border: 3px solid var(--crimson-fg);
        border-left-color: transparent;
        animation: spin 0.55s steps(6) infinite;
    }

    @keyframes spin {
        to {
            transform: rotate(360deg);
        }
    }

    @media (max-width: 600px) {
        .input-bar {
            padding: 0.75rem 1rem calc(0.75rem + env(safe-area-inset-bottom, 0px));
        }

        .input-bar textarea {
            font-size: 16px;
            min-height: 44px;
        }

        .input-bar button {
            min-height: 44px;
            padding: 0 1rem;
            min-width: 72px;
        }
    }
</style>
