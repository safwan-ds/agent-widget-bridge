import {marked} from 'marked';
import DOMPurify from 'dompurify';
import {highlightCode} from './highlight.ts';

marked.setOptions({
    breaks: true,
    gfm: true,
});

// Syntax-highlight fenced code blocks with a line-numbered gutter. hljs output
// is escaped by construction (span tokens only); DOMPurify still sanitizes the
// full document below.
marked.use({
    renderer: {
        code({text, lang}) {
            const langCls = lang && /^[\w+.-]+$/.test(lang) ? ` language-${lang}` : '';
            const lineCount = Math.max(1, (text || '').split('\n').length);
            const gutter = Array.from({length: lineCount}, (_, i) => i + 1).join('\n');
            return `<div class="hljs-wrap"><div class="hljs-gutter" aria-hidden="true">${gutter}</div><pre><code class="hljs${langCls}">${highlightCode(text, lang)}</code></pre></div>`;
        },
    },
});

export function renderMarkdown(text: string): string {
    const rawHtml = marked.parse(text || '') as string;
    return DOMPurify.sanitize(rawHtml, {
        ADD_ATTR: ['target'],
    });
}