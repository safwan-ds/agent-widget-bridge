import {describe, test} from 'node:test';
import assert from 'node:assert/strict';
import {copyWithFallback} from './clipboard.ts';

describe('copyWithFallback', () => {
    test('returns false for empty string without touching clipboard', async () => {
        const ok = await copyWithFallback('');
        assert.equal(ok, false);
    });

    test('uses navigator.clipboard.writeText when available', async () => {
        const g = globalThis as unknown as Record<string, unknown>;
        const origNav = g.navigator;
        let called = '';
        const fakeNav = {
            clipboard: {
                writeText: async (t: string) => {
                    called = t;
                }
            },
        };
        Object.defineProperty(globalThis, 'navigator', {value: fakeNav, writable: true, configurable: true});
        const ok = await copyWithFallback('hello');
        assert.equal(called, 'hello');
        assert.equal(ok, true);
        Object.defineProperty(globalThis, 'navigator', {value: origNav, writable: true, configurable: true});
    });

    test('falls back to execCommand when writeText throws', async () => {
        const g = globalThis as unknown as Record<string, unknown>;
        const origNav = g.navigator;
        const origDoc = g.document;
        const fakeNav = {
            clipboard: {
                writeText: async () => {
                    throw new Error('nope');
                }
            },
        };
        Object.defineProperty(globalThis, 'navigator', {value: fakeNav, writable: true, configurable: true});
        let execCalled = false;
        const fakeDoc = {
            activeElement: null,
            body: {
                appendChild() {
                }, removeChild() {
                }
            } as unknown as HTMLElement,
            createElement() {
                return {
                    value: '',
                    setAttribute() {
                    },
                    style: {},
                    focus() {
                    },
                    select() {
                    },
                    setSelectionRange() {
                    },
                    remove() {
                    },
                } as unknown as HTMLElement;
            },
            execCommand(cmd: string) {
                if (cmd === 'copy') execCalled = true;
                return true;
            },
        } as unknown as Document;
        Object.defineProperty(globalThis, 'document', {value: fakeDoc, writable: true, configurable: true});
        const ok = await copyWithFallback('fallback text');
        assert.equal(execCalled, true);
        assert.equal(ok, true);
        Object.defineProperty(globalThis, 'navigator', {value: origNav, writable: true, configurable: true});
        Object.defineProperty(globalThis, 'document', {value: origDoc, writable: true, configurable: true});
    });
});
