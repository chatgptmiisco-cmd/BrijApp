import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { Mic, Pause, Play, RotateCcw, Square } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppScreen } from '@/components/AppScreen';
import { AppText } from '@/components/AppText';
import { GhostButton, PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { SpiritualCard } from '@/components/Cards';
import { useToast } from '@/components/Toast';
import { optionalModules } from '@/core/native/optional-modules';
import { createLogger } from '@/core/telemetry/logger';
import { RoundBack } from '@/features/presence/town-ui';
import { useIdentityStore } from '@/stores/identity-store';
import { useTheme } from '@/theme/ThemeProvider';
import { defaultSettings } from './bhajan-catalogue';
import { storeRecording } from './bhajan-files';
import {
  formatDuration, levelFraction, MAX_RECORDING_MS, MIN_RECORDING_MS, qualityHint,
} from './bhajan-format';
import { bhajanRepository } from './bhajan-repository';
import { BhajanPlayer } from './bhajan-ui';

const log = createLogger('bhajan-record');
const BARS = 36;

type Phase = 'idle' | 'recording' | 'paused' | 'done';

export function RecordScreen() {
  const { t } = useTranslation();
  const audio = optionalModules.audio();
  const fs = optionalModules.fileSystem();
  return (
    <AppScreen gap={spacing.lg}>
      <View style={styles.head}>
        <RoundBack />
        <AppText variant="title" display accessibilityRole="header" style={styles.grow}>
          {t('bhajan.recordNew')}
        </AppText>
      </View>
      {audio && fs ? (
        <Recorder audio={audio} />
      ) : (
        <SpiritualCard>
          <AppText>{t('bhajan.needsUpdate')}</AppText>
        </SpiritualCard>
      )}
    </AppScreen>
  );
}

function Recorder({ audio }: { audio: typeof import('expo-audio') }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const router = useRouter();
  const toast = useToast();
  const ownerId = useIdentityStore((s) => s.ownerId);

  const recorder = audio.useAudioRecorder({
    ...audio.RecordingPresets.HIGH_QUALITY,
    numberOfChannels: 1,
    isMeteringEnabled: true,
  });
  const [phase, setPhaseState] = useState<Phase>('idle');
  const phaseRef = useRef<Phase>('idle');
  const setPhase = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  }, []);
  const [ms, setMs] = useState(0);
  const msRef = useRef(0);
  const [bars, setBars] = useState<number[]>(() => Array.from({ length: BARS }, () => 0));
  const [denied, setDenied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [doneUri, setDoneUri] = useState<string | null>(null);
  const stats = useRef({ sum: 0, n: 0, peak: -160 });
  const [hint, setHint] = useState<ReturnType<typeof qualityHint>>('unknown');

  const stopNow = useCallback(async (): Promise<string | null> => {
    try {
      await recorder.stop();
    } catch (error) {
      log.warn('stop failed', error);
    }
    return recorder.uri;
  }, [recorder]);

  // Real level and time, read from the recorder while it records.
  useEffect(() => {
    if (phase !== 'recording') return undefined;
    const id = setInterval(() => {
      const s = recorder.getStatus();
      msRef.current = s.durationMillis;
      setMs(s.durationMillis);
      if (s.metering !== undefined && Number.isFinite(s.metering)) {
        stats.current.sum += s.metering;
        stats.current.n += 1;
        stats.current.peak = Math.max(stats.current.peak, s.metering);
        setBars((b) => [...b.slice(1), levelFraction(s.metering)]);
        const { sum, n, peak } = stats.current;
        setHint(n > 8 ? qualityHint(sum / n, peak) : 'unknown');
      }
    }, 110);
    return () => clearInterval(id);
  }, [phase, recorder]);

  // Reached the longest allowed recording: stop cleanly.
  useEffect(() => {
    if (phase === 'recording' && ms >= MAX_RECORDING_MS) void finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ms, phase]);

  // Calls, notifications, switching apps: pause instead of losing or corrupting the recording.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active' && phaseRef.current === 'recording') {
        try {
          recorder.pause();
        } catch (error) {
          log.warn('pause on background failed', error);
        }
        setPhase('paused');
      }
    });
    return () => sub.remove();
  }, [recorder, setPhase]);

  // Leaving the screen mid-recording (back button, gesture) keeps what was sung as a draft.
  useEffect(() => {
    return () => {
      if ((phaseRef.current === 'recording' || phaseRef.current === 'paused') && ownerId) {
        const length = msRef.current;
        void (async () => {
          try {
            await recorder.stop();
            const uri = recorder.uri;
            if (uri && length >= MIN_RECORDING_MS) {
              const id = randomUUID();
              const stored = storeRecording(ownerId, id, uri);
              if (stored) {
                const n = (await bhajanRepository.list(ownerId)).length + 1;
                await bhajanRepository.add(ownerId, {
                  id, title: t('bhajan.defaultName', { n }), fileName: stored.fileName, durationMs: length,
                  source: 'recorded', settings: defaultSettings(),
                });
                toast.show(t('bhajan.autoSaved'));
              }
            }
          } catch (error) {
            log.warn('could not keep the recording after leaving', error);
          }
        })();
      }
    };
    // Runs once on unmount; the refs hold the live values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const start = async () => {
    setBusy(true);
    try {
      let perm = await audio.getRecordingPermissionsAsync();
      if (!perm.granted) perm = await audio.requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setDenied(true);
        return;
      }
      setDenied(false);
      await audio.setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      stats.current = { sum: 0, n: 0, peak: -160 };
      msRef.current = 0;
      setMs(0);
      setHint('unknown');
      setBars(Array.from({ length: BARS }, () => 0));
      setDoneUri(null);
      recorder.record();
      setPhase('recording');
    } catch (error) {
      log.warn('could not start recording', error);
      toast.show(t('bhajan.permDenied'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const togglePause = () => {
    try {
      if (phase === 'recording') {
        recorder.pause();
        setPhase('paused');
      } else if (phase === 'paused') {
        recorder.record();
        setPhase('recording');
      }
    } catch (error) {
      log.warn('pause or resume failed', error);
    }
  };

  async function finish() {
    const length = msRef.current;
    const uri = await stopNow();
    await audio.setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => undefined);
    if (!uri || length < MIN_RECORDING_MS) {
      toast.show(t('bhajan.tooShort'), 'error');
      setPhase('idle');
      return;
    }
    setDoneUri(uri);
    setPhase('done');
  }

  const save = async () => {
    if (!doneUri || !ownerId) return;
    setBusy(true);
    try {
      const id = randomUUID();
      const stored = storeRecording(ownerId, id, doneUri);
      if (!stored) throw new Error('store failed');
      const n = (await bhajanRepository.list(ownerId)).length + 1;
      await bhajanRepository.add(ownerId, {
        id, title: t('bhajan.defaultName', { n }), fileName: stored.fileName, durationMs: msRef.current,
        source: 'recorded', settings: defaultSettings(),
      });
      router.replace({ pathname: '/bhajan/[id]', params: { id } } as never);
    } catch (error) {
      log.warn('could not save the recording', error);
      toast.show(t('privacy.saveError'), 'error');
      setBusy(false);
    }
  };

  const status =
    phase === 'recording' ? t('bhajan.recRecording')
    : phase === 'paused' ? t('bhajan.recPaused')
    : phase === 'done' ? t('bhajan.recDone')
    : t('bhajan.recReady');

  const hintText = hint === 'quiet' ? t('bhajan.levelQuiet') : hint === 'loud' ? t('bhajan.levelLoud') : hint === 'good' ? t('bhajan.levelGood') : null;

  return (
    <>
      {denied ? (
        <SpiritualCard tone="tinted">
          <AppText variant="bodyLarge" display color="heading">{t('bhajan.permTitle')}</AppText>
          <AppText color="textSecondary">{t('bhajan.permDenied')}</AppText>
          <SecondaryButton label={t('bhajan.openSettings')} onPress={() => void Linking.openSettings()} />
        </SpiritualCard>
      ) : null}

      <View style={styles.stage} accessibilityLiveRegion="polite">
        <AppText variant="caption" color="textSecondary" accessibilityLabel={status}>{status}</AppText>
        <AppText variant="metric" color="heading" maxScale={1.3}>
          {formatDuration(ms)}
        </AppText>
        <View
          style={styles.bars}
          accessible
          accessibilityLabel={t('bhajan.levelLabel')}
          accessibilityValue={{ text: hintText ?? status }}
        >
          {bars.map((b, i) => (
            <View
              key={i}
              style={[
                styles.bar,
                { height: 6 + b * 58, backgroundColor: phase === 'recording' ? colors.primary : colors.separator },
              ]}
            />
          ))}
        </View>
        {hintText ? (
          <AppText variant="small" weight="semibold" color={hint === 'good' ? 'success' : 'warning'}>
            {hintText}
          </AppText>
        ) : null}
      </View>

      {phase === 'idle' ? (
        <>
          <PrimaryButton
            label={t('bhajan.start')}
            icon={<Mic size={22} color={colors.onPrimary} />}
            loading={busy}
            onPress={() => void start()}
          />
          <SpiritualCard>
            <AppText variant="bodyLarge" display color="heading">{t('bhajan.tipsTitle')}</AppText>
            {(['tip1', 'tip2', 'tip3', 'tip4', 'tip5'] as const).map((k) => (
              <AppText key={k} color="textSecondary">{`• ${t(`bhajan.${k}`)}`}</AppText>
            ))}
          </SpiritualCard>
        </>
      ) : null}

      {phase === 'recording' || phase === 'paused' ? (
        <View style={styles.controls}>
          <SecondaryButton
            label={phase === 'paused' ? t('bhajan.resume') : t('bhajan.pause')}
            icon={phase === 'paused' ? <Play size={20} color={colors.primary} /> : <Pause size={20} color={colors.primary} />}
            onPress={togglePause}
          />
          <PrimaryButton
            label={t('bhajan.stop')}
            icon={<Square size={18} color={colors.onPrimary} fill={colors.onPrimary} />}
            onPress={() => void finish()}
          />
        </View>
      ) : null}

      {phase === 'done' && doneUri ? (
        <>
          <BhajanPlayer uri={doneUri} label={t('bhajan.original')} />
          <PrimaryButton label={t('bhajan.saveContinue')} loading={busy} onPress={() => void save()} />
          <GhostButton
            label={t('bhajan.again')}
            icon={<RotateCcw size={18} color={colors.primary} />}
            onPress={() => {
              setDoneUri(null);
              setPhase('idle');
              setMs(0);
            }}
          />
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grow: { flex: 1 },
  stage: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
  bars: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 70 },
  bar: { width: 5, borderRadius: radius.pill },
  controls: { gap: spacing.md },
});
