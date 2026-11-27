import { randomUUID } from 'expo-crypto';
import { Pause, Play, Square } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { StatusPill } from '@/components/StatusPill';
import { identityRepository } from '@/core/identity/identity-repository';
import { optionalModules } from '@/core/native/optional-modules';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { useTheme } from '@/theme/ThemeProvider';
import { listRecentListens, recordListen, type ListenRecord } from './listening-sql';
import { StoryLibrary } from './StoryLibrary';

const log = createLogger('shravan-preview');
const TEST_TONE_ID = 'dev-test-tone';
const TEST_TONE = require('../../../assets/audio/dev-test-tone.wav') as number;

const clock = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * DEVELOPMENT PREVIEW of the Shravan audio engine. It plays a synthetic test tone, not narration: there
 * are no reviewed scripts, recordings or rights yet, so no devotional content exists. It exists to
 * prove playback, background/lock-screen audio, interruption handling and listening history on a real
 * phone. It is shown only in development builds and never as real Braj Shravan content.
 */
export function ShravanPreview() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const audio = optionalModules.audio();
  const player = useRef<import('expo-audio').AudioPlayer | null>(null);
  const subscription = useRef<{ remove: () => void } | null>(null);
  const session = useRef<{ id: string; startedAt: string; playedMs: number; lastTick: number | null; completed: boolean } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [started, setStarted] = useState(false);
  const [history, setHistory] = useState<ListenRecord[]>([]);

  const reloadHistory = useCallback(async () => {
    try {
      const owner = await identityRepository.ensureActiveOwner();
      const { db } = await getDatabase();
      setHistory(await listRecentListens(db, owner.id, 5));
    } catch (error) {
      log.warn('could not read listening history', error);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const owner = await identityRepository.ensureActiveOwner();
        const { db } = await getDatabase();
        const rows = await listRecentListens(db, owner.id, 5);
        if (!cancelled) setHistory(rows);
      } catch (error) {
        log.warn('could not read listening history', error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  /** Writes the listen (time actually played) and releases the player and the lock-screen entry. */
  const finish = useCallback(async () => {
    const current = session.current;
    session.current = null;
    subscription.current?.remove();
    subscription.current = null;
    const p = player.current;
    player.current = null;
    try {
      p?.setActiveForLockScreen(false);
      p?.remove();
    } catch (error) {
      log.warn('could not release the player', error);
    }
    if (current) {
      try {
        const owner = await identityRepository.ensureActiveOwner();
        const { db } = await getDatabase();
        await recordListen(db, owner.id, {
          id: current.id,
          itemId: TEST_TONE_ID,
          startedAt: current.startedAt,
          playedMs: current.playedMs,
          completed: current.completed,
          isFixture: true,
        });
      } catch (error) {
        log.warn('could not save the listening record', error);
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      void finish();
    };
  }, [finish]);

  const start = async () => {
    if (!audio) return;
    try {
      await audio.setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
        interruptionMode: 'doNotMix',
      });
      const p = audio.createAudioPlayer(TEST_TONE);
      player.current = p;
      session.current = { id: randomUUID(), startedAt: new Date().toISOString(), playedMs: 0, lastTick: null, completed: false };
      subscription.current = p.addListener('playbackStatusUpdate', (status) => {
        setPlaying(status.playing);
        setPosition(status.currentTime);
        setDuration(status.duration);
        const s = session.current;
        if (!s) return;
        const now = Date.now();
        // count only time that was really playing; a gap over 2.5 s (a pause or interruption) adds nothing
        if (status.playing && s.lastTick !== null) s.playedMs += Math.min(now - s.lastTick, 2500);
        s.lastTick = status.playing ? now : null;
        if (status.didJustFinish) {
          s.completed = true;
          void finish().then(() => {
            setStarted(false);
            setPlaying(false);
            setPosition(0);
            return reloadHistory();
          });
        }
      });
      p.setActiveForLockScreen(true, { title: t('ui.shravanFixtureTitle'), artist: t('common.appName') });
      p.play();
      setStarted(true);
    } catch (error) {
      log.warn('could not start playback', error);
      await finish();
      setStarted(false);
    }
  };

  const toggle = () => {
    const p = player.current;
    if (!p) return;
    if (p.playing) p.pause();
    else p.play();
  };

  const stop = async () => {
    await finish();
    setStarted(false);
    setPlaying(false);
    setPosition(0);
    await reloadHistory();
  };

  return (
    <View style={styles.wrap}>
      <StatusPill label={t('ui.devPreviewBanner')} tone="warning" />
      <AppText color="textSecondary">{t('ui.shravanDevBody')}</AppText>
      <StoryLibrary />

      {!audio ? (
        <AppText color="textSecondary">{t('ui.shravanUnavailable')}</AppText>
      ) : (
        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <AppText variant="bodyLarge" weight="bold">
            {t('ui.shravanFixtureTitle')}
          </AppText>
          <AppText variant="small" color="textSecondary">
            {started ? `${clock(position)} / ${clock(duration)}` : t('ui.shravanFixtureHint')}
          </AppText>
          {!started ? (
            <PrimaryButton label={t('ui.shravanPlay')} icon={<Play size={20} color={colors.onPrimary} />} onPress={() => void start()} />
          ) : (
            <View style={styles.row}>
              <View style={styles.grow}>
                <PrimaryButton
                  label={playing ? t('ui.shravanPause') : t('ui.shravanPlay')}
                  icon={playing ? <Pause size={20} color={colors.onPrimary} /> : <Play size={20} color={colors.onPrimary} />}
                  onPress={toggle}
                />
              </View>
              <SecondaryButton
                label={t('ui.shravanStop')}
                icon={<Square size={18} color={colors.primary} />}
                onPress={() => void stop()}
              />
            </View>
          )}
        </View>
      )}

      <AppText variant="bodyLarge" weight="bold" accessibilityRole="header">
        {t('ui.shravanHistory')}
      </AppText>
      {history.length === 0 ? (
        <AppText variant="small" color="textSecondary">
          {t('ui.shravanHistoryEmpty')}
        </AppText>
      ) : (
        history.map((h) => (
          <AppText key={h.id} variant="small" color="textSecondary">
            {`${new Date(h.startedAt).toLocaleString()} · ${t('ui.shravanFixtureTitle')} · ${clock(h.playedMs / 1000)}${h.completed ? ' ✓' : ''}`}
          </AppText>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  card: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  grow: { flex: 1 },
});
