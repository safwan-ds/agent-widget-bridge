import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {buildKnowledgeBase, SAMPLE_IMAGES, WIDGET_CATALOG} from '../data/knowledge.ts';
import {buildSystemPrompt} from './prompt.ts';

test('knowledge base covers every renderable widget', () => {
    const kb = buildKnowledgeBase();
    for (const b of WIDGET_CATALOG) {
        assert.ok(kb.includes(b.name), `missing widget "${b.name}" from knowledge base`);
    }
});

test('knowledge base lists every provider with its browser status', () => {
    const kb = buildKnowledgeBase();
    for (const label of ['OpenAI', 'Groq', 'OpenRouter', 'Anthropic']) {
        assert.ok(kb.includes(label), `missing provider "${label}"`);
    }
    assert.ok(kb.includes('reachable from the browser'));
    // The knowledge base is sent to the LLM - it must never leak any
    // infrastructure details. Tokens are built dynamically so THIS file never
    // embeds them.
    const workerTld = ['workers', 'dev'].join('.');
    const accountSub = ['safwanemad', '2002'].join('');
    assert.ok(!kb.includes(workerTld));
    assert.ok(!kb.includes(accountSub));
});

test('knowledge base sample paths exist on disk (no invented URLs)', () => {
    for (const s of SAMPLE_IMAGES) {
        assert.ok(existsSync(`public${s.path}`), `missing sample asset ${s.path}`);
    }
});

test('the system prompt embeds the shared knowledge base', () => {
    assert.ok(buildSystemPrompt().includes('--- KNOWLEDGE BASE ---'));
    assert.ok(buildSystemPrompt().includes('Widgets you can emit'));
});
