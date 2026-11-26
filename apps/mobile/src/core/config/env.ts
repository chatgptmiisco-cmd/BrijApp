import { parseClientEnv, type ClientEnv, type ClientEnvResult } from '@mera-braj/validation';

/**
 * Public client configuration, validated once at startup.
 *
 * Expo inlines `process.env.EXPO_PUBLIC_*` at bundle time ONLY for literal property accesses, so
 * each variable is referenced explicitly below (never via `process.env[name]` or destructuring).
 * Invalid configuration does not crash with a stack trace: the root layout renders a readable
 * configuration error screen listing the problems (keys are never echoed).
 */
export const envResult: ClientEnvResult = parseClientEnv({
  EXPO_PUBLIC_APP_ENV: process.env.EXPO_PUBLIC_APP_ENV,
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
});

/** Validated environment. Only call after the root layout has confirmed `envResult.ok`. */
export function getEnv(): ClientEnv {
  if (!envResult.ok) {
    throw new Error(`Invalid client configuration: ${envResult.issues.join('; ')}`);
  }
  return envResult.env;
}
