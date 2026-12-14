/**
 * Braj Atlas availability. The famous places of Braj are stored in Supabase and read through RPCs, one page / one place / one map tile at a time:
 * nothing is bundled and the whole set is never loaded. Available in every build (dev, staging and production use the same project).
 */
export function atlasEnabled(): boolean {
  return true;
}

/** Supabase project URL (the one shared project) when the atlas is enabled and configured, else null. */
export function atlasBaseUrl(): string | null {
  if (!atlasEnabled()) return null;
  const url = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  return url === '' || atlasKey() === null ? null : url;
}

/** Publishable (anon) key: public by design; the atlas tables allow read-only access to it. */
export function atlasKey(): string | null {
  const k = (process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '').trim();
  return k === '' ? null : k;
}
