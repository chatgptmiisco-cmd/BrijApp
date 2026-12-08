import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { intlLocaleFor } from '@mera-braj/i18n';
import { spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { useIdentityStore } from '@/stores/identity-store';
import { displayFontFamily } from '@/theme/fonts';
import { useTheme } from '@/theme/ThemeProvider';
import { addDays, localDateOf, type LocalDate } from './dates';
import { sankalpRepository } from './sankalp-repository';

const DAYS_BACK = 13;
const MAX_ROWS = 5;

/**
 * The last days with jap, newest first: the day, how many malas it made and the count. Only days with an entry
 * are listed (a day without one is neutral, never "missed"). Read from the same ledger as the calendar.
 */
export function JapHistory({ goalId, timezone, total, unit }: { goalId: string; timezone: string; total: number; unit: string }) {
  const { t } = useTranslation();
  const { colors, language } = useTheme();
  const ownerId = useIdentityStore((s) => s.ownerId);
  const [today] = useState<LocalDate>(() => localDateOf(Date.now(), timezone));
  const [totals, setTotals] = useState<Record<LocalDate, number>>({});

  useEffect(() => {
    if (!ownerId) return;
    let cancelled = false;
    void sankalpRepository.dailyTotals(ownerId, goalId, addDays(today, -DAYS_BACK), today).then((result) => {
      if (!cancelled) setTotals(result);
    });
    return () => {
      cancelled = true;
    };
  }, [ownerId, goalId, today, total]);

  const rows = Array.from({ length: DAYS_BACK + 1 }, (_, i) => addDays(today, -i))
    .filter((d) => (totals[d] ?? 0) > 0)
    .slice(0, MAX_ROWS);
  if (rows.length === 0) return null;

  const fmt = new Intl.DateTimeFormat(intlLocaleFor(language), { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const serif = displayFontFamily(language === 'gu' ? 'gu' : 'hi');
  const label = (d: LocalDate) =>
    d === today ? t('sankalp.dayToday') : d === addDays(today, -1) ? t('sankalp.dayYesterday') : fmt.format(new Date(`${d}T00:00:00Z`));

  return (
    <View style={styles.list}>
      {rows.map((d) => {
        const count = totals[d] ?? 0;
        const malas = Math.floor(count / 108);
        const sub = d === today && count % 108 !== 0 ? t('sankalp.histInProgress') : malas > 0 ? t('sankalp.histMalas', { count: malas }) : '';
        return (
          <View key={d} style={[styles.row, { backgroundColor: colors.card }]} accessible accessibilityLabel={`${label(d)}, ${count} ${unit}`}>
            <View style={[styles.disc, { backgroundColor: colors.primarySoft }]}>
              <AppText variant="small" weight="bold" color="primary" style={{ fontFamily: serif }}>
                {Number(d.slice(8, 10))}
              </AppText>
            </View>
            <View style={styles.grow}>
              <AppText variant="body" weight="medium">
                {label(d)}
              </AppText>
              {sub ? (
                <AppText variant="caption" color="textSecondary">
                  {sub}
                </AppText>
              ) : null}
            </View>
            <AppText variant="bodyLarge" roboto weight="bold" color="primary">
              {`${count} ${unit}`}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16 },
  disc: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1, gap: 1 },
});
