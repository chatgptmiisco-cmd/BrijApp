import { z } from 'zod';

export const APP_ENVIRONMENTS = ['dev', 'staging', 'production'] as const;
export type AppEnvironment = (typeof APP_ENVIRONMENTS)[number];

export interface ClientEnv {
  readonly appEnv: AppEnvironment;
  readonly supabaseUrl: string | undefined;
  readonly supabasePublishableKey: string | undefined;
}

export type ClientEnvResult =
  | { readonly ok: true; readonly env: ClientEnv }
  | { readonly ok: false; readonly issues: readonly string[] };

/** Raw values as read from `process.env.EXPO_PUBLIC_*` (empty string means "not set"). */
export interface RawClientEnv {
  readonly EXPO_PUBLIC_APP_ENV?: string | undefined;
  readonly EXPO_PUBLIC_SUPABASE_URL?: string | undefined;
  readonly EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string | undefined;
}

const emptyToUndefined = (v: string | undefined): string | undefined => {
  const t = v?.trim();
  return t === undefined || t === '' ? undefined : t;
};

const schema = z.object({
  appEnv: z.enum(APP_ENVIRONMENTS, {
    error: `EXPO_PUBLIC_APP_ENV must be one of: ${APP_ENVIRONMENTS.join(', ')}`,
  }),
  supabaseUrl: z.string().optional(),
  supabasePublishableKey: z.string().optional(),
});

const HTTP_URL = /^https?:\/\/[^\s/?#]+(?:[/?#]\S*)?$/i;
const HTTPS_URL = /^https:\/\/[^\s/?#]+(?:[/?#]\S*)?$/i;

function base64UrlDecode(segment: string): string | undefined {
  try {
    const b64 = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    return atob(padded);
  } catch {
    return undefined;
  }
}

/**
 * True if the value is a privileged Supabase credential that must never ship in a client bundle:
 * a new-style secret key (`sb_secret_...`) or a legacy JWT whose `role` is `service_role`.
 */
export function isPrivilegedSupabaseKey(key: string): boolean {
  if (key.startsWith('sb_secret_')) return true;
  const parts = key.split('.');
  if (parts.length === 3 && parts[1]) {
    const json = base64UrlDecode(parts[1]);
    if (json) {
      try {
        const payload = JSON.parse(json) as { role?: unknown };
        return payload.role === 'service_role';
      } catch {
        return false;
      }
    }
  }
  return false;
}

/**
 * Validate public client configuration. Fails with human-readable issues (never echoing a key):
 * - APP_ENV defaults to `dev` when unset (development builds and Expo Go); if set it must be known.
 * - staging/production require a https Supabase URL and publishable key.
 * - a privileged key is always rejected, in every environment.
 */
export function parseClientEnv(raw: RawClientEnv): ClientEnvResult {
  const candidate = {
    appEnv: emptyToUndefined(raw.EXPO_PUBLIC_APP_ENV) ?? 'dev',
    supabaseUrl: emptyToUndefined(raw.EXPO_PUBLIC_SUPABASE_URL),
    supabasePublishableKey: emptyToUndefined(raw.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
  };

  const parsed = schema.safeParse(candidate);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map((i) =>
        i.path[0] === 'appEnv' && candidate.appEnv === undefined
          ? 'EXPO_PUBLIC_APP_ENV is required'
          : i.message,
      ),
    };
  }

  const { appEnv, supabaseUrl, supabasePublishableKey } = parsed.data;
  const issues: string[] = [];
  const strict = appEnv !== 'dev';

  if (supabaseUrl !== undefined) {
    if (!HTTP_URL.test(supabaseUrl)) {
      issues.push('EXPO_PUBLIC_SUPABASE_URL is not a valid http(s) URL');
    } else if (strict && !HTTPS_URL.test(supabaseUrl)) {
      issues.push(`EXPO_PUBLIC_SUPABASE_URL must use https in ${appEnv}`);
    }
  } else if (strict) {
    issues.push(`EXPO_PUBLIC_SUPABASE_URL is required in ${appEnv}`);
  }

  if (supabasePublishableKey !== undefined) {
    if (isPrivilegedSupabaseKey(supabasePublishableKey)) {
      issues.push(
        'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY contains a privileged (service-role/secret) key. ' +
          'Remove it from the client environment immediately and rotate it.',
      );
    }
  } else if (strict) {
    issues.push(`EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY is required in ${appEnv}`);
  }

  if (issues.length > 0) return { ok: false, issues };
  return { ok: true, env: { appEnv, supabaseUrl, supabasePublishableKey } };
}
