import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { StatusPill } from '@/components/StatusPill';
import { useChoices, useContentList } from '@/core/content/content-service';
import { pickLocalized } from '@/core/content/content-types';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * DEVELOPMENT PREVIEW of Parivar. Communities and events come from the content library (sample data or
 * what the owner added). "Join" and "I will attend" are saved on THIS phone only: they are not real
 * memberships or bookings, nobody is notified, and there is no discussion or moderation yet.
 */
export function ParivarPreview() {
  const { t } = useTranslation();
  const { colors, language } = useTheme();
  const { items: communities, loaded } = useContentList('community');
  const { items: events } = useContentList('event');
  const joins = useChoices('community_join');
  const rsvps = useChoices('event_rsvp');

  return (
    <View style={styles.wrap}>
      <StatusPill label={t('ui.devPreviewBanner')} tone="warning" />
      <AppText color="textSecondary">{t('ui.parivarPreviewNote')}</AppText>

      {loaded && communities.length === 0 ? (
        <AppText color="textSecondary">{t('ui.contentEmptyHint')}</AppText>
      ) : null}

      {communities.map((c) => {
        const joined = joins.chosen.has(c.id);
        const mine = events
          .filter((e) => e.data.community === c.id)
          .sort((a, b) => String(a.data.date).localeCompare(String(b.data.date)));
        return (
          <View key={c.id} style={[styles.card, { backgroundColor: colors.card }]}>
            <View style={styles.tags}>
              <StatusPill label={String(c.data.city ?? '')} tone="primary" />
              {c.sample ? <StatusPill label={t('ui.storiesSampleTag')} tone="warning" /> : null}
            </View>
            <AppText variant="bodyLarge" weight="bold">
              {pickLocalized(c.data, 'name', language)}
            </AppText>
            <AppText color="textSecondary">{pickLocalized(c.data, 'about', language)}</AppText>
            {joined ? (
              <SecondaryButton label={t('ui.parivarJoined')} onPress={() => void joins.toggle(c.id)} />
            ) : (
              <PrimaryButton label={t('ui.parivarJoin')} onPress={() => void joins.toggle(c.id)} />
            )}

            <AppText weight="semibold">{t('ui.eventsTitle')}</AppText>
            {mine.length === 0 ? (
              <AppText variant="small" color="textSecondary">
                {t('ui.noEvents')}
              </AppText>
            ) : (
              mine.map((e) => {
                const going = rsvps.chosen.has(e.id);
                const capacity = e.data.capacity;
                return (
                  <View key={e.id} style={styles.event}>
                    <AppText weight="semibold">{pickLocalized(e.data, 'title', language)}</AppText>
                    <AppText variant="small" color="textSecondary">
                      {[String(e.data.date ?? ''), e.data.where ? String(e.data.where) : null, typeof capacity === 'number' ? t('ui.eventSeats', { count: capacity }) : null]
                        .filter(Boolean)
                        .join(' · ')}
                    </AppText>
                    {e.sample ? <StatusPill label={t('ui.storiesSampleTag')} tone="warning" /> : null}
                    {going ? (
                      <SecondaryButton size="sm" label={t('ui.eventGoing')} onPress={() => void rsvps.toggle(e.id)} />
                    ) : (
                      <PrimaryButton size="sm" label={t('ui.eventAttend')} onPress={() => void rsvps.toggle(e.id)} />
                    )}
                  </View>
                );
              })
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  card: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  event: { gap: spacing.xs, paddingTop: spacing.sm },
});
