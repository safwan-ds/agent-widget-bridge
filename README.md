# Agent Widget Bridge — Professional AI Chat Interface

A browser-only AI chat interface that renders replies as interactive UI widgets — alerts, collapsible panels, charts,
steps, copyable actions, code, terminal sessions, images — instead of plain text. Built with Svelte 5, Vite, and
TypeScript. No backend: your API key stays in your browser and goes straight to the provider.

## Bring your own key

[Open the live demo](https://safwa.github.io/agent-widget-bridge/) and enter your own API key in **Settings** for any of
the supported providers. Keys are stored only in your browser's `localStorage` and sent directly to the provider from
the browser — no backend, no third-party server ever sees them.

## The Render Protocol

The model emits structured `<widget>` XML tags that the client streams, parses, and renders as rich UI while the reply
arrives — invalid widgets trigger a one-shot self-correction retry, and the literal model output is always one click
away via the **raw** toggle on any assistant message.

Supported widgets: text, image, divider, yesno, choice, panel, alert, code, chart (bar/line/donut), steps, action,
terminal, mermaid.

Example — a terminal widget:

```
<widget type="terminal" title="Deploying the portfolio" user="$">
$ npm run build
vite v5.4.0 building for production...
✓ 42 modules transformed.
dist/index.html  0.46 kB │ gzip:  0.30 kB
✓ built in 1.23s
</widget>
```

Every line starting with the user char (default `$`) is a copyable command; everything else is output. The raw response
is always one click away: hit the **raw** toggle on any assistant message to see the exact model output beside the
rendered view.

## Providers

Bring your own key for any of: OpenAI, Groq, OpenRouter, Anthropic. Keys are entered in Settings, stored only in your
browser's localStorage, and sent directly to the provider from the browser.

## Development

```bash
npm install
npm run dev      # dev server on port 5180 (strictPort)
npm run check    # svelte-check (TS + a11y)
npm run test     # node --test (includes live CORS probes)
npm run build    # vite build --base=/agent-widget-bridge/ (GitHub Pages)
npm run preview  # serve the built site
```

The `--base` flag assumes the GitHub repo is named `agent-widget-bridge`; rename it in `package.json` if the repo gets a
different name.

## License

MIT — see the repo. Made with Svelte 5.
