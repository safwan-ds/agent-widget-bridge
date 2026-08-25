<script lang="ts">
    import type {ProviderConfig} from '../lib/providers.ts';
    import {ApiError, fetchModels, getProvider, probeProviderCors, PROVIDERS, saveConfig} from '../lib/providers.ts';
    import {DEFAULT_MAX_MESSAGES, DEFAULT_MAX_TOKENS} from '../lib/session.ts';
    import {filteredModelOptions} from '../lib/providers/modelFilter.ts';
    import ModelSelect from './ProviderSettings/ModelSelect.svelte';
    import {
        DEMO_MODEL,
        DEMO_PROVIDER,
        getAvailableDemoProviders,
        getDemoApiKey,
        getDemoConfig,
        getDemoModel,
        isDemoConfig
    } from '../lib/demo.ts';

    interface Props {
        open: boolean;
        config: ProviderConfig | null;
        onClose: () => void;
        onSave: (cfg: ProviderConfig) => void;
        onAutoSave?: (cfg: ProviderConfig) => void;
    }

    let {open, config, onClose, onSave, onAutoSave}: Props = $props();

    let providerId = $state(PROVIDERS[0].id);
    let apiKey = $state('');
    let model = $state('');
    let showCustom = $state(false);
    let testing = $state(false);
    let testResult = $state('');
    let testOk = $state(false);
    let fetchedModels: string[] = $state([]);
    let modelFilter = $state('');
    let maxMessages = $state(DEFAULT_MAX_MESSAGES);
    let maxTokens = $state(DEFAULT_MAX_TOKENS);
    let modelDropdownOpen = $state(false);
    let wasOpen = $state(false);
    let useDemo = $state(false);
    let demoProviders = $derived(getAvailableDemoProviders());
    let demoAvailable = $derived(demoProviders.length > 0);
    let demoProviderId: string = $state(DEMO_PROVIDER);

    let provider = $derived.by(() => {
        try {
            return getProvider(providerId);
        } catch {
            return PROVIDERS[0];
        }
    });

    function keyFor(id: string): string {
        if (!config) return '';
        const fromMap = config.apiKeys?.[id];
        if (fromMap) return fromMap;
        if (config.providerId === id) return config.apiKey ?? '';
        return '';
    }

    let autoFetchGen = 0;

    async function autoFetch() {
        const key = apiKey.trim();
        if (!key) return;
        const gen = ++autoFetchGen;
        try {
            const list = await fetchModels(provider, key);
            if (gen !== autoFetchGen) return;
            fetchedModels = list;
            if (list.length > 0 && model && !list.includes(model)) model = list[0];
        } catch { /* user can retry */
        }
    }

    let cachedPersonal: { providerId: string; apiKey: string; model: string } | null = null;

    function syncDemoSelection() {
        const avail = getAvailableDemoProviders();
        if (avail.length === 0) return;
        if (!avail.some((p) => p.id === demoProviderId)) demoProviderId = avail[0].id;
        // keep providerId/model/apiKey in sync while demo is on, before persist
        providerId = demoProviderId;
        model = getDemoModel(demoProviderId);
        apiKey = getDemoApiKey(demoProviderId);
    }

    function handleDemoProviderChange(e: Event & { currentTarget: HTMLSelectElement }) {
        demoProviderId = e.currentTarget.value;
        if (!useDemo) return;
        syncDemoSelection();
        testResult = '';
        testOk = false;
        if (!getDemoApiKey(demoProviderId)) {
            testResult = `Demo key not available for ${demoProviderId}.`;
            testOk = false;
            return;
        }
        const demoCfg = getDemoConfig(config, demoProviderId);
        demoCfg.maxSessionMessages = Math.max(1, Number(maxMessages) || DEFAULT_MAX_MESSAGES);
        demoCfg.maxContextTokens = Math.max(1, Number(maxTokens) || DEFAULT_MAX_TOKENS);
        saveConfig(demoCfg);
        onAutoSave?.(demoCfg);
    }

    function handleDemoToggle() {
        // useDemo has already been updated via bind:checked before onchange fires
        const persist = (cfg: ProviderConfig) => {
            // write to localStorage so reload preserves it, and notify parent without closing modal
            saveConfig(cfg);
            onAutoSave?.(cfg);
        };
        if (useDemo) {
            cachedPersonal = {providerId, apiKey, model};
            // ensure demoProviderId reflects available choice
            if (config?.useDemo && getAvailableDemoProviders().some((p) => p.id === config.providerId)) {
                demoProviderId = config.providerId;
            } else {
                const avail = getAvailableDemoProviders();
                if (!avail.some((p) => p.id === demoProviderId)) demoProviderId = avail[0]?.id ?? DEMO_PROVIDER;
            }
            providerId = demoProviderId;
            model = getDemoModel(demoProviderId);
            apiKey = getDemoApiKey(demoProviderId);
            testResult = '';
            testOk = false;
            if (!getDemoApiKey(demoProviderId)) {
                testResult = `Demo key not available in this build (missing ${demoProviderId === 'groq' ? 'VITE_GROQ_API_KEY' : 'VITE_OPENROUTER_API_KEY'}).`;
                testOk = false;
            } else {
                const demoCfg = getDemoConfig(config, demoProviderId);
                demoCfg.maxSessionMessages = Math.max(1, Number(maxMessages) || DEFAULT_MAX_MESSAGES);
                demoCfg.maxContextTokens = Math.max(1, Number(maxTokens) || DEFAULT_MAX_TOKENS);
                persist(demoCfg);
            }
        } else {
            if (cachedPersonal) {
                providerId = cachedPersonal.providerId;
                apiKey = cachedPersonal.apiKey;
                model = cachedPersonal.model;
                cachedPersonal = null;
                if (apiKey.trim()) autoFetch();
                // persist the restored personal config immediately so reload keeps useDemo=false
                {
                    const apiKeys = {...(config?.apiKeys ?? {})};
                    if (apiKey.trim()) apiKeys[providerId] = apiKey.trim();
                    for (const p of getAvailableDemoProviders()) apiKeys[p.id] = apiKeys[p.id] ?? getDemoApiKey(p.id);
                    const cfg: ProviderConfig = {
                        providerId,
                        apiKey: apiKey.trim(),
                        model: model.trim(),
                        apiKeys,
                        maxSessionMessages: Math.max(1, Number(maxMessages) || DEFAULT_MAX_MESSAGES),
                        maxContextTokens: Math.max(1, Number(maxTokens) || DEFAULT_MAX_TOKENS),
                        useDemo: false,
                        demoPrev: undefined,
                    };
                    // only persist if we have a valid personal key/model or an existing config to revert to;
                    // otherwise clear demo flag but keep storage valid for reload
                    if (cfg.apiKey && cfg.model) persist(cfg);
                    else if (config?.demoPrev) {
                        const prev = config.demoPrev;
                        const prevKeys = {...(prev.apiKeys ?? config.apiKeys ?? {}), ...(cfg.apiKeys ?? {})};
                        persist({
                            providerId: prev.providerId,
                            apiKey: prev.apiKey,
                            model: prev.model,
                            apiKeys: prevKeys,
                            maxSessionMessages: cfg.maxSessionMessages,
                            maxContextTokens: cfg.maxContextTokens,
                            useDemo: false,
                            demoPrev: undefined,
                        });
                    } else if (config && !config.useDemo) {
                        persist({
                            ...config,
                            maxSessionMessages: cfg.maxSessionMessages,
                            maxContextTokens: cfg.maxContextTokens,
                            useDemo: false,
                            demoPrev: undefined
                        });
                    } else {
                        const fallbackCfg = cfg;
                        saveConfig(fallbackCfg);
                        onAutoSave?.(fallbackCfg);
                    }
                }
            } else if (config?.demoPrev) {
                providerId = config.demoPrev.providerId;
                apiKey = config.demoPrev.apiKey || keyFor(config.demoPrev.providerId) || '';
                model = config.demoPrev.model;
                if (apiKey.trim()) autoFetch();
                {
                    const prev = config.demoPrev;
                    const apiKeys = {...(prev.apiKeys ?? config.apiKeys ?? {}), ...(config.apiKeys ?? {})};
                    if (apiKey.trim()) apiKeys[providerId] = apiKey.trim();
                    for (const p of getAvailableDemoProviders()) apiKeys[p.id] = apiKeys[p.id] ?? getDemoApiKey(p.id);
                    persist({
                        providerId: prev.providerId,
                        apiKey: prev.apiKey,
                        model: prev.model,
                        apiKeys,
                        maxSessionMessages: Math.max(1, Number(maxMessages) || DEFAULT_MAX_MESSAGES),
                        maxContextTokens: Math.max(1, Number(maxTokens) || DEFAULT_MAX_TOKENS),
                        useDemo: false,
                        demoPrev: undefined,
                    });
                }
            } else if (config && !config.useDemo) {
                providerId = config.providerId;
                apiKey = keyFor(config.providerId);
                model = config.model;
                persist({
                    ...config,
                    maxSessionMessages: Math.max(1, Number(maxMessages) || DEFAULT_MAX_MESSAGES),
                    maxContextTokens: Math.max(1, Number(maxTokens) || DEFAULT_MAX_TOKENS),
                    useDemo: false,
                    demoPrev: undefined,
                });
            } else {
                // Fallback: try to find any non-demo key in apiKeys
                const keys = config?.apiKeys ?? {};
                const demoIds = new Set(getAvailableDemoProviders().map((p) => p.id));
                const nonDemoEntry = Object.entries(keys).find(([k, v]) => !demoIds.has(k) && v);
                if (nonDemoEntry) {
                    providerId = nonDemoEntry[0];
                    apiKey = nonDemoEntry[1];
                    // model unknown — keep current or clear
                    if (!model || model === DEMO_MODEL) model = '';
                    const apiKeys = {...(config?.apiKeys ?? {})};
                    for (const p of getAvailableDemoProviders()) apiKeys[p.id] = apiKeys[p.id] ?? getDemoApiKey(p.id);
                    {
                        const cfg = {
                            providerId,
                            apiKey,
                            model,
                            apiKeys,
                            maxSessionMessages: Math.max(1, Number(maxMessages) || DEFAULT_MAX_MESSAGES),
                            maxContextTokens: Math.max(1, Number(maxTokens) || DEFAULT_MAX_TOKENS),
                            useDemo: false,
                            demoPrev: undefined,
                        };
                        saveConfig(cfg);
                        onAutoSave?.(cfg);
                    }
                } else if (!apiKey || getAvailableDemoProviders().some((p) => apiKey === getDemoApiKey(p.id))) {
                    // No personal key saved yet — clear demo values so the form is editable
                    apiKey = '';
                    if (model === DEMO_MODEL) model = '';
                    // persist the cleared demo-off state so reload doesn't revert to demo
                    const apiKeys = {...(config?.apiKeys ?? {})};
                    for (const p of getAvailableDemoProviders()) apiKeys[p.id] = getDemoApiKey(p.id);
                    {
                        const cfg = {
                            providerId: providerId || config?.demoPrev?.providerId || PROVIDERS[0].id,
                            apiKey: '',
                            model: '',
                            apiKeys,
                            maxSessionMessages: Math.max(1, Number(maxMessages) || DEFAULT_MAX_MESSAGES),
                            maxContextTokens: Math.max(1, Number(maxTokens) || DEFAULT_MAX_TOKENS),
                            useDemo: false,
                            demoPrev: undefined,
                        };
                        saveConfig(cfg);
                        onAutoSave?.(cfg);
                    }
                }
            }
            testResult = '';
            testOk = false;
        }
    }

    $effect(() => {
        if (open && !wasOpen) {
            wasOpen = true;
            const isDemo = isDemoConfig(config);
            useDemo = isDemo;
            cachedPersonal = null;
            if (config) {
                if (isDemo) {
                    demoProviderId = getAvailableDemoProviders().some((p) => p.id === config.providerId) ? config.providerId : (getAvailableDemoProviders()[0]?.id ?? DEMO_PROVIDER);
                    providerId = demoProviderId;
                    model = getDemoModel(demoProviderId);
                    apiKey = getDemoApiKey(demoProviderId);
                } else {
                    providerId = config.providerId;
                    apiKey = keyFor(config.providerId);
                    model = config.model;
                    // init demo selector to first available for next toggle
                    demoProviderId = getAvailableDemoProviders()[0]?.id ?? DEMO_PROVIDER;
                }
                maxMessages = config.maxSessionMessages ?? DEFAULT_MAX_MESSAGES;
                maxTokens = config.maxContextTokens ?? DEFAULT_MAX_TOKENS;
                if (!isDemo) void autoFetch();
            }
            fetchedModels = [];
            modelFilter = '';
            showCustom = false;
            testResult = '';
            modelDropdownOpen = false;
        } else if (!open) {
            wasOpen = false;
            cachedPersonal = null;
            autoFetchGen++;
        }
    });

    function pickProvider(e: Event & { currentTarget: HTMLSelectElement }) {
        const id = e.currentTarget.value;
        providerId = id;
        apiKey = keyFor(id);
        model = '';
        fetchedModels = [];
        modelFilter = '';
        showCustom = false;
        testResult = '';
        modelDropdownOpen = false;
        autoFetch();
    }

    function pickModel(m: string) {
        if (m === '__custom__') {
            showCustom = true;
            model = '';
        } else model = m;
        modelDropdownOpen = false;
        modelFilter = '';
    }

    async function refreshModels() {
        if (!apiKey.trim()) {
            testResult = 'Enter an API key first.';
            return;
        }
        testing = true;
        testResult = '';
        testOk = false;
        try {
            const list = await fetchModels(provider, apiKey.trim());
            fetchedModels = list;
            if (model === '__custom__' || !model || !list.includes(model)) model = list[0] ?? '';
            testResult = list.length > 0 ? `Loaded ${list.length} models.` : 'No models returned.';
            testOk = true;
        } catch (err) {
            testResult = err instanceof ApiError ? `HTTP ${err.status}: ${err.detail ?? err.message}` : err instanceof Error ? err.message : String(err);
            testOk = false;
        } finally {
            testing = false;
        }
    }

    async function testConnection() {
        testResult = '';
        testOk = false;
        if (useDemo) {
            // demo probe uses baked key + demo model
            testing = true;
            try {
                const prov = getProvider(demoProviderId);
                const probe = await probeProviderCors(prov);
                if (!probe.ok) {
                    testResult = `Cannot reach ${prov.label} from the browser right now.`;
                    return;
                }
                const list = await fetchModels(prov, getDemoApiKey(demoProviderId));
                testResult = `Demo ready. ${list.length} models available on ${prov.label}.`;
                testOk = true;
            } catch (err) {
                testResult = err instanceof Error ? err.message : String(err);
                testOk = false;
            } finally {
                testing = false;
            }
            return;
        }
        if (!apiKey.trim()) {
            testResult = 'Enter an API key first.';
            return;
        }
        testing = true;
        try {
            const probe = await probeProviderCors(provider);
            if (!probe.ok) {
                testResult = provider.browserBlocked ? `${provider.label} blocks browser calls from its own servers. Use OpenAI, Groq, OpenRouter, or Anthropic instead.` : `Cannot reach ${provider.label} from the browser right now.`;
                return;
            }
            const list = await fetchModels(provider, apiKey.trim());
            fetchedModels = list;
            if (model === '__custom__' || !model || !list.includes(model)) model = list[0] ?? '';
            testResult = `Connected. ${list.length} models available.`;
            testOk = true;
        } catch (err) {
            testResult = err instanceof Error ? err.message : String(err);
            testOk = false;
        } finally {
            testing = false;
        }
    }

    function save() {
        if (useDemo && demoAvailable) {
            const demoCfg = getDemoConfig(config, demoProviderId);
            demoCfg.maxSessionMessages = Math.max(1, Number(maxMessages) || DEFAULT_MAX_MESSAGES);
            demoCfg.maxContextTokens = Math.max(1, Number(maxTokens) || DEFAULT_MAX_TOKENS);
            onSave(demoCfg);
            return;
        }
        if (!providerId || !apiKey.trim() || !model.trim()) {
            testResult = 'Provider, API key, and model are all required.';
            testOk = false;
            return;
        }
        const apiKeys = {...(config?.apiKeys ?? {}), [providerId]: apiKey.trim()};
        // preserve demo key and demoPrev handling
        for (const p of getAvailableDemoProviders()) apiKeys[p.id] = apiKeys[p.id] ?? getDemoApiKey(p.id);
        // when leaving demo, keep apiKeys but clear demoPrev/useDemo
        onSave({
            providerId,
            apiKey: apiKey.trim(),
            model: model.trim(),
            apiKeys,
            maxSessionMessages: Math.max(1, Number(maxMessages) || DEFAULT_MAX_MESSAGES),
            maxContextTokens: Math.max(1, Number(maxTokens) || DEFAULT_MAX_TOKENS),
            useDemo: false,
            demoPrev: undefined
        });
    }

    function onFilterKeydown(e: KeyboardEvent) {
        if (e.key === 'Escape') {
            modelDropdownOpen = false;
            modelFilter = '';
        } else if (e.key === 'Enter') {
            const opts = filteredModelOptions(model, fetchedModels, modelFilter);
            if (opts.length === 1) pickModel(opts[0]); else if (opts.length === 0) pickModel('__custom__');
        }
    }

    function closeDropdown(e: MouseEvent) {
        const target = e.target;
        if (target instanceof HTMLElement && !target.closest('.model-select')) modelDropdownOpen = false;
    }
</script>

{#if open}
    <div class="overlay" role="presentation"
         onclick={(e) => { if (e.target === e.currentTarget) onClose(); closeDropdown(e); }}>
        <div class="modal" role="dialog" aria-modal="true" aria-label="Provider settings" tabindex="-1">
            <h2>Connect an LLM provider</h2>
            <p class="hint">This app runs entirely in your browser. Each provider keeps its own API key — stored only in
                this browser (localStorage) and sent directly to that provider.</p>

            {#if demoAvailable}
                <div class="field demo-toggle">
                    <label class="demo-toggle-row">
                        <input type="checkbox" bind:checked={useDemo} onchange={handleDemoToggle}/>
                        Use demo
                    </label>
                    {#if useDemo}
                        <label class="field" style="margin-top:0.5rem">
                            <span>Demo provider</span>
                            <select value={demoProviderId} onchange={handleDemoProviderChange}>
                                {#each demoProviders as p (p.id)}
                                    <option value={p.id}>{p.label}</option>
                                {/each}
                            </select>
                        </label>
                        <span class="demo-hint">Groq uses {getDemoModel('groq')}
                            · OpenRouter uses {getDemoModel('openrouter')}</span>
                    {:else}
                        <span class="demo-hint">Switch on to chat without your own key. Switch off to use your saved API key.</span>
                    {/if}
                </div>
            {/if}

            {#if !useDemo}
                <fieldset class="provider-fields">
                    <label class="field">
                        <span>Provider</span>
                        <select bind:value={providerId} onchange={pickProvider}>
                            {#each PROVIDERS as p (p.id)}
                                <option value={p.id}>{p.label}</option>
                            {/each}
                        </select>
                    </label>

                    {#if provider.usageNotes}
                        <div class="note">{provider.usageNotes}</div>
                    {/if}

                    <label class="field">
                        <span>API key</span>
                        <input type="password" bind:value={apiKey} placeholder="sk-..."/>
                    </label>

                    <div class="field">
                        <span>Model</span>
                        {#if showCustom}
                            <div class="model-row">
                                <input type="text" bind:value={model} placeholder="Custom model id…"/>
                                <button type="button" class="inline-btn"
                                        onclick={(e) => { e.stopPropagation(); showCustom = false; }}>← Choose from list
                                </button>
                            </div>
                        {:else}
                            <div class="model-row">
                                <ModelSelect bind:model bind:filter={modelFilter} bind:open={modelDropdownOpen}
                                             fetchedModels={fetchedModels} onPick={pickModel}
                                             onFilterKeydown={onFilterKeydown}/>
                                <button type="button" class="inline-btn"
                                        onclick={(e) => { e.stopPropagation(); refreshModels(); }}
                                        disabled={testing}>{testing ? 'Loading…' : '↻ Refresh'}</button>
                            </div>
                        {/if}
                    </div>
                </fieldset>
            {/if}

            <label class="field">
                <span>Max messages per session</span>
                <input type="number" bind:value={maxMessages} min="1"/>
            </label>

            <label class="field">
                <span>Max context tokens</span>
                <input type="number" bind:value={maxTokens} min="1"/>
            </label>

            {#if testResult}
                <div class="test-result {testOk ? 'ok' : 'bad'}">{testResult}</div>
            {/if}

            <div class="actions">
                <button class="secondary" onclick={testConnection}
                        disabled={testing}>{testing ? 'Testing...' : 'Test connection'}</button>
                <button onclick={save}>Save &amp; start chatting</button>
            </div>
        </div>
    </div>
{/if}

<style>
    .overlay {
        position: fixed;
        inset: 0;
        background: var(--overlay-bg);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 100;
        overflow-y: auto;
        padding: 1rem;
        -webkit-overflow-scrolling: touch;
    }

    .modal {
        background: var(--panel);
        border: 2px solid var(--line-3);
        padding: 1.5rem;
        width: min(480px, calc(100vw - 2rem));
        max-height: 85dvh;
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
        display: flex;
        flex-direction: column;
        gap: 0.9rem;
        margin: auto;
    }

    .modal h2 {
        font-size: 1.1rem;
        color: var(--ink);
        font-family: var(--font-display), sans-serif;
        letter-spacing: -0.01em;
    }

    .hint {
        font-size: 0.8rem;
        color: var(--ink-3);
        line-height: 1.4;
    }

    .field {
        display: flex;
        flex-direction: column;
        gap: 0.3rem;
    }

    .field > span {
        font-size: 0.72rem;
        font-weight: 600;
        color: var(--ink-3);
        text-transform: uppercase;
        letter-spacing: 0.05em;
        font-family: var(--font-display), sans-serif;
    }

    .field > input, .field > select {
        background: var(--bg);
        border: 2px solid var(--line-3);
        padding: 0.5rem 0.7rem;
        color: var(--ink-2);
        font-size: 0.85rem;
        font-family: var(--font-body), sans-serif;
        outline: none;
    }

    .field > input:focus, .field > select:focus {
        border-color: var(--crimson);
    }

    .field > input:focus-visible, .field > select:focus-visible {
        outline: 1px solid var(--crimson);
        outline-offset: 2px;
    }

    .note {
        font-size: 0.75rem;
        color: var(--warn-text);
        background: var(--warn-note-bg);
        border: 1px solid var(--warn-note-border);
        padding: 0.5rem 0.65rem;
        line-height: 1.4;
    }

    .demo-toggle {
        background: var(--demo-toggle-bg);
        border: 1px solid var(--line-3);
        padding: 0.55rem 0.65rem;
    }

    .demo-toggle-row {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        text-transform: none;
        letter-spacing: 0;
        font-size: 0.8rem;
        color: var(--ink-2);
        cursor: pointer;
    }

    .demo-toggle-row input {
        accent-color: var(--crimson);
    }

    .demo-hint {
        font-size: 0.7rem;
        color: var(--ink-3);
        text-transform: none;
        letter-spacing: 0;
        font-weight: 400;
        margin-top: 0.2rem;
    }

    .provider-fields {
        border: none;
        padding: 0;
        margin: 0;
        display: flex;
        flex-direction: column;
        gap: 0.9rem;
    }

    .provider-fields:disabled {
        opacity: 0.55;
    }

    .model-row {
        display: flex;
        align-items: stretch;
        gap: 0.5rem;
        flex-wrap: wrap;
    }

    .model-row :global(.model-select) {
        flex: 1;
        min-width: 0;
    }

    .model-row > input[type="text"] {
        flex: 1;
        min-width: 0;
        background: var(--bg);
        border: 2px solid var(--line-3);
        padding: 0.5rem 0.7rem;
        color: var(--ink-2);
        font-size: 0.85rem;
        font-family: var(--font-body), sans-serif;
        outline: none;
    }

    .model-row > input[type="text"]:focus {
        border-color: var(--crimson);
    }

    .model-row > input[type="text"]:focus-visible {
        outline: 1px solid var(--crimson);
        outline-offset: 2px;
    }

    .inline-btn {
        flex-shrink: 0;
        align-self: stretch;
        display: inline-flex;
        align-items: center;
        white-space: nowrap;
        background: transparent;
        color: var(--coral);
        border: 1px solid var(--line-3);
        padding: 0.35rem 0.7rem;
        font-size: 0.75rem;
        font-weight: 600;
        font-family: var(--font-body), sans-serif;
        cursor: pointer;
        transition: border-color 0.15s, color 0.15s;
    }

    .inline-btn:hover:not(:disabled) {
        border-color: var(--crimson);
        color: var(--crimson);
    }

    .inline-btn:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    .test-result {
        font-size: 0.8rem;
        padding: 0.5rem 0.65rem;
        line-height: 1.4;
        border: 1px solid;
    }

    .test-result.ok {
        color: var(--test-ok-text);
        background: var(--test-ok-bg);
        border-color: var(--test-ok-border);
    }

    .test-result.bad {
        color: var(--test-bad-text);
        background: var(--test-bad-bg);
        border-color: var(--test-bad-border);
    }

    .actions {
        display: flex;
        gap: 0.6rem;
        justify-content: flex-end;
        flex-wrap: wrap;
        margin-top: 0.25rem;
    }

    .actions button {
        background: var(--crimson);
        color: var(--crimson-fg);
        border: none;
        padding: 0.55rem 1rem;
        font-weight: 700;
        font-family: var(--font-display), sans-serif;
        font-size: 0.85rem;
        cursor: pointer;
        transition: background 0.15s;
    }

    .actions button:hover {
        background: var(--crimson-deep);
    }

    .actions button:focus-visible {
        outline: 1px solid var(--crimson);
        outline-offset: 2px;
    }

    .inline-btn:focus-visible {
        outline: 1px solid var(--crimson);
        outline-offset: 2px;
    }

    .actions button.secondary {
        background: var(--panel-2);
        color: var(--ink-2);
        border: 1px solid var(--line-3);
        font-family: var(--font-body), sans-serif;
        font-weight: 600;
    }

    .actions button:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }

    @media (max-width: 600px) {
        .modal {
            padding: 1rem;
            width: calc(100vw - 1rem);
            max-height: 90dvh;
        }

        .field > input, .field > select {
            font-size: 16px;
            padding: 0.6rem 0.7rem;
            min-height: 44px;
        }

        .model-row > input[type="text"] {
            font-size: 16px;
            min-height: 44px;
        }

        .inline-btn {
            min-height: 44px;
            padding: 0.5rem 0.8rem;
        }

        .actions button {
            min-height: 44px;
            flex: 1 1 140px;
        }
    }

    @media (max-height: 600px) {
        .overlay {
            align-items: flex-start;
            padding-top: 0.75rem;
        }
    }
</style>
