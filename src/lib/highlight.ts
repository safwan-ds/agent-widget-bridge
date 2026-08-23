// Syntax highlighting for RP code blocks and markdown fences.
// highlight.js core + a curated language subset (keeps the bundle lean while
// covering the languages a chat model typically emits).
import hljs from 'highlight.js/lib/core';

import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import json from 'highlight.js/lib/languages/json';
import xml from 'highlight.js/lib/languages/xml';
import css from 'highlight.js/lib/languages/css';
import scss from 'highlight.js/lib/languages/scss';
import python from 'highlight.js/lib/languages/python';
import bash from 'highlight.js/lib/languages/bash';
import sql from 'highlight.js/lib/languages/sql';
import markdown from 'highlight.js/lib/languages/markdown';
import yaml from 'highlight.js/lib/languages/yaml';
import cpp from 'highlight.js/lib/languages/cpp';
import c from 'highlight.js/lib/languages/c';
import java from 'highlight.js/lib/languages/java';
import go from 'highlight.js/lib/languages/go';
import rust from 'highlight.js/lib/languages/rust';
import php from 'highlight.js/lib/languages/php';
import ruby from 'highlight.js/lib/languages/ruby';
import dockerfile from 'highlight.js/lib/languages/dockerfile';
import makefile from 'highlight.js/lib/languages/makefile';
import ini from 'highlight.js/lib/languages/ini';
import plaintext from 'highlight.js/lib/languages/plaintext';

hljs.registerLanguage('javascript', javascript);
hljs.registerLanguage('typescript', typescript);
hljs.registerLanguage('json', json);
hljs.registerLanguage('xml', xml);
hljs.registerLanguage('css', css);
hljs.registerLanguage('scss', scss);
hljs.registerLanguage('python', python);
hljs.registerLanguage('bash', bash);
hljs.registerLanguage('sql', sql);
hljs.registerLanguage('markdown', markdown);
hljs.registerLanguage('yaml', yaml);
hljs.registerLanguage('cpp', cpp);
hljs.registerLanguage('c', c);
hljs.registerLanguage('java', java);
hljs.registerLanguage('go', go);
hljs.registerLanguage('rust', rust);
hljs.registerLanguage('php', php);
hljs.registerLanguage('ruby', ruby);
hljs.registerLanguage('dockerfile', dockerfile);
hljs.registerLanguage('makefile', makefile);
hljs.registerLanguage('ini', ini);
hljs.registerLanguage('plaintext', plaintext);

// Auto-detection over a huge blob is slow and usually wrong — treat it as
// plaintext instead (still escaped, so it is safe to inline).
const MAX_AUTODETECT_CHARS = 12_000;

// Highlight code and return escaped, highlighted HTML (span tokens only, no
// raw user text). Unknown requested languages fall back to auto-detection.
export function highlightCode(code: string, lang?: string): string {
    const text = (code || '').replace(/\n$/, '');
    if (!text.trim()) return '';

    if (lang && hljs.getLanguage(lang)) {
        try {
            return hljs.highlight(text, {language: lang, ignoreIllegals: true}).value;
        } catch {
            /* malformed input for that grammar — fall through to auto-detect */
        }
    }

    if (text.length > MAX_AUTODETECT_CHARS) {
        return hljs.highlight(text, {language: 'plaintext'}).value;
    }
    return hljs.highlightAuto(text).value;
}