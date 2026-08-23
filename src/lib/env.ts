// ImportMetaEnv augmentation now lives in src/vite-env.d.ts (canonical Vite location).
// This module only provides the runtime helper.

/** Return a string-only view of `import.meta.env` for BYOK/demo key access. */
export function getEnv(): Record<string, string> {
    // In node test runs import.meta.env is undefined — fallback to {}.
    const env: ImportMetaEnv = (import.meta as { env?: ImportMetaEnv }).env ?? ({} as ImportMetaEnv);
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(env)) {
        if (typeof v === 'string') out[k] = v;
    }
    return out;
}
