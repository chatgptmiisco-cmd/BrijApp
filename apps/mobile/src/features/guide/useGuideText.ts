import { useTranslation } from 'react-i18next';
import { isLocale, type Locale } from '@mera-braj/i18n';
import { guideUi, type GuideUiKey } from './guide-ui-copy';

/** The language the guide speaks (the app's current language) and a lookup for the guide system's own wording. */
export function useGuideText() {
  const { i18n } = useTranslation();
  const lang: Locale = isLocale(i18n.language) ? i18n.language : 'en';
  return { lang, ui: (key: GuideUiKey, vars?: Readonly<Record<string, string | number>>) => guideUi(lang, key, vars) };
}
