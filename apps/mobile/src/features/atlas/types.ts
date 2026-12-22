/**
 * INTERNAL Braj Atlas model, schema 2. The bundle is generated from the local Braj Atlas database by
 * tools/braj_atlas/db_app_bundle.py (never edited by hand) and is only readable in dev/staging builds.
 * It is NOT the production `SacredPlace` contract in core/maps/places.ts. Everything here is a
 * source-documented candidate: nothing is reviewed by a person or field-verified.
 */
export type Lang = 'en' | 'hi' | 'gu';
export type VerificationLevel = 'imported' | 'source_documented' | 'cross_source_corroborated' | 'field_verified';
export type LicenceTier = 'public_candidate' | 'restricted';
/** L = located canonical place, D = documented without coordinates, S = settlement reference, F = forest point. */
export type PlaceKind = 'L' | 'D' | 'S' | 'F';
export type GeoPrecision =
  | 'source_published_point'
  | 'name_matched_unconfirmed'
  | 'approximate_near_anchor'
  | 'village_level'
  | 'regional'
  | 'unknown';

export type Tri = Readonly<Partial<Record<Lang, string>>>;

export interface PlaceProfile {
  readonly lvl: string;
  readonly ls: string;
  readonly short?: Tri;
  readonly spiritual?: Tri;
  readonly historical?: Tri;
  /** claim ids that support the profile text */
  readonly c?: readonly string[];
}

export interface PlacePhoto {
  readonly a: string;
  readonly f: string;
  readonly cr: string | null;
  readonly li: string | null;
  readonly lu: string | null;
  readonly at: string | null;
  readonly sa: boolean;
  readonly u: string | null;
  readonly ic: string;
}

export interface ScriptureRef {
  readonly w: string;
  readonly d: string | null;
  readonly ch: string | null;
  readonly l: string | null;
  readonly n: string | null;
  readonly k: 'explicit_in_text' | 'later_tradition_identification';
}

export interface OfficialInfo {
  readonly site?: string;
  readonly on?: string;
  readonly st?: string;
  readonly t: readonly string[];
  readonly ph?: string;
  readonly em?: string;
  readonly nt?: string;
}

export interface AtlasPlace {
  readonly id: string;
  readonly n: { readonly en: string | null; readonly hi: string | null; readonly gu: string | null; readonly raw: string | null };
  /** name origin per language: source | machine (awaiting review) | null */
  readonly nm: { readonly hi: string | null; readonly gu: string | null };
  readonly cat: string;
  /** display group id (see AtlasBundle.groups) */
  readonly g: string;
  readonly k: PlaceKind;
  /** null for places without a trustworthy point (never invented, never a village centre shown as exact). */
  readonly lat: number | null;
  readonly lon: number | null;
  readonly st: string | null;
  readonly di: string | null;
  readonly set: string | null;
  readonly sid: string | null;
  readonly gp: GeoPrecision;
  readonly gb: string | null;
  readonly vl: VerificationLevel;
  readonly tier: LicenceTier;
  readonly unloc: boolean;
  readonly alt?: readonly string[];
  /** anchor point for an unconfirmed name match: NEVER drawn as a marker. */
  readonly ga?: { readonly lat: number; readonly lon: number; readonly unconfirmed?: boolean };
  readonly note?: string;
  readonly pf?: PlaceProfile;
  /** entities mentioned in attached source claims */
  readonly en?: { readonly deities?: readonly string[]; readonly saints?: readonly string[]; readonly leelas?: readonly string[]; readonly festivals?: readonly string[] };
  readonly tr?: readonly string[];
  readonly sc?: readonly ScriptureRef[];
  readonly ph?: readonly PlacePhoto[];
  readonly vis?: OfficialInfo;
}

export interface AtlasGroup {
  readonly id: string;
  readonly en: string;
  readonly hi: string;
  readonly gu: string;
  /** true when the group lists destinations (false: facilities and historical names are searchable only) */
  readonly dest: boolean;
}

export interface AtlasRoute {
  readonly code: string;
  readonly en: string;
  readonly km: number;
  readonly geometry: { readonly type: 'LineString' | 'MultiLineString'; readonly coordinates: unknown };
}

export interface AtlasClaim {
  readonly s: string;
  readonly p?: string;
  readonly c: string;
  readonly t: string;
  readonly n?: string;
}

export interface AtlasBundle {
  readonly schema: number;
  readonly generated_at: string;
  readonly scope: string;
  readonly note: string;
  readonly groups: readonly AtlasGroup[];
  readonly attribution: Readonly<Record<string, string>>;
  readonly routes: readonly AtlasRoute[];
  readonly claims: Readonly<Record<string, AtlasClaim>>;
  readonly places: readonly AtlasPlace[];
}

// ---------------------------------------------------------------------------------------------
// API payloads (development atlas service: pages, details and map tiles are fetched on demand)
// ---------------------------------------------------------------------------------------------

/** Slim list row: enough to draw a card; the full record is fetched when a place is opened. */
export interface AtlasItem {
  readonly id: string;
  readonly n: AtlasPlace['n'];
  readonly nm: AtlasPlace['nm'];
  readonly g: string;
  readonly k: PlaceKind;
  readonly st: string | null;
  readonly di: string | null;
  readonly set: string | null;
  readonly gp: GeoPrecision;
  readonly lat: number | null;
  readonly lon: number | null;
  /** distance in metres (only in "near" queries) */
  readonly d?: number;
  /** Brij town the place belongs to (id of core/presence/braj-towns) */
  readonly town?: string;
  /** Wikimedia Commons file of the thumbnail photograph; absent: the app draws the temple illustration */
  readonly img?: string;
}

export interface AtlasPage {
  readonly items: readonly AtlasItem[];
  readonly next: string | null;
  readonly total: number;
}

export interface AtlasMeta {
  readonly schema: number;
  readonly note: string;
  readonly total: number;
  readonly mapped: number;
  readonly groups: readonly (AtlasGroup & { readonly total: number; readonly mapped: number })[];
  readonly regions: readonly { readonly state: string; readonly total: number; readonly districts: readonly { readonly name: string; readonly total: number }[] }[];
  readonly hasRoutes: boolean;
  /** famous places per town (only towns that have some) */
  readonly towns?: readonly { readonly id: string; readonly total: number }[];
}

export interface AtlasEvidence {
  readonly id: string;
  readonly claim: AtlasClaim;
  readonly source: string;
}

export interface AtlasDetail {
  readonly place: AtlasPlace;
  readonly evidence: readonly AtlasEvidence[];
  readonly near: { readonly dest: readonly AtlasItem[]; readonly fac: readonly AtlasItem[] };
}

export type AtlasMapFeature =
  | { readonly t: 'p'; readonly id: string; readonly lat: number; readonly lon: number; readonly g: string; readonly lab: string; readonly r: boolean }
  | { readonly t: 'c'; readonly lat: number; readonly lon: number; readonly c: number };

export interface AtlasMapResult {
  readonly features: readonly AtlasMapFeature[];
  /** number of mapped places inside the requested box */
  readonly inBox: number;
}
