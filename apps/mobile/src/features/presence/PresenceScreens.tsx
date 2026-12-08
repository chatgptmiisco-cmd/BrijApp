import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { MapPin, Navigation } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { Toggle } from '@/components/Toggle';
import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { useContentList } from '@/core/content/content-service';
import { pickLocalized } from '@/core/content/content-types';
import { BRIJ_STATES, BRIJ_TOWNS, templeName, townById, townName, type BrijState } from '@/core/presence/braj-towns';
import { REGIONS, sameRegion } from '@/core/presence/regions';
import { presenceService, regionLabel, type EnableResult } from '@/core/presence/presence-service';
import type { PresenceSummary } from '@/core/presence/presence-store';
import { useTheme } from '@/theme/ThemeProvider';

/** Metres → "1.2 km" (one decimal; the unit text is translated). */
export function useKm() {
  const { t } = useTranslation();
  return (metres: number) => t('presence.km', { value: (metres / 1000).toFixed(1) });
}

/** The current always-on state and the numbers, re-read whenever the screen comes into focus. */
export function usePresenceSummary(): { summary: PresenceSummary | null; reload: () => Promise<void> } {
  const [summary, setSummary] = useState<PresenceSummary | null>(null);
  const reload = useCallback(async () => {
    try {
      setSummary(await presenceService.summary());
    } catch {
      setSummary(null);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );
  return { summary, reload };
}

const ERROR_KEY: Record<Exclude<EnableResult, 'ok'>, string> = {
  'not-signed-in': 'presence.errSignedOut',
  'services-off': 'presence.errServicesOff',
  'foreground-denied': 'presence.errForeground',
  'background-denied': 'presence.errBackground',
  failed: 'presence.errFailed',
};

/**
 * Switch for the always-on location. The explanation is on the screen itself, above the switch, and
 * the OS permission prompts only follow after the person turns it on. Turning it off stops the
 * background task at once.
 */
export function PresenceSettingsScreen() {
  const { t } = useTranslation();
  const km = useKm();
  const router = useRouter();
  const { summary, reload } = usePresenceSummary();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Exclude<EnableResult, 'ok'> | null>(null);
  const on = summary?.enabled ?? false;

  const change = async (next: boolean) => {
    setBusy(true);
    setError(null);
    try {
      if (next) {
        const result = await presenceService.enable();
        if (result !== 'ok') setError(result);
      } else {
        await presenceService.disable();
      }
    } finally {
      await reload();
      setBusy(false);
    }
  };

  const town = summary?.region ?? null;
  const status = !on
    ? null
    : town
      ? t('presence.inTown', { town: regionLabel(town) })
      : summary
        ? t('presence.outsideTown')
        : t('presence.noFix');

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('presence.title')} />
      <AppText color="textSecondary">{t('presence.intro')}</AppText>

      <View style={styles.block}>
        <ListGroup>
          <ListRow
            icon={Navigation}
            title={t('presence.toggle')}
            subtitle={status ?? undefined}
            trailing={
              <Toggle
                value={on}
                disabled={busy || summary === null}
                onValueChange={(next) => void change(next)}
                accessibilityLabel={t('privacy.toggleLabel', {
                  name: t('presence.toggle'),
                  state: t(on ? 'privacy.on' : 'privacy.off'),
                })}
              />
            }
          />
        </ListGroup>
      </View>

      {error ? (
        <View style={styles.block}>
          <AppText variant="small" color="error" accessibilityLiveRegion="polite">
            {t(ERROR_KEY[error])}
          </AppText>
          {error === 'background-denied' || error === 'foreground-denied' || error === 'services-off' ? (
            <SecondaryButton label={t('presence.openSettings')} onPress={() => void Linking.openSettings()} size="sm" />
          ) : null}
        </View>
      ) : null}

      {on && summary ? (
        <View style={styles.block}>
          <ListGroup title={t('presence.statsTitle')}>
            <ListRow title={t('presence.today')} value={km(summary.todayM)} />
            <ListRow title={t('presence.week')} value={km(summary.last7DaysM)} />
            <ListRow title={t('presence.total')} value={km(summary.totalM)} />
          </ListGroup>
          <ListGroup>
            <ListRow icon={MapPin} title={t('presence.seePlaces')} onPress={() => router.push('/nearby' as never)} />
          </ListGroup>
        </View>
      ) : null}

      <View style={styles.block}>
        <AppText weight="medium">{t('presence.howTitle')}</AppText>
        <AppText variant="small" color="textSecondary">{t('presence.how1')}</AppText>
        <AppText variant="small" color="textSecondary">{t('presence.how2')}</AppText>
        <AppText variant="small" color="textSecondary">{t('presence.how3')}</AppText>
      </View>
    </AppScreen>
  );
}

/**
 * Places of one town: the built-in temple names of the Braj towns list plus any place of that town in
 * the place library (samples only in preview builds). Opened for the town the person is in, or for a
 * town chosen on the Braj towns page (`?town=`). Names only; nothing is claimed about any place.
 */
export function NearbyScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { language } = useTheme();
  const params = useLocalSearchParams<{ town?: string }>();
  const { summary } = usePresenceSummary();
  const places = useContentList('place');
  const showSamples = previewFeaturesEnabled();

  const picked = townById(params.town);
  const town = picked ?? (summary?.enabled ? townById(summary.region) : undefined);
  const rows = useMemo(() => {
    if (!town) return [];
    const out = town.temples.map((x) => ({
      id: `${town.id}:${x.en}`,
      name: templeName(x, language),
      key: x.en.toLowerCase(),
    }));
    for (const p of places.items) {
      if (!(showSamples || !p.sample) || !sameRegion(String(p.data.region ?? ''), town.id)) continue;
      const key = String(p.data.name_en ?? '').trim().toLowerCase();
      if (key !== '' && out.some((o) => o.key === key)) continue;
      out.push({ id: p.id, name: pickLocalized(p.data, 'name', language), key });
    }
    return out;
  }, [places.items, town, language, showSamples]);

  const towns = REGIONS.map((r) => regionLabel(r.id)).join(', ');
  const name = town ? townName(town, language) : '';

  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={picked ? name : t('presence.nearbyTitle')} />
      {!picked && summary && !summary.enabled ? (
        <View style={styles.block}>
          <AppText color="textSecondary">{t('presence.off')}</AppText>
          <PrimaryButton label={t('presence.turnOn')} onPress={() => router.push('/settings/location-tracking' as never)} />
        </View>
      ) : town ? (
        <View style={styles.block}>
          {picked ? null : <AppText weight="medium">{t('presence.inTown', { town: name })}</AppText>}
          {rows.length > 0 ? (
            <ListGroup title={t('presence.placesIn', { town: name })}>
              {rows.map((r) => (
                <ListRow key={r.id} icon={MapPin} title={r.name} />
              ))}
            </ListGroup>
          ) : (
            <AppText color="textSecondary">{t(picked ? 'presence.noTemplesYet' : 'presence.noPlaces', { town: name })}</AppText>
          )}
          {rows.length > 0 ? (
            <AppText variant="small" color="textSecondary">{t('presence.namesNote')}</AppText>
          ) : null}
        </View>
      ) : summary ? (
        <View style={styles.block}>
          <AppText color="textSecondary">{t('presence.outside', { towns })}</AppText>
        </View>
      ) : null}
    </AppScreen>
  );
}

/** All 44 towns and cities of Braj, grouped by state; opening one shows its places. */
export function BrijTownsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { language } = useTheme();
  const stateLabel: Record<BrijState, string> = {
    'Uttar Pradesh': t('presence.stateUttarPradesh'),
    Rajasthan: t('presence.stateRajasthan'),
    Haryana: t('presence.stateHaryana'),
  };
  return (
    <AppScreen edges={['top', 'bottom']}>
      <AppHeader title={t('presence.townsTitle')} />
      <AppText color="textSecondary">{t('presence.townsIntro')}</AppText>
      {BRIJ_STATES.map((state) => (
        <View key={state} style={styles.block}>
          <ListGroup title={stateLabel[state]}>
            {BRIJ_TOWNS.filter((town) => town.state === state).map((town) => (
              <ListRow
                key={town.id}
                icon={MapPin}
                title={townName(town, language)}
                subtitle={town.temples.length > 0 ? t('presence.placesCount', { count: town.temples.length }) : undefined}
                onPress={() => router.push({ pathname: '/nearby', params: { town: town.id } } as never)}
              />
            ))}
          </ListGroup>
        </View>
      ))}
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.md, marginTop: spacing.lg },
});
