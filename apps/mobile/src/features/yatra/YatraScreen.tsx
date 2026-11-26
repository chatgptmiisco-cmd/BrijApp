import { useFocusEffect, useRouter } from 'expo-router';
import { Footprints } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { intlLocaleFor } from '@mera-braj/i18n';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppHeader } from '@/components/AppHeader';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { SpiritualCard } from '@/components/Cards';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { FormInput } from '@/components/FormInput';
import { useToast } from '@/components/Toast';
import { canDiscard } from './session-machine';
import { useYatraStore } from '@/stores/yatra-store';
import { useTheme } from '@/theme/ThemeProvider';
import { formatDuration, formatKm, signalQuality } from './format';
import { useStartJourney } from './StartJourney';
import { type SessionRow } from './yatra-persistence';
import { readPermissionSnapshot, yatraRecorder } from './yatra-recorder';

const STATE_KEY: Record<string, string> = {
  RECORDING: 'yatra.recording',
  PAUSED: 'yatra.pausedState',
  INTERRUPTED: 'yatra.interruptedState',
  FINISHING: 'yatra.reviewTitle',
  PREPARING: 'yatra.recording',
};

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="small" color="textSecondary">
        {label}
      </AppText>
      <AppText variant="title">{value}</AppText>
    </View>
  );
}

function ActiveJourney({
  session,
  foregroundOnly,
}: {
  session: SessionRow;
  foregroundOnly: boolean;
}) {
  const { t } = useTranslation();
  const { colors, language } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const refresh = useYatraStore((s) => s.refresh);
  const refreshOpen = useYatraStore((s) => s.refreshOpen);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // keep the signal age advancing between batches
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 2000);
    return () => clearInterval(id);
  }, []);

  // While recording, re-read the stored journey every 2 s (the DB, not memory, is the truth).
  useEffect(() => {
    if (session.state !== 'RECORDING') return;
    const id = setInterval(() => void refreshOpen(), 2000);
    return () => clearInterval(id);
  }, [session.state, refreshOpen]);

  const intl = intlLocaleFor(language);
  const age = session.lastFixAtMs === null ? null : now - session.lastFixAtMs;
  const quality = signalQuality({ lastFixAgeMs: age, lastAccuracyM: session.lastAccuracyM });
  const signalText = t(
    quality === 'good'
      ? 'yatra.signalGood'
      : quality === 'degraded'
        ? 'yatra.signalDegraded'
        : 'yatra.signalNone',
  );

  const run = async (task: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await task();
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const resume = () =>
    run(async () => {
      const snap = await readPermissionSnapshot();
      const ok = await yatraRecorder.resume(session, snap.background === 'granted');
      if (!ok) toast.show(t('yatra.startFailed'), 'error');
    });

  return (
    <View style={styles.gap}>
      <SpiritualCard>
        <View style={styles.chipRow}>
          <View
            style={[styles.state, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <AppText variant="small" weight="semibold" color="primary">
              {t(STATE_KEY[session.state] ?? 'yatra.recording')}
            </AppText>
          </View>
          <AppText variant="small" color="textSecondary" numberOfLines={1} style={styles.grow}>
            {session.name}
          </AppText>
        </View>
        <View style={styles.statsRow}>
          <Stat
            label={t('yatra.distanceLabel')}
            value={t('yatra.km', { value: formatKm(session.distanceM, intl) })}
          />
          <Stat label={t('yatra.timeLabel')} value={formatDuration(session.activeMs)} />
        </View>
        {session.state === 'RECORDING' ? (
          <AppText variant="small" color="textSecondary" accessibilityLiveRegion="polite">
            {t('yatra.signalLabel')}: {signalText}
          </AppText>
        ) : null}
        {session.uncertain ? (
          <AppText variant="small" color="warning">
            {t('yatra.gapNote')}
          </AppText>
        ) : null}
        {session.state === 'INTERRUPTED' ? (
          <AppText variant="small" color="textSecondary">
            {t('yatra.recoveredBody')}
          </AppText>
        ) : null}
        {foregroundOnly && session.state === 'RECORDING' ? (
          <AppText variant="small" color="textSecondary">
            {t('yatra.foregroundOnlyNote')}
          </AppText>
        ) : null}
      </SpiritualCard>

      {session.state === 'RECORDING' ? (
        <SecondaryButton
          label={t('yatra.pause')}
          disabled={busy}
          onPress={() => void run(() => yatraRecorder.pause(session))}
        />
      ) : null}
      {session.state === 'PAUSED' || session.state === 'INTERRUPTED' ? (
        <PrimaryButton label={t('yatra.resume')} disabled={busy} onPress={() => void resume()} />
      ) : null}
      {session.state === 'FINISHING' ? (
        <PrimaryButton label={t('yatra.save')} onPress={() => router.push('/journey/review')} />
      ) : (
        <PrimaryButton
          label={t('yatra.finish')}
          disabled={busy}
          onPress={() =>
            void run(async () => {
              await yatraRecorder.beginFinish(session);
              router.push('/journey/review');
            })
          }
        />
      )}
      {canDiscard(session.state) ? (
        <SecondaryButton label={t('yatra.discard')} onPress={() => setConfirmDiscard(true)} />
      ) : null}

      <ConfirmationDialog
        visible={confirmDiscard}
        title={t('yatra.discardTitle')}
        message={t('yatra.discardBody')}
        confirmLabel={t('yatra.discard')}
        cancelLabel={t('common.cancel')}
        onCancel={() => setConfirmDiscard(false)}
        onConfirm={() => {
          setConfirmDiscard(false);
          void run(() => yatraRecorder.discard(session));
        }}
      />
    </View>
  );
}

function StartPanel({ onForegroundOnly }: { onForegroundOnly: (v: boolean) => void }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [name, setName] = useState('');
  const { begin, modal, starting } = useStartJourney(name, onForegroundOnly);

  return (
    <View style={styles.gap}>
      <SpiritualCard>
        <AppText variant="subtitle">{t('yatra.startTitle')}</AppText>
        <AppText color="textSecondary">{t('yatra.startIntro')}</AppText>
        <FormInput
          label={t('yatra.nameLabel')}
          value={name}
          onChangeText={setName}
          maxLength={120}
          placeholder={t('yatra.defaultName')}
        />
        <AppText variant="small" color="textSecondary">
          {t('yatra.whyLocation')}
        </AppText>
      </SpiritualCard>
      <PrimaryButton
        label={t('home.startParikrama')}
        icon={<Footprints size={22} color={colors.onPrimary} />}
        onPress={begin}
        loading={starting}
      />
      {modal}
    </View>
  );
}

/** The Yatra tab: start a journey, or control the one in progress. */
export function YatraScreen() {
  const { t } = useTranslation();
  const { language } = useTheme();
  const router = useRouter();
  const open = useYatraStore((s) => s.open);
  const stats = useYatraStore((s) => s.stats);
  const refresh = useYatraStore((s) => s.refresh);
  const [foregroundOnly, setForegroundOnly] = useState(false);
  const intl = intlLocaleFor(language);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  return (
    <AppScreen>
      <AppHeader title={t('modules.yatra.name')} />
      {open ? (
        <ActiveJourney session={open} foregroundOnly={foregroundOnly} />
      ) : (
        <StartPanel onForegroundOnly={setForegroundOnly} />
      )}

      {stats.savedCount > 0 ? (
        <SpiritualCard style={styles.statsCard}>
          <View style={styles.statsRow}>
            <Stat label={t('yatra.statsSaved')} value={String(stats.savedCount)} />
            <Stat label={t('yatra.statsCompleted')} value={String(stats.completedCount)} />
          </View>
          <View style={styles.statsRow}>
            <Stat
              label={t('yatra.statsGps')}
              value={t('yatra.km', { value: formatKm(stats.gpsDistanceM, intl) })}
            />
            <Stat
              label={t('yatra.statsManual')}
              value={t('yatra.km', { value: formatKm(stats.manualDistanceM, intl) })}
            />
          </View>
        </SpiritualCard>
      ) : null}

      <View style={styles.links}>
        <SecondaryButton
          label={t('yatra.historyCta')}
          onPress={() => router.push('/journey/history')}
        />
        {!open ? (
          <SecondaryButton
            label={t('yatra.manualCta')}
            onPress={() => router.push('/journey/manual')}
          />
        ) : null}
      </View>
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  gap: { gap: spacing.md },
  grow: { flex: 1 },
  chipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  state: {
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
  },
  statsRow: { flexDirection: 'row', gap: spacing.md, marginVertical: spacing.sm },
  stat: { flex: 1, gap: 2 },
  statsCard: { marginTop: spacing.lg },
  links: { gap: spacing.sm, marginTop: spacing.lg },
});
