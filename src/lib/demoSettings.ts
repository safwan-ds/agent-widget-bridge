/**
 * Pure functions extracted from ProviderSettings.svelte that handle
 * demo mode selection, config building, and personal-config restore.
 *
 * Each function is a pure computation — no Svelte state or DOM side-effects.
 */
import type { ProviderConfig } from './providers.ts';
import { PROVIDERS } from './providers.ts';
import {
  DEMO_MODEL,
  DEMO_PROVIDER,
  getAvailableDemoProviders,
  getDemoApiKey,
  getDemoConfig,
  getDemoModel,
} from './demo.ts';
import { DEFAULT_MAX_MESSAGES, DEFAULT_MAX_TOKENS } from './session.ts';

// ---------------------------------------------------------------------------
// 1. resolveDemoProviderId
// ---------------------------------------------------------------------------

/**
 * Picks the best available demo provider ID.
 * If config is already in demo mode and its provider is available, keeps it;
 * otherwise falls back to the supplied preferred id or the first available.
 */
export function resolveDemoProviderId(preferred: string, config: ProviderConfig | null): string {
  const avail = getAvailableDemoProviders();
  if (avail.length === 0) return preferred;

  // Already in demo mode — honour the current provider when possible.
  if (config?.useDemo && avail.some((p) => p.id === config.providerId)) {
    return config.providerId;
  }

  if (avail.some((p) => p.id === preferred)) return preferred;
  return avail[0]?.id ?? DEMO_PROVIDER;
}

// ---------------------------------------------------------------------------
// 2. applyDemoToForm
// ---------------------------------------------------------------------------

/** Returns the form values (providerId, model, apiKey) for a demo provider. */
export function applyDemoToForm(demoProviderId: string): {
  providerId: string;
  model: string;
  apiKey: string;
} {
  return {
    providerId: demoProviderId,
    model: getDemoModel(demoProviderId),
    apiKey: getDemoApiKey(demoProviderId),
  };
}

// ---------------------------------------------------------------------------
// 3. buildDemoConfig
// ---------------------------------------------------------------------------

/** Builds a full ProviderConfig for demo mode with session limits applied. */
export function buildDemoConfig(
  config: ProviderConfig | null,
  demoProviderId: string,
  maxMessages: number,
  maxTokens: number,
): ProviderConfig {
  const demoCfg = getDemoConfig(config, demoProviderId);
  demoCfg.maxSessionMessages = Math.max(1, Number(maxMessages) || DEFAULT_MAX_MESSAGES);
  demoCfg.maxContextTokens = Math.max(1, Number(maxTokens) || DEFAULT_MAX_TOKENS);
  return demoCfg;
}

// ---------------------------------------------------------------------------
// 4. buildPersonalRestoreConfig
// ---------------------------------------------------------------------------

export type PersonalRestoreResult = {
  /** Form values the component should apply (providerId, apiKey, model). */
  formState: { providerId: string; apiKey: string; model: string };
  /** The ProviderConfig to persist to localStorage. */
  configToPersist: ProviderConfig;
  /** Whether the component should kick off autoFetch after applying formState. */
  shouldAutoFetch: boolean;
} | null;

/**
 * Builds the config to persist when toggling demo OFF.
 *
 * Handles every fallback branch from the original handleDemoToggle:
 *   1. cachedPersonal — user had values before entering demo
 *   2. config.demoPrev — config had a demoPrev snapshot
 *   3. config existing, not in demo mode — revert to stored config
 *   4. non-demo key fallback — find any saved non-demo key in apiKeys
 *   5. no key — clear everything so the form is editable
 *
 * Returns `null` only if no valid restore path exists (empty apiKeys, no
 * config, no previous state).
 */
export function buildPersonalRestoreConfig(opts: {
  config: ProviderConfig | null;
  cachedPersonal: { providerId: string; apiKey: string; model: string } | null;
  providerId: string;
  apiKey: string;
  model: string;
  maxMessages: number;
  maxTokens: number;
  keyFor: (id: string) => string;
  getAvailableDemoProviders: () => { id: string }[];
  getDemoApiKey: (id: string) => string;
}): PersonalRestoreResult {
  const {
    config,
    cachedPersonal,
    maxMessages,
    maxTokens,
    keyFor,
    getAvailableDemoProviders: availProviders,
    getDemoApiKey: demoKey,
  } = opts;

  const maxMsgs = Math.max(1, Number(maxMessages) || DEFAULT_MAX_MESSAGES);
  const maxTkns = Math.max(1, Number(maxTokens) || DEFAULT_MAX_TOKENS);

  // --- Branch 1: cachedPersonal (values saved when entering demo) ----------
  if (cachedPersonal) {
    const { providerId: cpid, apiKey: cpkey, model: cpmodel } = cachedPersonal;
    const shouldAutoFetch = !!cpkey.trim();

    const apiKeys = { ...(config?.apiKeys ?? {}) };
    if (cpkey.trim()) apiKeys[cpid] = cpkey.trim();
    for (const p of availProviders()) apiKeys[p.id] = apiKeys[p.id] ?? demoKey(p.id);

    const cfg: ProviderConfig = {
      providerId: cpid,
      apiKey: '',
      model: cpmodel.trim(),
      apiKeys,
      maxSessionMessages: maxMsgs,
      maxContextTokens: maxTkns,
      useDemo: false,
      demoPrev: undefined,
    };

    // cfg.apiKey is '' so this branch is unreachable in practice, but the
    // conditional is preserved from the original to stay behaviour-identical.
    if (cfg.apiKey && cfg.model) {
      return {
        formState: { providerId: cpid, apiKey: cpkey, model: cpmodel },
        configToPersist: cfg,
        shouldAutoFetch,
      };
    }

    if (config?.demoPrev) {
      const prev = config.demoPrev;
      const prevKeys = {
        ...(prev.apiKeys ?? config.apiKeys ?? {}),
        ...(cfg.apiKeys ?? {}),
      };
      return {
        formState: { providerId: cpid, apiKey: cpkey, model: cpmodel },
        configToPersist: {
          providerId: prev.providerId,
          apiKey: '',
          model: prev.model,
          apiKeys: prevKeys,
          maxSessionMessages: maxMsgs,
          maxContextTokens: maxTkns,
          useDemo: false,
          demoPrev: undefined,
        },
        shouldAutoFetch,
      };
    }

    if (config && !config.useDemo) {
      return {
        formState: { providerId: cpid, apiKey: cpkey, model: cpmodel },
        configToPersist: {
          ...config,
          maxSessionMessages: maxMsgs,
          maxContextTokens: maxTkns,
          useDemo: false,
          demoPrev: undefined,
        },
        shouldAutoFetch,
      };
    }

    // Fallback: use the cfg as-is
    return {
      formState: { providerId: cpid, apiKey: cpkey, model: cpmodel },
      configToPersist: cfg,
      shouldAutoFetch,
    };
  }

  // --- Branch 2: config.demoPrev ------------------------------------------
  if (config?.demoPrev) {
    const prev = config.demoPrev;
    const resolvedApiKey = prev.apiKey || keyFor(prev.providerId) || '';
    const shouldAutoFetch = !!resolvedApiKey.trim();

    const apiKeys = {
      ...(prev.apiKeys ?? config.apiKeys ?? {}),
      ...(config.apiKeys ?? {}),
    };
    if (resolvedApiKey.trim()) apiKeys[prev.providerId] = resolvedApiKey.trim();
    for (const p of availProviders()) apiKeys[p.id] = apiKeys[p.id] ?? demoKey(p.id);

    return {
      formState: {
        providerId: prev.providerId,
        apiKey: resolvedApiKey,
        model: prev.model,
      },
      configToPersist: {
        providerId: prev.providerId,
        apiKey: '',
        model: prev.model,
        apiKeys,
        maxSessionMessages: maxMsgs,
        maxContextTokens: maxTkns,
        useDemo: false,
        demoPrev: undefined,
      },
      shouldAutoFetch,
    };
  }

  // --- Branch 3: existing non-demo config ---------------------------------
  if (config && !config.useDemo) {
    const resolvedApiKey = keyFor(config.providerId);
    return {
      formState: {
        providerId: config.providerId,
        apiKey: resolvedApiKey,
        model: config.model,
      },
      configToPersist: {
        ...config,
        maxSessionMessages: maxMsgs,
        maxContextTokens: maxTkns,
        useDemo: false,
        demoPrev: undefined,
      },
      shouldAutoFetch: !!resolvedApiKey.trim(),
    };
  }

  // --- Branch 4a: non-demo key in apiKeys ---------------------------------
  const keys = config?.apiKeys ?? {};
  const demoIds = new Set(availProviders().map((p) => p.id));
  const nonDemoEntry = Object.entries(keys).find(([k, v]) => !demoIds.has(k) && v);

  if (nonDemoEntry) {
    const [nid, nkey] = nonDemoEntry;
    const nmodel = !opts.model || opts.model === DEMO_MODEL ? '' : opts.model;
    const apiKeys = { ...(config?.apiKeys ?? {}) };
    for (const p of availProviders()) apiKeys[p.id] = apiKeys[p.id] ?? demoKey(p.id);

    return {
      formState: { providerId: nid, apiKey: nkey, model: nmodel },
      configToPersist: {
        providerId: nid,
        apiKey: nkey,
        model: nmodel,
        apiKeys,
        maxSessionMessages: maxMsgs,
        maxContextTokens: maxTkns,
        useDemo: false,
        demoPrev: undefined,
      },
      shouldAutoFetch: !!nkey.trim(),
    };
  }

  // --- Branch 4b: no personal key — clear demo values ---------------------
  if (!opts.apiKey || availProviders().some((p) => opts.apiKey === demoKey(p.id))) {
    const apiKeys = { ...(config?.apiKeys ?? {}) };
    for (const p of availProviders()) apiKeys[p.id] = demoKey(p.id);

    const restoredId = opts.providerId || config?.demoPrev?.providerId || PROVIDERS[0].id;

    return {
      formState: { providerId: restoredId, apiKey: '', model: '' },
      configToPersist: {
        providerId: restoredId,
        apiKey: '',
        model: '',
        apiKeys,
        maxSessionMessages: maxMsgs,
        maxContextTokens: maxTkns,
        useDemo: false,
        demoPrev: undefined,
      },
      shouldAutoFetch: false,
    };
  }

  // No valid restore path
  return null;
}
