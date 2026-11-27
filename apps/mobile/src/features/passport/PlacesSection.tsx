import { Check } from 'lucide-react-native';
import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { SecondaryButton } from '@/components/Buttons';
import { StatusPill } from '@/components/StatusPill';
import { useToast } from '@/components/Toast';
import { useContentList } from '@/core/content/content-service';
import { pickLocalized } from '@/core/content/content-types';
import { identityRepository } from '@/core/identity/identity-repository';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { localDateOf } from '@/features/sankalp/dates';
import { deviceTimeZone } from '@/stores/sankalp-store';
import { useTheme } from '@/theme/ThemeProvider';
import { addVisit, listVisits, type Visit } from './visits-sql';

const log = createLogger('passport-places');
const nowMs = () => Date.now();

/**
 * Places from the content library, grouped by region (the "collections"). "I visited" saves a
 * self-recorded visit: it is a memory, not verification. Places marked sample or unreviewed say so.
 */
export function PlacesSection({ onChanged }: { onChanged: () => void }) {
  const { t } = useTranslation();
  const { colors, language } = useTheme();
  const toast = useToast();
  const { items: places, loaded } = useContentList('place');
  const [visits, setVisits] = useState<Visit[]>([]);

  const reload = useCallback(async () => {
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      setVisits(await listVisits(db, owner.id, 500));
    } catch (error) {
      log.warn('could not read visits', error);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const owner = await identityRepository.ensureActiveOwner();
        const { db } = await getDatabase();
        const rows = await listVisits(db, owner.id, 500);
        if (!cancelled) setVisits(rows);
      } catch (error) {
        log.warn('could not read visits', error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [places]);

  const visitedOn = useMemo(() => {
    const m = new Map<string, string>();
    for (const v of visits) if (v.placeId && !m.has(v.placeId)) m.set(v.placeId, v.visitedOn);
    return m;
  }, [visits]);

  const groups = useMemo(() => {
    const g = new Map<string, typeof places>();
    for (const p of places) {
      const region = String(p.data.region ?? '');
      g.set(region, [...(g.get(region) ?? []), p]);
    }
    return [...g.entries()];
  }, [places]);

  const markVisited = async (placeId: string, name: string) => {
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      const today = localDateOf(nowMs(), deviceTimeZone());
      const result = await addVisit(db, owner.id, { id: randomUUID(), placeName: name, visitedOn: today, note: '', placeId }, new Date().toISOString(), today);
      if (!result.ok) {
        toast.show(t('ui.visitSaveFailed'), 'error');
        return;
      }
      await reload();
      onChanged();
    } catch (error) {
      log.warn('could not save the visit', error);
      toast.show(t('ui.visitSaveFailed'), 'error');
    }
  };

  return (
    <View style={styles.wrap}>
      <AppText variant="bodyLarge" weight="bold" accessibilityRole="header">
        {t('ui.placesTitle')}
      </AppText>
      <AppText variant="small" color="textSecondary">
        {t('ui.placesHint')}
      </AppText>
      {loaded && places.length === 0 ? (
        <AppText variant="small" color="textSecondary">
          {t('ui.contentEmptyHint')}
        </AppText>
      ) : null}
      {groups.map(([region, list]) => {
        const done = list.filter((p) => visitedOn.has(p.id)).length;
        return (
          <View key={region} style={styles.group}>
            <AppText weight="semibold">{`${region} · ${t('ui.placesProgress', { done, total: list.length })}`}</AppText>
            {list.map((p) => {
              const name = pickLocalized(p.data, 'name', language);
              const when = visitedOn.get(p.id);
              return (
                <View key={p.id} style={[styles.row, { backgroundColor: colors.card }]}>
                  <View style={styles.grow}>
                    <AppText weight="semibold">{name}</AppText>
                    <View style={styles.tags}>
                      {p.sample ? <StatusPill label={t('ui.storiesSampleTag')} tone="warning" /> : null}
                      {p.data.reviewed !== true ? <StatusPill label={t('ui.placeNotReviewed')} tone="neutral" /> : null}
                    </View>
                    {when ? (
                      <AppText variant="small" color="textSecondary">
                        {`${t('ui.placeVisited')} ${when} · ${t('ui.visitSelfRecorded')}`}
                      </AppText>
                    ) : null}
                  </View>
                  {when ? (
                    <Check size={20} color={colors.success} />
                  ) : (
                    <SecondaryButton size="sm" label={t('ui.placeIVisited')} onPress={() => void markVisited(p.id, name)} />
                  )}
                </View>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  group: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.xl, padding: spacing.md },
  grow: { flex: 1, gap: 4 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
});
