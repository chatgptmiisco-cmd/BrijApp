import { createClient } from '@supabase/supabase-js';

const url = (import.meta.env.VITE_SUPABASE_URL ?? '').trim();
const key = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? '').trim();

export const configured = url !== '' && key !== '';

/** Publishable key only. Nothing here can read data: every admin function checks the signed-in admin role on the server. */
export const supabase = createClient(url || 'http://localhost', key || 'unset', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});
