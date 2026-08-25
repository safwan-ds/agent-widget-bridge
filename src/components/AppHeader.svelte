<script lang="ts">
    import type {ProviderConfig} from '../lib/providers.ts';
    import {getProvider} from '../lib/providers.ts';

    interface Props {
        config: ProviderConfig | null;
        onToggleContext: () => void;
        onNewSession: () => void;
        onOpenSettings: () => void;
    }

    let {config, onToggleContext, onNewSession, onOpenSettings}: Props = $props();

    function providerLabel(id: string): string {
        try {
            return getProvider(id).label;
        } catch {
            return id;
        }
    }
</script>

<header class="header">
    <div class="header-inner">
        <h1>Agent Widget Bridge</h1>
        <span class="badge">AI Chat Interface</span>
        {#if config}
      <span class="provider-chip" title="Connected provider">
        <span class="dot"></span>
          {providerLabel(config.providerId)} · {config.model}
      </span>
        {:else}
      <span class="provider-chip warn" title="No provider configured">
        <span class="dot warn-dot"></span>
        Not connected
      </span>
        {/if}
        <div class="header-actions">
            <button class="settings-btn" onclick={onToggleContext}>Context</button>
            <button class="settings-btn" onclick={onNewSession}>New session</button>
            <button class="settings-btn" onclick={onOpenSettings}>Settings</button>
        </div>
    </div>
</header>

<style>
    .header {
        background: var(--panel);
        border-bottom: 1px solid var(--line);
        padding: 0.75rem 1.5rem;
    }

    .header-inner {
        display: flex;
        align-items: center;
        gap: 0.75rem;
        flex-wrap: wrap;
        min-width: 0;
    }

    .header h1 {
        font-family: var(--font-display), sans-serif;
        font-size: 1.05rem;
        font-weight: 700;
        color: var(--ink);
        letter-spacing: -0.01em;
    }

    .badge {
        font-family: var(--font-display), sans-serif;
        font-size: 0.62rem;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        background: var(--crimson);
        color: var(--crimson-fg);
        padding: 0.18rem 0.5rem;
    }

    .provider-chip {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        font-size: 0.72rem;
        color: var(--ink-3);
        background: var(--panel-2);
        border: 1px solid var(--line-3);
        padding: 0.28rem 0.6rem;
        max-width: clamp(120px, 40vw, 300px);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        min-width: 0;
        flex-shrink: 1;
    }

    .provider-chip .dot {
        width: 7px;
        height: 7px;
        background: var(--ok);
        flex: none;
    }

    .provider-chip.warn {
        color: var(--ink-2);
    }

    .provider-chip.warn .dot {
        background: var(--warn);
    }

    .header-actions {
        margin-left: auto;
        display: flex;
        gap: 0.5rem;
        flex-wrap: wrap;
        min-width: 0;
    }

    .settings-btn {
        background: var(--panel-2);
        color: var(--ink-2);
        border: 1px solid var(--line-3);
        padding: 0.35rem 0.8rem;
        font-family: var(--font-display), sans-serif;
        font-size: 0.76rem;
        font-weight: 500;
        cursor: pointer;
    }

    .settings-btn:hover {
        border-color: var(--crimson);
        color: var(--ink);
    }

    .settings-btn:focus-visible {
        outline: 1px solid var(--crimson);
        outline-offset: 2px;
    }

    @media (max-width: 600px) {
        .header {
            padding: 0.75rem 1rem;
        }

        .badge {
            display: none;
        }

        .header h1 {
            font-size: 0.95rem;
        }

        .provider-chip {
            max-width: min(42vw, 160px);
            font-size: 0.68rem;
            padding: 0.22rem 0.45rem;
        }

        .settings-btn {
            min-height: 44px;
            padding: 0.45rem 0.7rem;
            font-size: 0.72rem;
        }
    }

    @media (max-width: 380px) {
        .header-inner {
            gap: 0.5rem;
        }

        .provider-chip {
            max-width: 100%;
            flex-basis: 100%;
            order: 10;
        }

        .header-actions {
            gap: 0.4rem;
        }
    }
</style>
