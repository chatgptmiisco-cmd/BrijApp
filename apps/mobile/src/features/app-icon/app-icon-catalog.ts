/**
 * The alternate app icons. Each id is the native icon name and must equal an entry of
 * plugins/app-icons/catalog.json (what the config plugin bundles); app-icon-catalog.test.ts enforces that.
 * Display names are translated under `appIcon.names.<id>`. No React/Expo imports: Node tests load this file.
 */

export type AppIconCategory = 'signature' | 'festival';

export const SIGNATURE_ICON_IDS = [
  'divine_bansuri',
  'celestial_krishna',
  'eternal_radha_krishna',
  'sacred_lotus_morpankh',
  'divine_morpankh',
  'krishna_under_the_moon',
  'shri_radha',
  'celestial_bansuri',
  'radha_krishna',
  'mystical_vrindavan',
] as const;

export const FESTIVAL_ICON_IDS = [
  'holi',
  'janmashtami',
  'radhashtami',
  'diwali',
  'govardhan_puja',
  'guru_purnima',
  'sharad_purnima',
  'basant_panchami',
  'kartik_deepdaan',
  'phoolon_ki_holi',
  'jhulan_utsav',
  'gopashtami',
] as const;

export type AppIconId = (typeof SIGNATURE_ICON_IDS)[number] | (typeof FESTIVAL_ICON_IDS)[number];

export interface AppIconEntry {
  readonly id: AppIconId;
  readonly category: AppIconCategory;
}

export const APP_ICONS: readonly AppIconEntry[] = [
  ...SIGNATURE_ICON_IDS.map((id): AppIconEntry => ({ id, category: 'signature' })),
  ...FESTIVAL_ICON_IDS.map((id): AppIconEntry => ({ id, category: 'festival' })),
];

export function iconsInCategory(category: AppIconCategory): readonly AppIconEntry[] {
  return APP_ICONS.filter((i) => i.category === category);
}

/** True when `value` names one of the bundled alternate icons. */
export function isAppIconId(value: unknown): value is AppIconId {
  return typeof value === 'string' && APP_ICONS.some((i) => i.id === value);
}

/**
 * Turns what the OS reports into what the screen shows: null (default icon) stays null, and a name this app does not
 * know (an icon removed in a later release, a remote-configured id) falls back to the default instead of selecting nothing.
 */
export function normaliseActiveIcon(native: string | null | undefined): AppIconId | null {
  return isAppIconId(native) ? native : null;
}
