import { useFocusEffect, useRouter } from 'expo-router';
import { MapPin, Navigation } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { SecondaryButton } from '@/components/Buttons';
import { ListGroup, ListRow } from '@/components/ListGroup';
import { Toggle } from '@/components/Toggle';
import { presenceService, regionLabel, type EnableResult } from '@/core/presence/presence-service';
import type { PresenceSummary } from '@/core/presence/presence-store';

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

const styles = StyleSheet.create({
  block: { gap: spacing.md, marginTop: spacing.lg },
});
