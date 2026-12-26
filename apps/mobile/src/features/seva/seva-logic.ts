/**
 * My Seva pure logic: row mapping, contact links and "show only what exists" rules. No React / Expo imports, so Node tests run it.
 * The app only connects people with organisations. There is no payment, donation link, contribution or application logic here.
 */

export type OrgStatus = 'listed' | 'pending' | 'verified';
export type OrgStatusAny = OrgStatus | 'rejected' | 'suspended';
export type HelpOption = 'volunteer' | 'services' | 'goods' | 'donate';

export const HELP_OPTIONS: readonly HelpOption[] = ['volunteer', 'services', 'goods', 'donate'];
export const ORG_TYPES = ['ngo', 'trust', 'foundation', 'society', 'gaushala', 'ashram', 'welfare', 'other'] as const;
export type OrgType = (typeof ORG_TYPES)[number];

/** Category ids match the database seed (public.seva_categories). Labels live in the i18n files under seva.cat.*. */
export const CATEGORY_IDS = [
  'gau_seva', 'animal_welfare', 'education', 'healthcare', 'food', 'elderly', 'child', 'disability', 'environment',
  'women', 'religious', 'rural', 'disaster', 'homeless', 'water', 'culture', 'other',
] as const;
export type CategoryId = (typeof CATEGORY_IDS)[number];

/** "Brij organisations" are listed by place, not by distance: the Mathura district of Uttar Pradesh (the wider region is reached through the state and district filters). */
export const BRIJ_PLACE = { state: 'Uttar Pradesh', district: 'Mathura' } as const;

export interface OrgCard {
  readonly id: string;
  readonly name: string;
  readonly orgType: string;
  readonly description: string | null;
  readonly categories: readonly string[];
  readonly helpOptions: readonly HelpOption[];
  readonly state: string | null;
  readonly district: string | null;
  readonly city: string | null;
  readonly lat: number | null;
  readonly lng: number | null;
  readonly logoUrl: string | null;
  readonly status: OrgStatus;
}

export interface OrgDetail extends OrgCard {
  readonly mission: string | null;
  readonly foundedYear: number | null;
  readonly services: readonly string[];
  readonly activities: readonly string[];
  readonly helpNote: string | null;
  readonly requirements: string | null;
  readonly requirementsConfirmedOn: string | null;
  readonly country: string;
  readonly address: string | null;
  readonly pincode: string | null;
  readonly hours: string | null;
  readonly phone: string | null;
  readonly whatsapp: string | null;
  readonly email: string | null;
  readonly website: string | null;
  readonly social: Readonly<Record<string, string>>;
  readonly regNumber: string | null;
  readonly regAuthority: string | null;
  readonly darpanId: string | null;
  readonly certifications: readonly string[];
  readonly photos: readonly string[];
  readonly photoCredits: readonly { url: string; credit: string }[];
  readonly logoCredit: string | null;
  readonly webChecked: string | null;
  readonly origin: 'imported' | 'registered';
  readonly sources: readonly { name?: string; url?: string; licence?: string; retrieved?: string }[];
  readonly lastChecked: string | null;
}

type Row = Record<string, unknown>;
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.trim() !== '') : []);
const status = (v: unknown): OrgStatus => (v === 'verified' || v === 'pending' ? v : 'listed');

export function mapCard(r: Row): OrgCard {
  return {
    id: String(r.id),
    name: str(r.name) ?? '',
    orgType: str(r.org_type) ?? 'other',
    description: str(r.description),
    categories: strs(r.categories),
    helpOptions: strs(r.help_options).filter((x): x is HelpOption => (HELP_OPTIONS as readonly string[]).includes(x)),
    state: str(r.state),
    district: str(r.district),
    city: str(r.city),
    lat: num(r.lat),
    lng: num(r.lng),
    logoUrl: str(r.logo_url),
    status: status(r.status),
  };
}

export function mapDetail(r: Row): OrgDetail {
  const social: Record<string, string> = {};
  if (r.social && typeof r.social === 'object') {
    for (const [k, v] of Object.entries(r.social as Row)) if (typeof v === 'string' && v.trim() !== '') social[k] = v.trim();
  }
  return {
    ...mapCard(r),
    mission: str(r.mission),
    foundedYear: num(r.founded_year),
    services: strs(r.services),
    activities: strs(r.activities),
    helpNote: str(r.help_note),
    requirements: str(r.requirements),
    requirementsConfirmedOn: str(r.requirements_confirmed_on),
    country: str(r.country) ?? 'IN',
    address: str(r.address),
    pincode: str(r.pincode),
    hours: str(r.hours),
    phone: str(r.phone),
    whatsapp: str(r.whatsapp),
    email: str(r.email),
    website: str(r.website),
    social,
    regNumber: str(r.reg_number),
    regAuthority: str(r.reg_authority),
    darpanId: str(r.darpan_id),
    certifications: strs(r.certifications),
    photos: strs(r.photos).filter((u) => /^https:\/\//i.test(u)),
    photoCredits: Array.isArray(r.photo_credits)
      ? (r.photo_credits as Row[]).flatMap((p) => (str(p.url) && str(p.credit) ? [{ url: str(p.url) as string, credit: str(p.credit) as string }] : []))
      : [],
    logoCredit: str(r.logo_credit),
    webChecked: str(r.web_checked),
    origin: r.origin === 'registered' ? 'registered' : 'imported',
    sources: Array.isArray(r.sources) ? (r.sources as Row[]).map((s) => ({
      ...(str(s.name) ? { name: str(s.name) as string } : {}),
      ...(str(s.url) ? { url: str(s.url) as string } : {}),
      ...(str(s.licence) ? { licence: str(s.licence) as string } : {}),
      ...(str(s.retrieved) ? { retrieved: str(s.retrieved) as string } : {}),
    })) : [],
    lastChecked: str(r.last_checked),
  };
}

/** "Mathura, Uttar Pradesh" from whatever parts exist. */
export function locationLine(o: Pick<OrgCard, 'city' | 'district' | 'state'>): string {
  const parts = [o.city, o.district && o.district !== o.city ? o.district : null, o.state].filter((x): x is string => !!x);
  return parts.join(', ');
}

/* ---------------------------------------------------------------- direct contact links (only built from real data) */

const digits = (s: string) => s.replace(/\D/g, '');

/** Phone numbers are typed as digits only, at most 10. */
export const phoneInput = (s: string): string => digits(s).slice(0, 10);
/** A stored number shown for editing: "+91 98765 43210" or "098765 43210" becomes the 10 digits; anything else is left as stored. */
export function phoneForEdit(stored: string | null): string {
  const raw = stored ?? '';
  const d = digits(raw);
  if (d.length === 12 && d.startsWith('91')) return d.slice(2);
  if (d.length === 11 && /^0[6-9]/.test(d)) return d.slice(1); // a mobile number written with a leading 0
  return d.length === 10 ? d : raw;
}
export const isPhone10 = (s: string): boolean => /^\d{10}$/.test(s.trim());

export function telUrl(phone: string | null): string | null {
  if (!phone) return null;
  const d = phone.trim().replace(/[^\d+]/g, '');
  return digits(d).length >= 8 ? `tel:${d}` : null;
}

/** wa.me needs digits with country code; a bare 10-digit Indian number (or one with a leading 0) gets 91. */
export function whatsappUrl(number: string | null): string | null {
  if (!number) return null;
  let d = digits(number);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 10) d = '91' + d;
  return d.length >= 11 && d.length <= 15 ? `https://wa.me/${d}` : null;
}

export function mailUrl(email: string | null): string | null {
  return email && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? `mailto:${email}` : null;
}

export function webUrl(site: string | null): string | null {
  return site && /^https?:\/\//i.test(site) ? site : null;
}

export interface ContactAction {
  readonly kind: 'call' | 'whatsapp' | 'email' | 'website';
  readonly url: string;
}

/** The action buttons to show, in priority order. A button exists only when its link can be built from real data. */
export function contactActions(o: OrgDetail): ContactAction[] {
  const out: ContactAction[] = [];
  const add = (kind: ContactAction['kind'], url: string | null) => url && out.push({ kind, url });
  add('call', telUrl(o.phone));
  add('whatsapp', whatsappUrl(o.whatsapp));
  add('email', mailUrl(o.email));
  add('website', webUrl(o.website));
  return out;
}

export const hasAnyContact = (o: OrgDetail): boolean => contactActions(o).length > 0;

/** A requirement is "current" only if an organisation or our team confirmed it within the last 180 days. */
export function requirementsAreCurrent(o: Pick<OrgDetail, 'requirements' | 'requirementsConfirmedOn'>, now: Date = new Date()): boolean {
  if (!o.requirements || !o.requirementsConfirmedOn) return false;
  const t = Date.parse(o.requirementsConfirmedOn);
  return Number.isFinite(t) && now.getTime() - t <= 180 * 86400000 && t <= now.getTime() + 86400000;
}

/* ---------------------------------------------------------------- search request */

export interface SearchFilters {
  q: string;
  state: string | null;
  district: string | null;
  city: string | null;
  category: string | null;
  help: HelpOption | null;
  verifiedOnly: boolean;
  sort: 'name' | 'recent';
}

export const EMPTY_FILTERS: SearchFilters = {
  q: '', state: null, district: null, city: null, category: null, help: null, verifiedOnly: false, sort: 'name',
};

export const PAGE_SIZE = 10;

export function searchParams(f: SearchFilters, offset: number, limit = PAGE_SIZE): Record<string, unknown> {
  return {
    p_q: f.q.trim() === '' ? null : f.q.trim().slice(0, 80),
    p_country: null,
    p_state: f.state,
    p_district: f.district,
    p_city: f.city,
    p_category: f.category,
    p_help: f.help,
    p_status: f.verifiedOnly ? 'verified' : null,
    p_lat: null,
    p_lng: null,
    p_radius_km: null,
    p_sort: f.sort,
    p_limit: limit,
    p_offset: offset,
  };
}

export const activeFilterCount = (f: SearchFilters): number =>
  [f.state, f.district, f.city, f.category, f.help].filter(Boolean).length + (f.verifiedOnly ? 1 : 0);

/* ---------------------------------------------------------------- registration form */

export interface RegistrationDraft {
  name: string; orgType: OrgType; description: string; categories: string[]; services: string; activities: string;
  helpOptions: HelpOption[]; requirements: string;
  state: string; district: string; city: string; address: string; pincode: string;
  phone: string; whatsapp: string; email: string; website: string; regNumber: string; regAuthority: string;
  note: string; logoUrl: string; photos: string[];
}

export const EMPTY_DRAFT: RegistrationDraft = {
  name: '', orgType: 'ngo', description: '', categories: [], services: '', activities: '', helpOptions: [], requirements: '',
  state: '', district: '', city: '', address: '', pincode: '', phone: '', whatsapp: '', email: '', website: '', regNumber: '', regAuthority: '', note: '', logoUrl: '', photos: [],
};

export type DraftErrors = Partial<Record<'name' | 'description' | 'categories' | 'city' | 'contact' | 'phone' | 'whatsapp' | 'email' | 'website' | 'regNumber', true>>;

const lines = (s: string): string[] => s.split(/[\n,;]+/).map((x) => x.trim()).filter(Boolean).slice(0, 20);

/** A registration needs a name, a description, at least one category, a city, one official way to be contacted and a registration number. */
export function validateDraft(d: RegistrationDraft): DraftErrors {
  const e: DraftErrors = {};
  if (d.name.trim().length < 3) e.name = true;
  if (d.description.trim().length < 20) e.description = true;
  if (d.categories.length === 0) e.categories = true;
  if (d.city.trim().length < 2) e.city = true;
  if (d.phone.trim() !== '' && !isPhone10(d.phone)) e.phone = true;
  if (d.whatsapp.trim() !== '' && !isPhone10(d.whatsapp)) e.whatsapp = true;
  if (!isPhone10(d.phone) && !mailUrl(d.email.trim() || null) && !webUrl(d.website.trim() || null)) e.contact = true;
  if (d.email.trim() !== '' && !mailUrl(d.email.trim())) e.email = true;
  if (d.website.trim() !== '' && !webUrl(d.website.trim())) e.website = true;
  if (d.regNumber.trim().length < 3) e.regNumber = true;
  return e;
}

/** Payload for seva_submit_application. Empty values are omitted, never defaulted. */
export function draftPayload(d: RegistrationDraft): Record<string, unknown> {
  const p: Record<string, unknown> = { name: d.name.trim(), org_type: d.orgType, country: 'IN', categories: d.categories };
  const set = (k: string, v: string) => { if (v.trim() !== '') p[k] = v.trim(); };
  set('description', d.description); set('requirements', d.requirements);
  set('state', d.state); set('district', d.district); set('city', d.city); set('address', d.address); set('pincode', d.pincode);
  set('phone', d.phone); set('whatsapp', d.whatsapp); set('email', d.email); set('website', d.website);
  set('reg_number', d.regNumber); set('reg_authority', d.regAuthority);
  if (d.services.trim()) p.services = lines(d.services);
  if (d.activities.trim()) p.activities = lines(d.activities);
  if (d.helpOptions.length) p.help_options = d.helpOptions;
  set('logo_url', d.logoUrl);
  if (d.photos.length) p.photos = d.photos.slice(0, 6);
  return p;
}

/** Builds the patch for seva_update_org from edited fields; only changed fields are sent. */
export function diffForUpdate(before: OrgDetail, d: ManageDraft): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  const text = (key: string, was: string | null, now: string) => { if ((was ?? '') !== now.trim()) patch[key] = now.trim(); };
  text('description', before.description, d.description);
  text('mission', before.mission, d.mission);
  text('requirements', before.requirements, d.requirements);
  text('help_note', before.helpNote, d.helpNote);
  text('address', before.address, d.address);
  text('hours', before.hours, d.hours);
  text('phone', before.phone, d.phone);
  text('whatsapp', before.whatsapp, d.whatsapp);
  text('email', before.email, d.email);
  text('website', before.website, d.website);
  text('logo_url', before.logoUrl, d.logoUrl);
  const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
  if (!same(before.categories, d.categories)) patch.categories = d.categories;
  if (!same(before.helpOptions, d.helpOptions)) patch.help_options = d.helpOptions;
  if (!same(before.photos, d.photos)) patch.photos = d.photos;
  const svc = lines(d.services); if (!same(before.services, svc)) patch.services = svc;
  const act = lines(d.activities); if (!same(before.activities, act)) patch.activities = act;
  return patch;
}

export interface ManageDraft {
  description: string; mission: string; requirements: string; helpNote: string; address: string; hours: string;
  phone: string; whatsapp: string; email: string; website: string; categories: string[]; helpOptions: HelpOption[]; services: string; activities: string;
  logoUrl: string; photos: string[];
}

export function toManageDraft(o: OrgDetail): ManageDraft {
  return {
    description: o.description ?? '', mission: o.mission ?? '', requirements: o.requirements ?? '', helpNote: o.helpNote ?? '',
    address: o.address ?? '', hours: o.hours ?? '', phone: phoneForEdit(o.phone), whatsapp: phoneForEdit(o.whatsapp), email: o.email ?? '', website: o.website ?? '',
    categories: [...o.categories], helpOptions: [...o.helpOptions], services: o.services.join('\n'), activities: o.activities.join('\n'),
    logoUrl: o.logoUrl ?? '', photos: [...o.photos],
  };
}

/** Which patch keys need renewed admin approval (mirrors the database function). */
export const MATERIAL_KEYS = ['name', 'org_type', 'phone', 'whatsapp', 'email', 'website', 'reg_number', 'reg_authority', 'darpan_id'] as const;
export const needsReview = (patch: Record<string, unknown>): boolean => Object.keys(patch).some((k) => (MATERIAL_KEYS as readonly string[]).includes(k));
