<!--suppress CssOverwrittenProperties -->
<script lang="ts">
    import ChatPanel from './components/ChatPanel.svelte';
    import ContextPanel from './components/ContextPanel.svelte';
    import ProviderSettings from './components/ProviderSettings.svelte';
    import AppHeader from './components/AppHeader.svelte';
    import ChatInputBar from './components/ChatInputBar.svelte';
    import SessionLimitNotice from './components/SessionLimitNotice.svelte';
    import type {ChatMessageIn, ProviderConfig} from './lib/providers.ts';
    import {
        ApiError,
        getProvider,
        getProviderApiKey,
        loadConfig,
        probeProviderCors,
        saveConfig,
        sendChat,
        sendChatStream
    } from './lib/providers.ts';
    import {getSessionLimits, sessionAtMessageLimit, sessionOverTokenBudget} from './lib/session.ts';
    import {buildSystemPrompt} from './lib/prompt.ts';
    import {resolveWithCorrection} from './lib/correction.ts';
    import {prepareHistory} from './lib/history.ts';
    import type {ChatMessage} from './lib/types.ts';
    import {WELCOME} from './WelcomeMessage.ts';
    import {isDemoConfig} from './lib/demo.ts';

    let messages: ChatMessage[] = $state([
        {id: 1, role: 'assistant', content: WELCOME, timestamp: new Date()},
    ]);

    let inputText: string = $state('');
    let loading: boolean = $state(false);
    let streamingId: number | null = $state(null);
    let config: ProviderConfig | null = $state(loadConfig());
    let settingsOpen: boolean = $state(false);
    let contextOpen: boolean = $state(false);
    let limitOverridden: boolean = $state(false);
    let showLimitNotice: boolean = $state(false);

    let limits = $derived(getSessionLimits(config));
    let atMessageLimit = $derived(sessionAtMessageLimit(messages, limits.maxMessages));
    let isDemo = $derived(isDemoConfig(config));

    $effect(() => {
        if (!config) settingsOpen = true;
    });

    let probeCache: Record<string, boolean> = $state({});
    let nextMessageId: number = $state(2);

    function pushMessage(role: 'user' | 'assistant', content: string): number {
        const id = nextMessageId++;
        messages = [...messages, {id, role, content, timestamp: new Date()}];
        return id;
    }

    function updateMessage(id: number, content: string): void {
        messages = messages.map((m) => (m.id === id ? {...m, content} : m));
    }

    function buildHistory(): ChatMessageIn[] {
        return prepareHistory(messages.filter((m) => m.content.trim().length > 0), getSessionLimits(config).maxTokens);
    }

    async function ensureProbeOk(providerId: string): Promise<boolean> {
        if (probeCache[providerId] !== undefined) return probeCache[providerId];
        let provider: ReturnType<typeof getProvider>;
        try {
            provider = getProvider(providerId);
        } catch {
            pushMessage('assistant', `## Unknown provider "${providerId}"\n\n<widget type="alert" variant="danger">\nUnknown provider "${providerId}". Please pick OpenAI, Groq, OpenRouter, or Anthropic in Settings.\n</widget>`);
            settingsOpen = true;
            return false;
        }
        const apiKey = config ? getProviderApiKey(config, providerId) : '';
        const probe = await probeProviderCors(provider, apiKey);
        probeCache[providerId] = probe.ok;
        return probe.ok;
    }

    /** Probe, stream tokens into the assistant message, then self-correct. */
    async function streamResponse(
        provider: ReturnType<typeof getProvider>,
        cfg: ProviderConfig,
        history: ChatMessageIn[],
        streamId: number,
    ): Promise<void> {
        const directOk = await ensureProbeOk(provider.id);
        if (!directOk) {
            const reason = provider.browserBlocked
                ? `**${provider.label}** blocks browser calls from its own servers${provider.docsUrl ? ` — see ${provider.docsUrl}` : ''}.`
                : `The **${provider.label}** endpoint does not allow direct browser requests right now.`;
            pushMessage('assistant', `## Browser call blocked\n\n${reason}\n\n<widget type="alert" variant="warning">\nPick another provider from Settings that supports browser requests (OpenAI, Groq, OpenRouter, Anthropic).\n</widget>`);
            return;
        }
        let acc = '';
        const full = await sendChatStream(provider, getProviderApiKey(cfg, provider.id), cfg.model, history, {
            system: buildSystemPrompt(),
            onDelta: (t) => {
                acc += t;
                updateMessage(streamId, acc);
            },
        });
        if (!full) {
            updateMessage(streamId, `## Error\n\n<widget type="alert" variant="danger">\nNo response received from ${provider.label}.\n</widget>`);
            return;
        }
        const baseSys = buildSystemPrompt();
        try {
            const res = await resolveWithCorrection(
                full,
                (correctionSys) =>
                    sendChat(provider, getProviderApiKey(cfg, provider.id), cfg.model, history, {
                        system: correctionSys ? `${baseSys}\n${correctionSys}` : baseSys,
                    }).then((r) => r.content),
                {maxRetries: 1}
            );
            if (res.retried > 0 && !res.invalid.length) updateMessage(streamId, res.text);
        } catch (err) {
            if (import.meta.env.DEV) console.warn('self-correction failed; keeping the streamed reply', err);
        }
    }

    /** Resolve the provider or show an error and return null. */
    function resolveProvider(providerId: string): ReturnType<typeof getProvider> | null {
        try {
            return getProvider(providerId);
        } catch {
            pushMessage('assistant', `## Unknown provider "${providerId}"\n\n<widget type="alert" variant="danger">\nUnknown provider "${providerId}". Please pick OpenAI, Groq, OpenRouter, or Anthropic in Settings.\n</widget>`);
            settingsOpen = true;
            return null;
        }
    }

    function formatError(err: unknown): string {
        if (err instanceof ApiError) {
            if (err.status === 401) return 'HTTP 401 — check your API key. For OpenAI, the browser hides error details; verify the key is valid and try again.';
            if (err.status === 0) return `Network/CORS failure (${err.message}). The provider may block browser requests; try another provider in Settings.`;
            return `${err.message}${err.detail ? ` — ${err.detail}` : ''}`;
        }
        return err instanceof Error ? err.message : String(err);
    }

    async function sendMessage(): Promise<void> {
        const text = inputText.trim();
        if (!text || loading) return;
        if (!config) {
            settingsOpen = true;
            pushMessage('assistant', `## Not connected\n\n<widget type="alert" variant="warning">\nPlease configure a provider in **Settings** before sending a message. Toggle **Use demo** in Settings to chat without your own key.\n</widget>`);
            return;
        }
        const caps = getSessionLimits(config);
        if ((sessionAtMessageLimit(messages, caps.maxMessages) || sessionOverTokenBudget(messages, caps.maxTokens)) && !limitOverridden) {
            showLimitNotice = true;
            return;
        }
        showLimitNotice = false;
        pushMessage('user', text);
        inputText = '';
        loading = true;
        let assistantId: number | null = null;
        try {
            const provider = resolveProvider(config.providerId);
            if (!provider) return;
            assistantId = pushMessage('assistant', '');
            streamingId = assistantId;
            await streamResponse(provider, config, buildHistory(), assistantId);
        } catch (err) {
            const detail = formatError(err);
            const errorWidget = `## Error\n\n<widget type="alert" variant="danger">\n${detail}\n</widget>`;
            if (assistantId !== null) updateMessage(assistantId, errorWidget);
            else pushMessage('assistant', errorWidget);
        } finally {
            loading = false;
            streamingId = null;
        }
    }

    function handleKeydown(e: KeyboardEvent): void {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            void sendMessage();
        }
    }

    function handleAction(prompt: string): void {
        if (prompt.trim()) {
            inputText = prompt.trim();
            void sendMessage();
        }
    }

    function handleSave(cfg: ProviderConfig): void {
        config = cfg;
        probeCache = {};
        saveConfig(cfg);
        settingsOpen = false;
    }

    function handleAutoSave(cfg: ProviderConfig): void {
        config = cfg;
        probeCache = {};
        saveConfig(cfg);
    }

    function handleNewSession(): void {
        messages = [{id: 1, role: 'assistant', content: WELCOME, timestamp: new Date()}];
        nextMessageId = 2;
        streamingId = null;
        limitOverridden = false;
        showLimitNotice = false;
        inputText = '';
    }

    function continueAnyway(): void {
        limitOverridden = true;
        showLimitNotice = false;
        void sendMessage();
    }
</script>

<div class="app">
    <AppHeader {config} onToggleContext={() => (contextOpen = !contextOpen)} onNewSession={handleNewSession}
               onOpenSettings={() => (settingsOpen = true)}/>
    {#if isDemo}
        <div class="demo-banner"><strong>Demo mode.</strong> Switch in Settings to use your own key.</div>
    {/if}

    <div class="layout">
        <main class="chat-main">
            <ContextPanel messages={messages} {config} open={contextOpen} maxMessages={limits.maxMessages}
                          maxTokens={limits.maxTokens}/>
            <SessionLimitNotice messages={messages} maxMessages={limits.maxMessages} atMessageLimit={atMessageLimit}
                                show={showLimitNotice} overridden={limitOverridden} onNewSession={handleNewSession}
                                onContinue={continueAnyway}/>
            <ChatPanel {messages} streamingId={streamingId} onAction={handleAction}/>
            <ChatInputBar bind:value={inputText} {loading} disabled={showLimitNotice && !limitOverridden}
                          onSend={() => void sendMessage()} onKeydown={handleKeydown}/>
        </main>
    </div>

    <ProviderSettings open={settingsOpen} {config} onClose={() => (settingsOpen = false)} onSave={handleSave}
                      onAutoSave={handleAutoSave}/>
</div>

<style>
    :global(*) {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
        -webkit-tap-highlight-color: transparent;
    }

    :global(button:focus:not(:focus-visible)) {
        outline: none;
    }

    :global(body) {
        font-family: var(--font-body), sans-serif;
        background: var(--bg);
        color: var(--ink-2);
        height: 100vh;
        height: 100dvh;
        overflow: hidden;
    }

    .app {
        display: flex;
        flex-direction: column;
        height: 100vh;
        height: 100dvh;
        padding-top: env(safe-area-inset-top, 0px);
        border-top: var(--brand-bar, 4px) solid var(--crimson);
    }

    .demo-banner {
        background: var(--bg-2);
        border-bottom: 1px solid var(--line);
        padding: 6px 16px;
        font-size: 12px;
        text-align: center;
    }

    .layout {
        display: flex;
        flex: 1;
        overflow: hidden;
    }

    .chat-main {
        flex: 1;
        display: flex;
        flex-direction: column;
        overflow: hidden;
        min-width: 0;
    }

    @media (max-width: 600px) {
        .demo-banner {
            padding: 6px 12px;
            font-size: 11px;
        }
    }
</style>
