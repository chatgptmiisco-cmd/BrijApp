import i18n from 'i18next';

/**
 * Letter-spacing for small-caps labels. Devanagari and Gujarati letters join into conjuncts, so spacing them
 * apart breaks the words; only the Latin-script languages get tracking. Components re-render on a language
 * change (they use `t`), so reading the current language here is enough.
 */
export function track(px: number): number {
  const lang = i18n.language;
  return lang === 'hi' || lang === 'gu' ? 0 : px;
}
