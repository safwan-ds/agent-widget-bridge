<script lang="ts">
    import type {WidgetType} from '../../lib/types.ts';

    interface Props {
        widgetType?: string;
    }

    let {widgetType = ''}: Props = $props();

    // Shown while a widget tag is still streaming in — the final artifact replaces
    // this placeholder the moment the closing tag arrives.
    // Exhaustive: every WidgetType has a label. `satisfies` ensures adding a
    // WidgetType without updating LABELS fails to compile.
    const LABELS: Record<WidgetType, string> = {
        text: 'rendering…',
        image: 'showing an image…',
        panel: 'opening a panel…',
        alert: 'preparing an alert…',
        code: 'formatting a code widget…',
        chart: 'creating a chart…',
        steps: 'building steps…',
        action: 'adding actions…',
        yesno: 'asking…',
        choice: 'asking multiple choice…',
        terminal: 'creating a terminal…',
        mermaid: 'drawing a diagram…',
        divider: 'rendering…',
    } satisfies Record<WidgetType, string>;

    let label: string = $derived((LABELS as Record<string, string>)[widgetType] ?? 'rendering…');
</script>

<div class="pending-widget" role="status" aria-live="polite" aria-label={label}>
    <span class="dot" aria-hidden="true"></span>
    <span class="dot" aria-hidden="true"></span>
    <span class="dot" aria-hidden="true"></span>
    <span class="pending-label">{label}</span>
</div>

<style>
    .pending-widget {
        display: flex;
        align-items: center;
        gap: 0.45rem;
        margin: 0.5rem 0;
        padding: 0.7rem 0.9rem;
        border: 1px dashed var(--line-3);
        background: var(--bg-2);
    }

    .dot {
        width: 6px;
        height: 6px;
        background: var(--crimson);
        animation: pulse 1.1s ease-in-out infinite;
    }

    .dot:nth-child(2) {
        background: var(--coral);
        animation-delay: 0.15s;
    }

    .dot:nth-child(3) {
        background: var(--crimson);
        animation-delay: 0.3s;
    }

    .pending-label {
        font-family: var(--font-body), sans-serif;
        font-size: 0.8rem;
        color: var(--ink-3);
        letter-spacing: 0.01em;
    }

    @media (prefers-reduced-motion: reduce) {
        .dot {
            animation: none;
            opacity: 1;
            transform: none;
        }
    }
</style>