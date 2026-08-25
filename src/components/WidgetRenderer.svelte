<script lang="ts">
    import {parseWidgets, parseWidgetsStreaming} from '../lib/parse.ts';
    import {sanitizeWidgets} from '../lib/validate.ts';
    import {renderMarkdown} from '../lib/markdown.ts';
    import ImageWidget from './widgets/ImageWidget.svelte';
    import PanelWidget from './widgets/PanelWidget.svelte';
    import AlertWidget from './widgets/AlertWidget.svelte';
    import CodeWidget from './widgets/CodeWidget.svelte';
    import ChartWidget from './widgets/ChartWidget.svelte';
    import StepsWidget from './widgets/StepsWidget.svelte';
    import ActionWidget from './widgets/ActionWidget.svelte';
    import YesNoWidget from './widgets/YesNoWidget.svelte';
    import ChoiceWidget from './widgets/ChoiceWidget.svelte';
    import TerminalWidget from './widgets/TerminalWidget.svelte';
    import MermaidWidget from './widgets/MermaidWidget.svelte';
    import PendingWidget from './widgets/PendingWidget.svelte';
    import type {Widget} from '../lib/types.ts';
    import {assertNever} from '../lib/types.ts';

    interface Props {
        content?: string;
        streaming?: boolean;
        onAction?: (prompt: string) => void;
        /** Nesting depth when this renderer is embedded inside another widget (panel). */
        depth?: number;
    }

    let {
        content = '', streaming = false, onAction = () => {
        }, depth = 0
    }: Props = $props();

    // While a message is actively streaming, an in-progress widget (opening tag
    // present, closing tag not yet) is shown as a placeholder indicator instead
    // of raw RP syntax. Once streaming ends, the message is parsed literally:
    // an unclosed <widget> the model wrote as prose stays visible as text.
    let parsed = $derived(
        streaming ? parseWidgetsStreaming(content) : {widgets: parseWidgets(content), pending: null}
    );
    let widgets: Widget[] = $derived(sanitizeWidgets(parsed.widgets));
    let showThinking = $derived(streaming && content.trim().length === 0 && !parsed.pending);

    // Exhaustiveness check — adding a WidgetType without updating this switch
    // fails to compile via assertNever in default.
    function checkExhaustive(w: Widget): void {
        switch (w.type) {
            case 'text':
            case 'image':
            case 'divider':
            case 'yesno':
            case 'choice':
            case 'panel':
            case 'alert':
            case 'code':
            case 'chart':
            case 'steps':
            case 'action':
            case 'terminal':
            case 'mermaid':
                return;
            default:
                return assertNever(w as never);
        }
    }

    function widgetErrors(w: Widget): string[] {
        return w.errors ?? w.__errors ?? [];
    }

    function isInvalid(w: Widget): boolean {
        return Boolean(w.invalid || w.__invalid);
    }
</script>

<div class="widget-renderer" role="region" aria-label="Widget output">
    {#each widgets as widget, i (i)}
        {@const _exhaustive = checkExhaustive(widget)}
        {#if widget.type === 'text' && isInvalid(widget)}
            <div class="widget-error unsupported-widget">
                <span class="ub-label">unsupported widget</span>
                {#if widgetErrors(widget).length}
                    <ul class="ub-errors">
                        {#each widgetErrors(widget) as err}
                            <li>{err}</li>
                        {/each}
                    </ul>
                {/if}
                <pre class="ub-content">{widget.content}</pre>
            </div>
        {:else if widget.type === 'text'}
            <div class="markdown-body">{@html renderMarkdown(widget.content ?? '')}</div>
        {:else if widget.type === 'image'}
            <ImageWidget attrs={widget.attrs}/>
        {:else if widget.type === 'panel'}
            <PanelWidget attrs={widget.attrs} content={widget.content} onAction={onAction} depth={depth}/>
        {:else if widget.type === 'alert'}
            <AlertWidget attrs={widget.attrs} content={widget.content}/>
        {:else if widget.type === 'code'}
            <CodeWidget attrs={widget.attrs} content={widget.content}/>
        {:else if widget.type === 'chart'}
            <ChartWidget attrs={widget.attrs} content={widget.content}/>
        {:else if widget.type === 'steps'}
            <StepsWidget attrs={widget.attrs} content={widget.content}/>
        {:else if widget.type === 'action'}
            <ActionWidget attrs={widget.attrs} content={widget.content} onAction={onAction}/>
        {:else if widget.type === 'yesno'}
            <YesNoWidget attrs={widget.attrs} content={widget.content} onAction={onAction}/>
        {:else if widget.type === 'choice'}
            <ChoiceWidget attrs={widget.attrs} content={widget.content} onAction={onAction}/>
        {:else if widget.type === 'terminal'}
            <TerminalWidget attrs={widget.attrs} content={widget.content}/>
        {:else if widget.type === 'mermaid'}
            <MermaidWidget attrs={widget.attrs} content={widget.content}/>
        {:else if widget.type === 'divider'}
            <div class="divider"></div>
        {:else}
            {assertNever(widget as never)}
        {/if}
    {/each}

    {#if showThinking}
        <div class="thinking" role="status" aria-live="polite" aria-label="thinking">
            <span class="dot" aria-hidden="true"></span>
            <span class="dot" aria-hidden="true"></span>
            <span class="dot" aria-hidden="true"></span>
            <span class="thinking-label">thinking…</span>
        </div>
    {:else if parsed.pending}
        <PendingWidget widgetType={parsed.pending.rawType}/>
    {/if}
</div>

<style>
    .widget-renderer {
        display: flex;
        flex-direction: column;
        gap: 0.25rem;
        min-width: 0;
        max-width: 100%;
        overflow: hidden;
    }

    .thinking {
        display: flex;
        align-items: center;
        gap: 0.45rem;
        margin: 0.5rem 0;
        padding: 0.7rem 0.9rem;
        border: 1px dashed var(--line-3);
        background: var(--bg-2);
    }

    .thinking .dot {
        width: 6px;
        height: 6px;
        background: var(--crimson);
        animation: pulse 1.1s ease-in-out infinite;
    }

    .thinking .dot:nth-child(2) {
        background: var(--coral);
        animation-delay: 0.15s;
    }

    .thinking .dot:nth-child(3) {
        background: var(--crimson);
        animation-delay: 0.3s;
    }

    .thinking-label {
        font-family: var(--font-body), sans-serif;
        font-size: 0.8rem;
        color: var(--ink-3);
        letter-spacing: 0.01em;
    }

    @media (prefers-reduced-motion: reduce) {
        .thinking .dot {
            animation: none;
            opacity: 1;
            transform: none;
        }
    }

    .divider {
        border-top: 1px solid var(--line);
        margin: 0.5rem 0;
    }

    /* shared base for error cards — global .widget-error in markdown.css */
    .widget-error,
    .unsupported-widget {
        border: 2px dashed var(--line-3);
        padding: 0.5rem 0.75rem;
        font-size: 0.8rem;
    }

    .unsupported-widget {
        border-color: var(--warn, #ff8a4d);
    }

    .ub-label {
        display: inline-block;
        font-size: 0.65rem;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--warn, #ff8a4d);
        margin-bottom: 0.35rem;
    }

    .ub-content {
        margin: 0;
        font-family: var(--font-mono, 'JetBrains Mono', monospace), monospace;
        font-size: 0.8rem;
        white-space: pre-wrap;
        word-break: break-word;
        color: var(--ink);
    }

    .ub-errors {
        margin: 0 0 0.35rem 1.2rem;
        padding: 0;
        font-family: var(--font-mono, 'JetBrains Mono', monospace), monospace;
        font-size: 0.75rem;
        color: var(--warn, #ff8a4d);
    }

    .ub-errors li {
        margin: 0.15rem 0;
    }

</style>