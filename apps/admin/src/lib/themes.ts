export type ThemeId = 'heritage' | 'sandhya' | 'shyam' | 'kunj';
export interface ThemeDef { id: ThemeId; name: string; tagline: string; dark: boolean; hero: string; swatch: [string, string, string, string] }

export const THEMES: ThemeDef[] = [
  { id: 'heritage', name: 'Vrindavan Heritage', tagline: 'Ivory, sandstone and antique gold', dark: false, hero: 'courtyard', swatch: ['#faf6ec', '#ebe3cf', '#b08a2e', '#1a1712'] },
  { id: 'sandhya', name: 'Braj Sandhya', tagline: 'Saffron, copper and warm terracotta', dark: false, hero: 'sarovar', swatch: ['#fbf2e9', '#eddacb', '#d1631c', '#1d1411'] },
  { id: 'shyam', name: 'Shyam', tagline: 'Midnight blue, muted gold and emerald', dark: true, hero: 'flute', swatch: ['#0a1226', '#101a33', '#d4af5f', '#3cb88a'] },
  { id: 'kunj', name: 'Kunj', tagline: 'Forest green, cream and natural tones', dark: false, hero: 'path', swatch: ['#f3f1e3', '#e0dcc6', '#2f7549', '#16150f'] },
];
export const themeById = (id: string | null | undefined): ThemeDef => THEMES.find((t) => t.id === id) ?? THEMES[0]!;
export const art = (name: string, size: 'lg' | 'sm' = 'lg') => `${import.meta.env.BASE_URL}art/${name}-${size}.webp`;

/** Which picture each module wears (all files are local, in public/art). */
export const MODULE_ART: Record<string, { img: string; eyebrow: string; accent?: string }> = {
  yatra: { img: 'path', eyebrow: 'Yatra & Places' },
  shravan: { img: 'manuscript', eyebrow: 'Brij Shravan' },
  bhakti: { img: 'instruments', eyebrow: 'Bhakti Sangrah' },
  jaap: { img: 'tulsi', eyebrow: 'Naam Jaap' },
  bhajan: { img: 'flute', eyebrow: 'Mera Bhajan' },
  seva: { img: 'seva', eyebrow: 'My Seva' },
  parivar: { img: 'family', eyebrow: 'Mera Braj Parivar' },
  passport: { img: 'journal', eyebrow: 'Yatra Passport' },
  sankalp: { img: 'diya', eyebrow: 'Mera Sankalp' },
  users: { img: 'family', eyebrow: 'Users & Community' },
  analytics: { img: 'sarovar', eyebrow: 'Analytics' },
  content: { img: 'manuscript', eyebrow: 'Content Operations' },
  notifications: { img: 'flute', eyebrow: 'Notifications' },
  health: { img: 'yamuna', eyebrow: 'System Health' },
  appicon: { img: 'flute', eyebrow: 'App Management' },
  admin: { img: 'courtyard', eyebrow: 'Administration' },
  moderation: { img: 'seva', eyebrow: 'Feedback & Moderation' },
};
