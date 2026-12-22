import { haversineMeters } from '@mera-braj/tracking-core';
import { BRIJ_TOWNS, templeName, townById, type BrijTown, type Temple } from './braj-towns.ts';

/**
 * Which painted illustration a town or a place gets, and how the places of nearby towns are chosen.
 * Everything here is derived from the names alone (there are no photographs): the same name always gives
 * the same picture. Distances are between TOWN CENTRES, which are approximate (see braj-towns.ts), so they
 * are only ever shown as "about".
 */
export type ArtKind = 'shikhara' | 'dome' | 'kund' | 'ghat' | 'hill' | 'gate';
export type ArtPalette = 'dawn' | 'saffron' | 'lotus' | 'dusk' | 'tulsi' | 'river';

const PALETTES: readonly ArtPalette[] = ['dawn', 'saffron', 'lotus', 'dusk', 'tulsi', 'river'];

function hash(text: string): number {
  let h = 7;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

/** The kind of picture a place name suggests (a pond, a hill, a ghat, a gate) or a temple otherwise. */
export function artKindFor(name: string): ArtKind {
  const n = name.toLowerCase();
  if (/(kund|sarovar|sarover|talab|sagar|lake|ganga|tank)/.test(n)) return 'kund';
  if (/(ghat|ghati)/.test(n)) return 'ghat';
  if (/(hill|giri|parvat|parikrama|pahad)/.test(n)) return 'hill';
  if (/(nidhivan|vana|van$|kunj|gate|darwaza|mahadev|chakleshwar|math)/.test(n)) return 'gate';
  return hash(n) % 2 === 0 ? 'shikhara' : 'dome';
}

export function artPaletteFor(seed: string): ArtPalette {
  return PALETTES[hash(seed.toLowerCase()) % PALETTES.length] ?? 'dawn';
}

export interface PlaceArt {
  readonly kind: ArtKind;
  readonly palette: ArtPalette;
}

export function placeArt(name: string): PlaceArt {
  return { kind: artKindFor(name), palette: artPaletteFor(name) };
}

/** A town's own picture: its best-known place decides the kind, the town name the colours. */
export function townArt(town: BrijTown): PlaceArt {
  const lead = town.temples[0]?.en ?? town.en;
  const id = town.id.toLowerCase();
  if (id === 'govardhan') return { kind: 'hill', palette: 'tulsi' };
  if (id === 'radha kund' || id === 'radhakund') return { kind: 'kund', palette: 'river' };
  const kind = artKindFor(lead);
  return { kind: kind === 'kund' || kind === 'hill' ? 'dome' : kind, palette: artPaletteFor(town.id) };
}

/** Stable id for a place of the built-in list, stored with a visit (at most 80 characters). */
export function templeKey(townId: string, templeEn: string): string {
  const slug = templeEn
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `c:${townId.toLowerCase().replace(/[^a-z0-9]+/g, '-')}:${slug}`.slice(0, 80);
}

export function findTemple(townId: string, templeEn: string): { town: BrijTown; temple: Temple } | null {
  const town = townById(townId);
  const temple = town?.temples.find((x) => x.en === templeEn);
  return town && temple ? { town, temple } : null;
}

/** Distance between two towns' centres in kilometres, or null when either has no centre. */
export function townDistanceKm(a: BrijTown, b: BrijTown): number | null {
  if (!a.centre || !b.centre) return null;
  return haversineMeters(a.centre, b.centre) / 1000;
}

export interface NearbyPlace {
  readonly id: string;
  readonly town: BrijTown;
  readonly temple: Temple;
  /** Kilometres between the two town centres; approximate. */
  readonly km: number;
}

/**
 * Places of the towns CLOSE TO the given town (never the town itself): the nearest few towns that have
 * places listed, `perTown` places from each, nearest first.
 */
export function nearbyPlaces(currentId: string | null | undefined, maxTowns = 3, perTown = 2): NearbyPlace[] {
  const here = townById(currentId);
  if (!here?.centre) return [];
  const ranked = BRIJ_TOWNS.flatMap((town) => {
    if (town.id === here.id || town.temples.length === 0) return [];
    const km = townDistanceKm(here, town);
    return km === null ? [] : [{ town, km }];
  }).sort((a, b) => a.km - b.km);
  return ranked.slice(0, maxTowns).flatMap(({ town, km }) =>
    town.temples.slice(0, perTown).map((temple) => ({ id: templeKey(town.id, temple.en), town, temple, km })),
  );
}

export { templeName };
