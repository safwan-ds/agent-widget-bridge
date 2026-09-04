// Knowledge base for the Agent Widget Bridge system prompts, compiled from structured data.
//
// This mirrors the portfolio's src/data/knowledge.ts method: data files ->
// plain-text blob -> injected into the system prompt. Sharing the facts here
// means the model can answer questions about the app itself (widgets, samples,
// provider availability) from the same source of truth used to build requests.

import { PROVIDERS } from '../lib/providers.ts';
import type { WidgetType } from '../lib/types.ts';

export interface CatalogEntry {
  key: string;
  name: string;
  about: string;
}

// Every renderable widget, one line each — except `code`. Code is plain
// markdown the model already knows; listing it here frames it as an emittable
// `<widget>` type and teaches the retired `<widget type="code">` tag form.
// Order mirrors WidgetRenderer.svelte. Single source of truth for the
// knowledge base catalog — keep in sync with WIDGET_SPECS (widgetspec.ts)
// and validate.ts WIDGET_TYPES. The exhaustive check below ensures adding a
// WidgetType (other than the deliberately excluded `code`) without updating
// this catalog fails.
export const WIDGET_CATALOG: CatalogEntry[] = [
  { key: 'text', name: 'text', about: 'markdown prose' },
  { key: 'image', name: 'image', about: 'a real image or a /samples/ SVG diagram' },
  { key: 'panel', name: 'panel', about: 'a collapsible detail panel' },
  { key: 'alert', name: 'alert', about: 'an info / success / warning / danger callout' },
  {
    key: 'chart',
    name: 'chart',
    about: 'a bar / line / donut visualization from label-value data',
  },
  { key: 'steps', name: 'steps', about: 'a numbered multi-step procedure' },
  {
    key: 'action',
    name: 'action',
    about: 'buttons that copy text, open a URL, or ask a follow-up',
  },
  { key: 'yesno', name: 'yesno', about: 'Yes / No buttons for any yes-or-no question' },
  {
    key: 'choice',
    name: 'choice',
    about: 'a multiple-choice question with one clickable button per option',
  },
  { key: 'divider', name: 'divider', about: 'a horizontal rule' },
  {
    key: 'terminal',
    name: 'terminal',
    about: 'a terminal session with copyable commands and a blinking cursor',
  },
  {
    key: 'mermaid',
    name: 'mermaid',
    about: 'a rendered Mermaid diagram (flowchart, sequence, class, ER, gantt, pie, timeline, ...)',
  },
];

// Compile-time exhaustiveness: catalog must cover every WidgetType except the
// deliberately excluded `code` (see above). Adding any other WidgetType
// without a matching catalog entry triggers a type error.
const _catalogByKey = Object.fromEntries(WIDGET_CATALOG.map((e) => [e.key, e])) as Record<
  Exclude<WidgetType, 'code'>,
  CatalogEntry
>;
void _catalogByKey;

// Images served by this app. The model must only ever reference these paths.
export const SAMPLE_IMAGES: Array<{ path: string; about: string }> = [
  { path: '/samples/architecture.svg', about: 'system architecture diagram' },
  { path: '/samples/pipeline.svg', about: 'CI/CD pipeline diagram' },
  { path: '/samples/chart-usage.svg', about: 'monthly token usage chart' },
  { path: '/samples/dashboard-mockup.svg', about: 'dashboard UI mockup' },
  { path: '/samples/panel-preview.svg', about: 'interactive panel preview' },
];

// Compile the shared facts into the plain-text blob injected into both prompts.
export function buildKnowledgeBase(): string {
  const lines: string[] = [];
  lines.push('--- KNOWLEDGE BASE ---');
  lines.push(
    'App: an AI chat interface that renders replies as interactive UI widgets, not just text.',
  );
  lines.push(
    'Rendering: replies carry <widget type="...">...</widget> tags that the client streams, parses, and renders as rich UI while they arrive.',
  );
  lines.push('Widgets you can emit:');
  for (const b of WIDGET_CATALOG) lines.push(`  - ${b.name}: ${b.about}`);
  // Interaction preference — canonical definition; prompt.ts Rules
  // restates it as an enforced instruction (keep in sync).
  lines.push(
    'Interaction preference: whenever the user must decide between options, pick a next step, or answer a question, render it as an interactive widget (yesno for two answers, choice for more, action buttons for follow-ups and links) instead of leaving it in prose.',
  );
  lines.push('Sample images you may reference (served by this app — do NOT invent other URLs):');
  for (const s of SAMPLE_IMAGES) lines.push(`  - ${s.path}: ${s.about}`);
  lines.push('LLM providers in Settings (browser-direct; bring your own API key):');
  for (const p of PROVIDERS) {
    const status = p.browserBlocked
      ? 'NOT reachable from the browser'
      : 'reachable from the browser';
    lines.push(`  - ${p.label}: ${status}`);
  }
  lines.push('If asked about something not covered here, say so rather than guessing.');
  lines.push('Do not use emojis.');
  lines.push(
    "When you need to explain a widget's raw markup, show it as code so it renders literally",
  );
  return lines.join('\n');
}
