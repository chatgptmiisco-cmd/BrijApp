import type { Tri } from './types.ts';

/** Text in the user's language, falling back to English then any other. Returns the language actually used. */
export function pickText(t: Tri | undefined, language: string): { text: string; lang: 'en' | 'hi' | 'gu' } | null {
  if (!t) return null;
  const order = language === 'hi' ? (['hi', 'en', 'gu'] as const) : language === 'gu' ? (['gu', 'en', 'hi'] as const) : (['en', 'hi', 'gu'] as const);
  for (const l of order) if (t[l]) return { text: t[l]!, lang: l };
  return null;
}

/** Inline citation markers such as [growse_3:142] are removed from reading text; the evidence list shows them. */
export function stripCitations(s: string): string {
  return s.replace(/\s*\[[a-z][a-z0-9_]*[0-9]:[0-9]+\]/g, '').replace(/\s+([.।,;])/g, '$1').trim();
}

export function citationsOf(s: string): string[] {
  return [...new Set([...s.matchAll(/\[([a-z][a-z0-9_]*[0-9]:[0-9]+)\]/g)].map((m) => m[1]!))];
}

/** Direct image URL for a Wikimedia Commons "File:" title (resized by Commons). */
export function commonsImageUrl(file: string, width = 900): string {
  const name = file.replace(/^File:/i, '').replace(/ /g, '_');
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(name)}?width=${width}`;
}

/**
 * Map labels use Latin names only. Checked against the style (2026-12-11): glyphs come from tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf
 * with the fonts 'Noto Sans Regular/Bold/Italic' (the names used here); the Devanagari range (2304-2559) is served but its on-device shaping of
 * conjuncts is unverified, and the Gujarati range (2688-2943) returns HTTP 404, so Gujarati text would not draw. See PENDING_WORK.md.
 */
export function latinLabel(en: string | null, raw: string | null): string {
  const v = en ?? raw ?? '';
  return /^[\u0000-ɏḀ-ỿ\s]+$/.test(v) ? v : '';
}
