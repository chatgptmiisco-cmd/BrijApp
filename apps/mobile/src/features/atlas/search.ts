import type { AtlasBundle, AtlasGroup, AtlasPlace, Lang } from './types.ts';

/**
 * English / Hindi / Gujarati place search over the DB-derived bundle. Names are compared as consonant
 * skeletons so "Govardhan", "Goverdhan", "गोवर्धन" and "ગોવર્ધન" meet (same idea as atlas.search_key in the
 * database). A hit is only a search hit; it never says two places are the same. Alternative and
 * historical names are indexed against the one canonical record.
 */
const DEV: Record<string, string> = {
  क: 'k', ख: 'k', ग: 'g', घ: 'gh', ङ: 'n', च: 'c', छ: 'c', ज: 'j', झ: 'jh', ञ: 'n', ट: 't', ठ: 't', ड: 'd', ढ: 'dh', ण: 'n', त: 't', थ: 't', द: 'd', ध: 'dh', न: 'n',
  प: 'p', फ: 'f', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v', श: 's', ष: 's', स: 's', ह: 'h', ळ: 'l',
  अ: 'a', आ: 'a', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ए: 'e', ऐ: 'e', ओ: 'o', औ: 'o', ऋ: 'ri',
};
const DEV_RE = /[ऀ-ॿ]/;
const GUJ_RE = /[઀-૿]/;

export function hasDevanagari(s: string): boolean {
  return DEV_RE.test(s);
}
export function hasGujarati(s: string): boolean {
  return GUJ_RE.test(s);
}

/** Gujarati letters sit exactly 0x180 above their Devanagari twins, so one table serves both scripts. */
function indicToLatin(s: string): string {
  let out = '';
  for (const raw of s.normalize('NFC')) {
    const code = raw.codePointAt(0) ?? 0;
    const ch = code >= 0x0a80 && code <= 0x0aff ? String.fromCodePoint(code - 0x180) : raw;
    out += DEV[ch] ?? (DEV_RE.test(ch) ? '' : ch);   // vowel signs, virama, anusvara carry no signal here
  }
  return out;
}

export function skeleton(input: string): string {
  const base = (hasDevanagari(input) || hasGujarati(input) ? indicToLatin(input) : input)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
  return base
    .split(/[^a-z]+/)
    .filter(Boolean)
    .map((t) => {
      let x = t.replace(/w/g, 'v').replace(/ph/g, 'f').replace(/sh/g, 's').replace(/chh/g, 'c').replace(/ch/g, 'c').replace(/kh/g, 'k');
      x = x.replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/y/g, 'i').replace(/z/g, 'j').replace(/b/g, 'v');
      x = x.replace(/(.)\1+/g, '$1');
      return x.slice(0, 1) + x.slice(1).replace(/[aeiou]/g, '');
    })
    .join('');
}

/** Words that carry no search signal on their own. */
const GENERIC = new Set(['shri', 'sri', 'shree', 'ji', 'ka', 'ki', 'ke', 'the', 'of', 'mandir', 'temple']);
export function searchKey(input: string): string {
  const parts = input.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/\s+/).filter((w) => w && !GENERIC.has(w));
  return skeleton(parts.join(' ') || input);
}

export const plain = (x: string): string => x.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Name to show for a language: falls back English → source name → other languages, never blank. */
type NameLike = Pick<AtlasPlace, 'id' | 'n' | 'nm'>;
export function displayName(p: NameLike, language: string): string {
  const order: (string | null)[] =
    language === 'hi' ? [p.n.hi, p.n.en, p.n.raw, p.n.gu] : language === 'gu' ? [p.n.gu, p.n.en, p.n.raw, p.n.hi] : [p.n.en, p.n.raw, p.n.hi, p.n.gu];
  return order.find((x) => !!x) ?? p.id;
}

/** True when the language-specific name shown is machine output awaiting human review. */
export function nameIsMachine(p: NameLike, language: string): boolean {
  return (language === 'hi' && !!p.n.hi && p.nm.hi === 'machine') || (language === 'gu' && !!p.n.gu && p.nm.gu === 'machine');
}

export interface Indexed {
  readonly place: AtlasPlace;
  readonly keys: readonly string[];
  readonly texts: readonly string[];
  readonly area: string;
}

export function buildIndex(places: readonly AtlasPlace[]): Indexed[] {
  return places.map((p) => {
    const names = [p.n.en, p.n.hi, p.n.gu, p.n.raw, ...(p.alt ?? [])].filter((x): x is string => !!x);
    const area = plain([p.set, p.di, p.st].filter(Boolean).join(' '));
    return { place: p, keys: [...new Set(names.map(searchKey))].filter(Boolean), texts: names.map(plain), area };
  });
}

export interface Filter {
  readonly group?: string | null;
  readonly state?: string | null;
  readonly district?: string | null;
  /** only places that can be drawn on the map */
  readonly mappedOnly?: boolean;
}

export function isMapped(p: AtlasPlace): boolean {
  return p.lat !== null && p.lon !== null;
}

export function passes(p: AtlasPlace, f: Filter): boolean {
  if (f.group && p.g !== f.group) return false;
  if (f.state && p.st !== f.state) return false;
  if (f.district && p.di !== f.district) return false;
  if (f.mappedOnly && !isMapped(p)) return false;
  return true;
}

/** Search; with an empty query returns the filtered list in name order (for directories). */
export function search(index: readonly Indexed[], query: string, filter: Filter = {}, limit = 80): AtlasPlace[] {
  const q = query.trim();
  const scored: { p: AtlasPlace; s: number }[] = [];
  if (q.length < 2) {
    if (!filter.group && !filter.state && !filter.district) return [];
    for (const it of index) if (passes(it.place, filter)) scored.push({ p: it.place, s: it.place.k === 'L' ? 1 : 0 });
  } else {
    const qk = searchKey(q);
    const qt = plain(q);
    for (const it of index) {
      if (!passes(it.place, filter)) continue;
      let s = 0;
      if (it.texts.some((t) => t === qt)) s = 100;
      else if (it.texts.some((t) => t.startsWith(qt))) s = 90;
      else if (it.texts.some((t) => t.includes(qt))) s = 70;
      else if (qk.length >= 3 && it.keys.some((k) => k === qk)) s = 80;
      else if (qk.length >= 3 && it.keys.some((k) => k.startsWith(qk))) s = 60;
      else if (qk.length >= 4 && it.keys.some((k) => k.includes(qk))) s = 40;
      else if (it.area.includes(qt) && qt.length >= 4) s = 20;   // village / district / state name
      if (s > 0) scored.push({ p: it.place, s: s + (it.place.k === 'L' ? 1 : 0) });
    }
  }
  scored.sort((a, b) => b.s - a.s || displayName(a.p, 'en').localeCompare(displayName(b.p, 'en')));
  return scored.slice(0, limit).map((x) => x.p);
}

/** Groups whose label (any language) matches the query, so "kund" or "घाट" can jump to a category. */
export function matchGroups(groups: readonly AtlasGroup[], query: string): AtlasGroup[] {
  const q = plain(query.trim());
  if (q.length < 3) return [];
  const qk = skeleton(q);
  return groups.filter((g) => [g.en, g.hi, g.gu].some((l) => plain(l).includes(q) || (qk.length >= 3 && skeleton(l).includes(qk))));
}

export function distanceM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371008.8;
  const rad = Math.PI / 180;
  const dp = (lat2 - lat1) * rad;
  const dl = (lon2 - lon1) * rad;
  const a = Math.sin(dp / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dl / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function nearby(places: readonly AtlasPlace[], lat: number, lon: number, radiusM: number, filter: Filter = {}, limit = 40, excludeId?: string): { place: AtlasPlace; meters: number }[] {
  const out: { place: AtlasPlace; meters: number }[] = [];
  for (const p of places) {
    if (p.lat === null || p.lon === null || p.id === excludeId) continue;   // unlocated places are never 'nearby'
    if (Math.abs(p.lat - lat) > radiusM / 111_000 + 0.01) continue;   // cheap prefilter
    if (!passes(p, filter)) continue;
    const meters = distanceM(lat, lon, p.lat, p.lon);
    if (meters <= radiusM) out.push({ place: p, meters });
  }
  out.sort((a, b) => a.meters - b.meters);
  return out.slice(0, limit);
}

export function groupLabel(g: AtlasGroup | undefined, language: string): string {
  if (!g) return '';
  return language === 'hi' ? g.hi : language === 'gu' ? g.gu : g.en;
}
export function groupOf(bundle: Pick<AtlasBundle, 'groups'>, id: string): AtlasGroup | undefined {
  return bundle.groups.find((g) => g.id === id);
}
export function categoryLabel(cat: string): string {
  return cat.replace(/_/g, ' ');
}

/** Real counts per display group (canonical destinations only for the group list). */
export function groupCounts(places: readonly AtlasPlace[]): Map<string, { total: number; mapped: number }> {
  const m = new Map<string, { total: number; mapped: number }>();
  for (const p of places) {
    const c = m.get(p.g) ?? { total: 0, mapped: 0 };
    c.total += 1;
    if (isMapped(p)) c.mapped += 1;
    m.set(p.g, c);
  }
  return m;
}

export interface RegionCount { readonly state: string; readonly total: number; readonly districts: readonly { name: string; total: number }[] }
export function regionCounts(places: readonly AtlasPlace[], groups: readonly AtlasGroup[]): RegionCount[] {
  const dest = new Set(groups.filter((g) => g.dest).map((g) => g.id));
  const byState = new Map<string, Map<string, number>>();
  for (const p of places) {
    if (!dest.has(p.g) || !p.st) continue;
    const d = byState.get(p.st) ?? new Map<string, number>();
    const key = p.di ?? '';
    d.set(key, (d.get(key) ?? 0) + 1);
    byState.set(p.st, d);
  }
  return [...byState.entries()]
    .map(([state, d]) => ({ state, total: [...d.values()].reduce((a, b) => a + b, 0), districts: [...d.entries()].filter(([k]) => k).map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total) }))
    .sort((a, b) => b.total - a.total);
}

export type CoordClass = 'published_by_source' | 'unconfirmed' | 'approximate' | 'settlement' | 'unknown';
/** Plain-language statement of what the location means, per geographic precision (never overstates). */
export function precisionNote(p: AtlasPlace, language: Lang = 'en'): { cls: CoordClass; text: string } {
  const t = (en: string, hi: string): string => (language === 'hi' ? hi : en);
  switch (p.gp) {
    case 'source_published_point':
      return { cls: 'published_by_source', text: t('Location as published by the source; not checked on the ground.', 'स्थान स्रोत के अनुसार; मौके पर जाँचा नहीं गया।') };
    case 'name_matched_unconfirmed':
      return { cls: 'unconfirmed', text: t('A place with the same name exists in a government record, but it is not confirmed to be this one, so it is not shown on the map.', 'इसी नाम का स्थान एक सरकारी अभिलेख में मिलता है, पर यही है यह पक्का नहीं, इसलिए मानचित्र पर नहीं दिखाया गया।') };
    case 'approximate_near_anchor':
      return { cls: 'approximate', text: t('Only the nearby landmark is known; the exact spot is not, so it is not shown on the map.', 'केवल पास का चिह्न ज्ञात है, सटीक स्थान नहीं, इसलिए मानचित्र पर नहीं दिखाया गया।') };
    case 'village_level':
      return { cls: 'settlement', text: t(`Known only to lie in ${p.set ?? 'this village'}; not located within it, so not shown on the map.`, `केवल ${p.set ?? 'इस गाँव'} में होना ज्ञात है; गाँव के भीतर स्थान ज्ञात नहीं, इसलिए मानचित्र पर नहीं।`) };
    default:
      return { cls: 'unknown', text: t('Documented in sources but not located; no coordinates are known.', 'स्रोतों में दर्ज है, पर स्थान ज्ञात नहीं; निर्देशांक उपलब्ध नहीं।') };
  }
}
