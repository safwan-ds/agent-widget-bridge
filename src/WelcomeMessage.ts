// Welcome message shown as the first assistant message. Kept out of App.svelte
// so the big template literal doesn't clutter the component. Rendered by the
// same WidgetRenderer pipeline as model replies — every widget type is
// demonstrated here. Code is demoed as a plain fenced block (never a widget
// tag), mirroring what the model emits natively. All widgets are wrapped in
// collapsed panels so the page does not fill on first visit.

export const WELCOME = `## Welcome to Agent Widget Bridge demo

I render **Markdown** and speak the **Render Protocol** — rich widgets stream in live, with indicators like *creating a chart…* while each one is being prepared.

<widget type="chart" chartType="bar" title="At a glance — weekly activity (outside panels)">
Mon,18
Tue,32
Wed,24
Thu,41
Fri,29
</widget>

<widget type="panel" title="Render protocol — status" variant="success" open="false">
<widget type="alert" variant="success">
The render protocol is live. Try asking me for a diagram, a terminal session, an interactive chart, or highlighted code.
</widget>
</widget>

<widget type="panel" title="What can I do?" variant="info" open="false">
- **Charts** — bar, line, and donut; hover to inspect values, click to pin, switch the type
- **Mermaid diagrams** — flowcharts, sequences, ER, gantt, pie, timelines, and more
- **Terminal** — copyable command sessions with a blinking cursor
- **Images** — click any image to zoom
- **Panels** — collapsible detail sections
- **Alerts** — info, success, warning, danger
- **Steps** — numbered walkthroughs
- **Actions** — buttons that copy, open links, or ask follow-ups
- **Yes/No & choice** — clickable answer buttons that send your reply back to me
</widget>

<widget type="panel" title="Charts — demo data" variant="default" open="false">
<widget type="chart" chartType="bar" title="Demo data (hover to inspect)">
Jan,12
Feb,19
Mar,8
Apr,24
</widget>

<widget type="chart" chartType="line" title="Confidence scores (0–1)">
Model A,0.82
Model B,0.47
Model C,0.91
Model D,0.64
</widget>
</widget>

<widget type="panel" title="Diagrams — widget flow" variant="default" open="false">
<widget type="mermaid" title="How a widget flows through the app">
flowchart TD
  A[You type a message] --> B[Agent replies with widget tags]
  B --> C[Parsed and validated]
  C --> D[Rendered as rich UI]
</widget>
</widget>

<widget type="panel" title="Terminal — quick start" variant="default" open="false">
<widget type="terminal" title="Terminal widget" user="$">
$ npm run dev
VITE ready in 1.6s
183 modules transformed.
✓ built in 1.6s
</widget>
</widget>

<widget type="panel" title="Code — highlighted example" variant="default" open="false">
\`\`\`javascript filename=demo.js
// syntax highlighting + line numbers + soft wrap
const greeting = "hello";
function shout(text) {
  return text.toUpperCase();
}
console.log(shout(greeting));
\`\`\`

Widget syntax inside a code block renders literally — never as a widget:
\`\`\`xml
<widget type="alert" variant="info">
Short message
</widget>
\`\`\`
</widget>

<widget type="panel" title="Walkthrough and actions" variant="default" open="false">
<widget type="steps" title="Try it">
**Step 1 - Ask** Type a question that needs a procedure, a diagram, or a terminal session.
**Step 2 - Explore** Hover or click a chart, expand panels, zoom images, copy commands.
**Step 3 - Answer** Click the Yes/No or choice buttons below — they send your reply back to me.
</widget>

<widget type="action" title="Quick actions">
Ask for a diagram|prompt:Show me the architecture diagram and explain it
Show the pipeline|prompt:Show me the CI/CD pipeline diagram and explain it
</widget>

<widget type="yesno">
Ready to explore? Want a guided tour of the demo conversation?
</widget>

<widget type="choice">
Which demo should I run first?
Architecture|Show me the architecture diagram and explain it
Charts|Chart token pricing across providers
Terminal|Deploy the app and show me the terminal
</widget>
</widget>

<widget type="panel" title="Samples — images" variant="default" open="false">
Sample images you can ask about: \`/samples/architecture.svg\`, \`/samples/pipeline.svg\`, \`/samples/chart-usage.svg\`, \`/samples/dashboard-mockup.svg\`.

<widget type="divider" />

<widget type="image" url="/samples/architecture.svg" alt="System architecture diagram" caption="System architecture" size="md" />
</widget>`;
