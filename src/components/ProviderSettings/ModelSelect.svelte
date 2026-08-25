<script lang="ts">
    import {filteredModelOptions} from '../../lib/providers/modelFilter.ts';

    interface Props {
        model: string;
        fetchedModels: string[];
        filter: string;
        open: boolean;
        onPick: (m: string) => void;
        onFilterKeydown: (e: KeyboardEvent) => void;
    }

    let {
        model = $bindable(''),
        fetchedModels,
        filter = $bindable(''),
        open = $bindable(false),
        onPick,
        onFilterKeydown
    }: Props = $props();
    let opts = $derived(filteredModelOptions(model, fetchedModels, filter));
</script>

<div class="model-select">
    <div class="select-trigger" role="combobox" aria-expanded={open} aria-controls="model-list" tabindex="0"
         onclick={() => (open = !open)}
         onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open = !open; } }}>
        <span class="select-value">{model || 'Select a model…'}</span>
        <span class="select-arrow">{open ? '▲' : '▼'}</span>
    </div>
    {#if open}
        <div class="select-dropdown">
            <input type="text" class="select-filter" bind:value={filter} placeholder="Search models…"
                   autocomplete="off" spellcheck="false" onkeydown={onFilterKeydown}
                   onclick={(e) => e.stopPropagation()}/>
            <div class="select-options" id="model-list" role="listbox">
                {#each opts as m (m)}
                    <button type="button" class="select-option" class:active={m === model}
                            onclick={() => onPick(m)}>{m}</button>
                {/each}
                {#if opts.length === 0}
                    <button type="button" class="select-option" onclick={() => onPick('__custom__')}>Other model…
                    </button>
                {/if}
                <button type="button" class="select-option custom" onclick={() => onPick('__custom__')}>Other model…
                </button>
            </div>
        </div>
    {/if}
</div>

<style>
    .model-select {
        position: relative;
    }

    .select-trigger {
        display: flex;
        align-items: center;
        justify-content: space-between;
        background: var(--bg);
        border: 2px solid var(--line-3);
        padding: 0.5rem 0.7rem;
        min-height: 44px;
        cursor: pointer;
        user-select: none;
        transition: border-color 0.15s;
        box-sizing: border-box;
    }

    .select-trigger:hover, .select-trigger:focus-within {
        border-color: var(--crimson);
    }

    .select-value {
        color: var(--ink-2);
        font-size: 0.85rem;
        font-family: var(--font-body), sans-serif;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        flex: 1;
        min-width: 0;
    }

    .select-arrow {
        color: var(--ink-4);
        font-size: 0.7rem;
        margin-left: 0.5rem;
        flex-shrink: 0;
    }

    .select-dropdown {
        position: absolute;
        top: 100%;
        left: 0;
        right: 0;
        margin-top: 2px;
        background: var(--bg);
        border: 2px solid var(--line-3);
        z-index: 10;
        display: flex;
        flex-direction: column;
        max-height: min(260px, 50dvh);
    }

    .select-filter {
        border: none;
        border-bottom: 1px solid var(--line-3);
        padding: 0.5rem 0.7rem;
        background: transparent;
        color: var(--ink-2);
        font-size: 0.85rem;
        font-family: var(--font-body), sans-serif;
        outline: none;
        flex-shrink: 0;
    }

    .select-filter::placeholder {
        color: var(--ink-4);
    }

    .select-options {
        overflow-y: auto;
        flex: 1;
        min-height: 0;
    }

    .select-option {
        display: block;
        width: 100%;
        text-align: left;
        border: none;
        background: transparent;
        padding: 0.45rem 0.7rem;
        min-height: 44px;
        color: var(--ink-2);
        font-size: 0.82rem;
        font-family: var(--font-body), sans-serif;
        cursor: pointer;
        transition: background 0.1s;
    }

    .select-option:hover {
        background: var(--line-3);
    }

    .select-option.active {
        color: var(--crimson);
        font-weight: 600;
    }

    .select-option.custom {
        border-top: 1px solid var(--line-3);
        color: var(--ink-4);
        font-style: italic;
    }

    @media (max-width: 600px) {
        .select-value {
            font-size: 16px;
        }

        .select-filter {
            font-size: 16px;
            min-height: 44px;
        }
    }
</style>
