/**
 * Content kinds the owner can add and edit (stories, places, communities, events, NGOs, campaigns).
 * The field list of each kind drives BOTH the validation here and the editor form, so adding a field
 * is one line. Everything is plain data: no coordinates are invented, and nothing is "verified" or
 * "reviewed" unless the owner explicitly says so.
 */
export type ContentKind = 'story' | 'place' | 'community' | 'event' | 'ngo' | 'campaign';
export const CONTENT_KINDS: readonly ContentKind[] = ['story', 'place', 'community', 'event', 'ngo', 'campaign'];

export type FieldType = 'text' | 'multiline' | 'number' | 'date' | 'ref' | 'bool';
export type ContentValue = string | number | boolean | null;
export type ContentData = Readonly<Record<string, ContentValue>>;

export interface FieldDef {
  readonly key: string;
  readonly label: string;
  readonly type: FieldType;
  readonly required?: boolean;
  /** For type 'ref': the kind this field points to (e.g. an event points to a community). */
  readonly ref?: ContentKind;
  readonly hint?: string;
}

export const LANGS = ['en', 'hi', 'hinglish', 'gu'] as const;
export type ContentLang = (typeof LANGS)[number];
const LANG_LABEL: Record<ContentLang, string> = { en: 'English', hi: 'Hindi', hinglish: 'Hinglish', gu: 'Gujarati' };

/** One field per app language; English is required, the others fall back to it when empty. */
function localized(base: string, label: string, type: 'text' | 'multiline'): FieldDef[] {
  return LANGS.map((l) => ({
    key: `${base}_${l}`,
    label: `${label} (${LANG_LABEL[l]})`,
    type,
    required: l === 'en',
  }));
}

export interface KindMeta {
  readonly label: string;
  readonly plural: string;
  /** Base name of the localized field used as the item's title in lists. */
  readonly titleBase: string;
  readonly fields: readonly FieldDef[];
}

export const KIND_META: Readonly<Record<ContentKind, KindMeta>> = {
  story: {
    label: 'Story',
    plural: 'Stories',
    titleBase: 'title',
    fields: [
      { key: 'region', label: 'Region (e.g. Govardhan)', type: 'text', required: true },
      ...localized('title', 'Title', 'text'),
      ...localized('body', 'Story text', 'multiline'),
    ],
  },
  place: {
    label: 'Place',
    plural: 'Places',
    titleBase: 'name',
    fields: [
      { key: 'region', label: 'Region (collection name)', type: 'text', required: true },
      ...localized('name', 'Name', 'text'),
      { key: 'latitude', label: 'Latitude (optional, e.g. 27.4967)', type: 'number', hint: 'Only enter a coordinate you have checked.' },
      { key: 'longitude', label: 'Longitude (optional, e.g. 77.4616)', type: 'number' },
      { key: 'reviewed', label: 'Name and coordinates reviewed by someone (on/off)', type: 'bool' },
    ],
  },
  community: {
    label: 'Community',
    plural: 'Communities',
    titleBase: 'name',
    fields: [
      { key: 'city', label: 'City', type: 'text', required: true },
      ...localized('name', 'Group name', 'text'),
      ...localized('about', 'About', 'multiline'),
    ],
  },
  event: {
    label: 'Event',
    plural: 'Events',
    titleBase: 'title',
    fields: [
      { key: 'community', label: 'Community', type: 'ref', ref: 'community', required: true },
      ...localized('title', 'Title', 'text'),
      { key: 'date', label: 'Date (YYYY-MM-DD)', type: 'date', required: true },
      { key: 'where', label: 'Where (text)', type: 'text' },
      { key: 'capacity', label: 'Capacity (optional)', type: 'number' },
    ],
  },
  ngo: {
    label: 'NGO',
    plural: 'NGOs',
    titleBase: 'name',
    fields: [
      { key: 'city', label: 'City', type: 'text', required: true },
      ...localized('name', 'Name', 'text'),
      ...localized('about', 'About', 'multiline'),
      { key: 'verified', label: 'Independently verified (on/off)', type: 'bool', hint: 'Leave off unless someone has really verified it.' },
    ],
  },
  campaign: {
    label: 'Campaign',
    plural: 'Campaigns',
    titleBase: 'title',
    fields: [
      { key: 'ngo', label: 'NGO', type: 'ref', ref: 'ngo', required: true },
      { key: 'type', label: 'Type: volunteer or goods', type: 'text', hint: 'Type exactly: volunteer  or  goods' },
      ...localized('title', 'Title', 'text'),
      ...localized('about', 'About', 'multiline'),
      { key: 'goal', label: 'Goal (text, e.g. "Plant 500 trees")', type: 'text' },
    ],
  },
};

export type ContentIssue = { readonly field: string; readonly code: 'REQUIRED' | 'BAD_NUMBER' | 'OUT_OF_RANGE' | 'BAD_DATE' | 'MISSING_REF' | 'TOO_LONG' };

const MAX_TEXT = 4000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** `existing` lists the ids that exist per kind, so a reference can be checked. */
export function validateContent(
  kind: ContentKind,
  data: ContentData,
  existing: Partial<Record<ContentKind, ReadonlySet<string>>> = {},
): ContentIssue[] {
  const issues: ContentIssue[] = [];
  for (const f of KIND_META[kind].fields) {
    const raw = data[f.key];
    const text = typeof raw === 'string' ? raw.trim() : raw;
    const empty = text === undefined || text === null || text === '';
    if (f.type === 'bool') continue;
    if (empty) {
      if (f.required) issues.push({ field: f.key, code: 'REQUIRED' });
      continue;
    }
    if (typeof text === 'string' && text.length > MAX_TEXT) issues.push({ field: f.key, code: 'TOO_LONG' });
    if (f.type === 'number') {
      const n = typeof text === 'number' ? text : Number(text);
      if (!Number.isFinite(n)) {
        issues.push({ field: f.key, code: 'BAD_NUMBER' });
      } else if (f.key === 'latitude' && (n < -90 || n > 90)) {
        issues.push({ field: f.key, code: 'OUT_OF_RANGE' });
      } else if (f.key === 'longitude' && (n < -180 || n > 180)) {
        issues.push({ field: f.key, code: 'OUT_OF_RANGE' });
      } else if (f.key === 'capacity' && (!Number.isInteger(n) || n < 1)) {
        issues.push({ field: f.key, code: 'OUT_OF_RANGE' });
      }
    }
    if (f.type === 'date') {
      const d = String(text);
      const parsed = DATE.test(d) ? new Date(`${d}T00:00:00Z`) : null;
      if (!parsed || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== d) {
        issues.push({ field: f.key, code: 'BAD_DATE' });
      }
    }
    if (f.type === 'ref' && f.ref && !existing[f.ref]?.has(String(text))) {
      issues.push({ field: f.key, code: 'MISSING_REF' });
    }
  }
  if (kind === 'campaign') {
    const type = typeof data.type === 'string' ? data.type.trim() : '';
    if (type !== '' && type !== 'volunteer' && type !== 'goods') issues.push({ field: 'type', code: 'OUT_OF_RANGE' });
  }
  // a place needs both coordinates or neither
  if (kind === 'place') {
    const has = (k: string) => data[k] !== undefined && data[k] !== null && String(data[k]).trim() !== '';
    if (has('latitude') !== has('longitude')) {
      issues.push({ field: has('latitude') ? 'longitude' : 'latitude', code: 'REQUIRED' });
    }
  }
  return issues;
}

/** The text for a localized field in `lang`, falling back to English, then to any language that has it. */
export function pickLocalized(data: ContentData, base: string, lang: string): string {
  const order = [lang, 'en', ...LANGS];
  for (const l of order) {
    const v = data[`${base}_${l}`];
    if (typeof v === 'string' && v.trim() !== '') return v.trim();
  }
  return '';
}

export function numberOrNull(value: ContentValue | undefined): number | null {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
