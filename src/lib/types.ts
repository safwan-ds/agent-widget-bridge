// Shared types for the Render Protocol (RP) and chat model.

/** Union of all supported Render Protocol widget type identifiers. */
export type WidgetType =
    | 'text'
    | 'image'
    | 'divider'
    | 'yesno'
    | 'choice'
    | 'panel'
    | 'alert'
    | 'code'
    | 'chart'
    | 'steps'
    | 'action'
    | 'terminal'
    | 'mermaid';

/** Key-value attributes for a parsed `<widget>` tag, stored as a string-to-string record. */
export type WidgetAttrs = Record<string, string>;

/**
 * A single parsed Render Protocol widget ready for rendering.
 * @remarks Text nodes have no `attrs`; paired widgets carry their inner `content`.
 * The `invalid` / `errors` fields are set when the widget failed validation
 * and was downgraded to plain text for safe display.
 * `__invalid` / `__errors` are deprecated aliases kept for backward compat.
 */
export interface Widget {
    type: WidgetType;
    attrs: WidgetAttrs;
    content?: string;
    /** True when the widget failed validation and was downgraded to literal text. */
    invalid?: boolean;
    /** Validation error strings, present only on downgraded (invalid) widgets. */
    errors?: string[];
    /** @deprecated use `invalid` */
    __invalid?: boolean;
    /** @deprecated use `errors` */
    __errors?: string[];
}

/** Role of a participant in the chat: either the human user or the AI assistant. */
export type ChatRole = 'user' | 'assistant';

/** A single message in the chat conversation. */
export interface ChatMessage {
    id: number;
    role: ChatRole;
    content: string;
    timestamp: Date;
}

/** Supported chart visualization kinds. */
export type ChartKind = 'bar' | 'line' | 'donut';
/** Visual variant for alert and panel widgets. */
export type AlertVariant = 'info' | 'success' | 'warning' | 'danger' | 'default';
/** Preset size for image widgets. */
export type ImageSize = 'sm' | 'md' | 'lg';
/** Interaction type for an action button (copy text, open URL, or send a prompt). */
export type ActionKind = 'copy' | 'url' | 'prompt';

/** A single data point in a chart: a label and its numeric value. */
export interface ChartPoint {
    label: string;
    value: number;
}

/** A single action button line: label, kind (copy/url/prompt), and value. */
export interface ActionLine {
    label: string;
    kind: ActionKind;
    value: string;
}

/** A parsed step item from the steps widget: number, title, and body lines. */
export interface StepItem {
    n: number;
    title: string;
    body: string[];
}

/**
 * Exhaustiveness helper for `switch` on {@link WidgetType} — ensures all
 * variants are handled. Call in `default:` branches.
 */
export function assertNever(x: never, msg = `Unhandled variant: ${String(x)}`): never {
    throw new Error(msg);
}

export function isWidgetType(s: string): s is WidgetType {
    return s === 'text' || s === 'image' || s === 'divider' || s === 'yesno' || s === 'choice' || s === 'panel' || s === 'alert' || s === 'code' || s === 'chart' || s === 'steps' || s === 'action' || s === 'terminal' || s === 'mermaid';
}

export function isChartKind(s: string): s is ChartKind {
    return s === 'bar' || s === 'line' || s === 'donut';
}

export function isActionKind(s: string): s is ActionKind {
    return s === 'copy' || s === 'url' || s === 'prompt';
}
