import { Check, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { intlLocaleFor } from '@mera-braj/i18n';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { IconButton } from '@/components/IconButton';
import { useIdentityStore } from '@/stores/identity-store';
import { useSankalpStore } from '@/stores/sankalp-store';
import { useTheme } from '@/theme/ThemeProvider';
import { addDays, localDateOf, monthRange, weekdayMonday0, type LocalDate } from './dates';
import { type GoalDefinition } from './sankalp-logic';
import { sankalpRepository } from './sankalp-repository';

/**
 * Month history for one goal. Status is shown by an icon AND the spoken label, never by colour
 * alone: a check = the day's target was met (daily goals), a dot = some progress, blank = no entry.
 * A blank day is neutral — there are no "missed" marks, streaks or penalties.
 */
export function MonthCalendar({ goal }: { goal: GoalDefinition }) {
  const { t } = useTranslation();
  const { colors, language } = useTheme();
  const ownerId = useIdentityStore((s) => s.ownerId);
  const progress = useSankalpStore((s) => s.progress[goal.id]);
  // "today" is fixed when the calendar opens (lazy initialiser: no impure call during render)
  const [today] = useState<LocalDate>(() => localDateOf(Date.now(), goal.timezone));
  const [anchor, setAnchor] = useState<LocalDate>(today);
  const [totals, setTotals] = useState<Record<LocalDate, number>>({});

  const { from, to } = monthRange(anchor);

  // reload when the month changes or progress changes (a new entry was recorded)
  const progressTotal = progress?.total;
  useEffect(() => {
    if (!ownerId) return;
    let cancelled = false;
    void sankalpRepository.dailyTotals(ownerId, goal.id, from, to).then((result) => {
      if (!cancelled) setTotals(result);
    });
    return () => {
      cancelled = true;
    };
  }, [ownerId, goal.id, from, to, progressTotal]);

  const leading = weekdayMonday0(from);
  const days: (LocalDate | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: Number(to.slice(8, 10)) }, (_, i) => addDays(from, i)),
  ];
  const monthLabel = new Intl.DateTimeFormat(intlLocaleFor(language), {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${from}T00:00:00Z`));

  return (
    <View>
      <View style={styles.header}>
        <IconButton
          icon={ChevronLeft}
          accessibilityLabel={t('sankalp.prevMonth')}
          onPress={() => setAnchor(addDays(from, -1))}
        />
        <AppText variant="bodyLarge" weight="semibold" accessibilityLiveRegion="polite">
          {monthLabel}
        </AppText>
        <IconButton
          icon={ChevronRight}
          accessibilityLabel={t('sankalp.nextMonth')}
          onPress={() => setAnchor(addDays(to, 1))}
        />
      </View>
      <View style={styles.row}>
        {[0, 1, 2, 3, 4, 5, 6].map((d) => (
          <View key={d} style={styles.cell}>
            <AppText variant="caption" color="textSecondary" align="center">
              {t(`sankalp.wd${d}`)}
            </AppText>
          </View>
        ))}
      </View>
      <View style={styles.grid}>
        {days.map((date, i) => {
          if (!date) return <View key={`pad-${i}`} style={styles.cell} />;
          const total = totals[date] ?? 0;
          const complete = goal.cadence === 'daily' && total >= goal.target;
          const some = total > 0 && !complete;
          const isToday = date === today;
          const state = complete
            ? 'sankalp.dayComplete'
            : some
              ? 'sankalp.daySome'
              : 'sankalp.dayNone';
          return (
            <View key={date} accessible accessibilityLabel={t(state, { date })} style={styles.cell}>
              <View
                style={[
                  styles.day,
                  {
                    borderColor: isToday ? colors.primary : 'transparent',
                    backgroundColor: complete ? colors.primarySoft : 'transparent',
                  },
                ]}
              >
                <AppText variant="small" weight={isToday ? 'bold' : 'regular'}>
                  {Number(date.slice(8, 10))}
                </AppText>
                {complete ? (
                  <Check size={12} color={colors.primary} strokeWidth={3} />
                ) : some ? (
                  <View style={[styles.dot, { backgroundColor: colors.primary }]} />
                ) : (
                  <View style={styles.dotSpace} />
                )}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  row: { flexDirection: 'row' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 2 },
  day: {
    width: 42,
    height: 48,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotSpace: { width: 6, height: 6 },
});
