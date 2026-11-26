import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { envResult } from '@/core/config/env';

let client: SupabaseClient | undefined;

/**
 * Lazily-created Supabase client using ONLY the public (publishable) key; never a privileged key
 * (the env validator rejects those). Returns undefined when no backend is configured, which is a
 * normal state for local-only development and means every cloud feature stays off.
 *
 * Auth/session persistence is intentionally disabled until Phase 03 sign-in exists (it will use the
 * secure credential adapter, never AsyncStorage). Until then calls run as `anon`, which can read only
 * published catalogue and flags; every private write is rejected by row-level security.
 */
export function getSupabase(): SupabaseClient | undefined {
  if (client) return client;
  if (!envResult.ok) return undefined;
  const { supabaseUrl, supabasePublishableKey } = envResult.env;
  if (!supabaseUrl || !supabasePublishableKey) return undefined;
  client = createClient(supabaseUrl, supabasePublishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return client;
}
