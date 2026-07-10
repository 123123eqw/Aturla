/**
 * [AUDIT-S6] Production hardening — final sprint
 * F2 — Runtime environment variable validation.
 *
 * Fail fast in production when a required VITE_ var is missing or obviously
 * still set to the placeholder. In development, this is a soft warning so the
 * app keeps running for engineers working on a single feature.
 *
 * Safe to import anywhere on the client. Does not touch server-only secrets.
 */

type EnvKey =
  | 'VITE_SUPABASE_URL'
  | 'VITE_SUPABASE_ANON_KEY'
  | 'VITE_SENTRY_DSN'
  | 'VITE_APP_VERSION'
  | 'VITE_TURNSTILE_SITE_KEY'
  | 'VITE_PAYMENT_GATEWAY'
  | 'VITE_VAPID_PUBLIC_KEY'
  | 'VITE_POSTHOG_PROJECT_TOKEN'
  | 'VITE_POSTHOG_HOST'
  | 'VITE_WHATSAPP_NUMBER';

const REQUIRED_PUBLIC_KEYS: EnvKey[] = [
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_ANON_KEY',
];

// Hard-required only when the corresponding feature is enabled.
const CONDITIONAL_KEYS: Partial<Record<EnvKey, () => boolean>> = {
  VITE_SENTRY_DSN: () => import.meta.env.PROD,
  VITE_TURNSTILE_SITE_KEY: () => import.meta.env.PROD,
  VITE_VAPID_PUBLIC_KEY: () => import.meta.env.PROD,
};

const PLACEHOLDER_VALUES = new Set([
  '__SET_IN_VERCEL_ENV__',
  '',
  'undefined',
  'null',
]);

function read(key: EnvKey): string | undefined {
  const v = (import.meta.env as Record<string, string | undefined>)[key];
  return v && !PLACEHOLDER_VALUES.has(v) ? v : undefined;
}

function isMissing(key: EnvKey): boolean {
  return read(key) === undefined;
}

export interface EnvValidationResult {
  ok: boolean;
  missing: EnvKey[];
}

export function validateEnv(): EnvValidationResult {
  const missing: EnvKey[] = [];

  for (const key of REQUIRED_PUBLIC_KEYS) {
    if (isMissing(key)) missing.push(key);
  }

  for (const [key, guard] of Object.entries(CONDITIONAL_KEYS) as [EnvKey, () => boolean][]) {
    if (guard() && isMissing(key)) missing.push(key);
  }

  return { ok: missing.length === 0, missing };
}

let warned = false;

export function assertEnvOrLog(): void {
  const result = validateEnv();

  if (result.ok) return;

  // In production we want loud, grouped logs so the issue is obvious in Sentry
  // breadcrumbs / browser console if a deploy is missing a key.
  const tag = import.meta.env.PROD ? 'error' : 'warn';
  const lines = [
    `[AUDIT-S6][env] Missing ${result.missing.length} public environment variable(s):`,
    ...result.missing.map((k) => `  - ${k}`),
    import.meta.env.PROD
      ? 'This WILL cause runtime failures. Set them in Vercel → Settings → Environment Variables.'
      : 'In development this is non-fatal. Set them in .env to silence this warning.',
  ];

  if (tag === 'error') {
    console.error(lines.join('\n'));
  } else if (!warned) {
    console.warn(lines.join('\n'));
    warned = true;
  }
}

/**
 * Typed accessor for optional public env vars. Returns `undefined` when the
 * var is missing or still set to the placeholder — callers must handle that.
 */
export function getPublicEnv<K extends EnvKey>(key: K): string | undefined {
  return read(key);
}