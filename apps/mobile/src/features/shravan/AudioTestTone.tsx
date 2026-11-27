import { randomUUID } from 'expo-crypto';
import { Pause, Play, Square } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { identityRepository } from '@/core/identity/identity-repository';
import { optionalModules } from '@/core/native/optional-modules';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { useTheme } from '@/theme/ThemeProvider';
import { recordListen } from './listening-sql';

const log = createLogger('audio-test-tone');
const TEST_TONE = require('../../../assets/audio/dev-test-tone.wav') as number;

/**
 * DIAGNOSTICS ONLY: plays a synthetic tone to check the audio engine (background playback, lock screen,
 * interruptions) on a real phone. It is not content and is not part of any consumer screen.
 */
export function AudioTestTone() {
  const { colors } = useTheme();
  const audio = optionalModules.audio();
  const player = useRef<import('expo-audio').AudioPlayer | null>(null);
  const subscription = useRef<{ remove: () => void } | null>(null);
  const session = useRef<{ id: string; startedAt: string; playedMs: number; lastTick: number | null; completed: boolean } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);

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
          itemId: 'dev-test-tone',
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
      await audio.setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' });
      const p = audio.createAudioPlayer(TEST_TONE);
      player.current = p;
      session.current = { id: randomUUID(), startedAt: new Date().toISOString(), playedMs: 0, lastTick: null, completed: false };
      subscription.current = p.addListener('playbackStatusUpdate', (status) => {
        setPlaying(status.playing);
        const s = session.current;
        if (!s) return;
        const now = Date.now();
        if (status.playing && s.lastTick !== null) s.playedMs += Math.min(now - s.lastTick, 2500);
        s.lastTick = status.playing ? now : null;
        if (status.didJustFinish) {
          s.completed = true;
          void finish().then(() => {
            setStarted(false);
            setPlaying(false);
          });
        }
      });
      p.setActiveForLockScreen(true, { title: 'Test tone', artist: 'Mera Brij' });
      p.play();
      setStarted(true);
    } catch (error) {
      log.warn('could not start playback', error);
      await finish();
      setStarted(false);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <AppText weight="bold">Audio engine test</AppText>
      <AppText variant="small" color="textSecondary">
        A 24-second synthetic tone. Lock the phone or switch apps while it plays to check background audio and
        the lock-screen controls. Not content.
      </AppText>
      {!audio ? (
        <AppText variant="small" color="textSecondary">
          This build has no audio module.
        </AppText>
      ) : !started ? (
        <PrimaryButton label="Play test tone" icon={<Play size={20} color={colors.onPrimary} />} onPress={() => void start()} />
      ) : (
        <View style={styles.row}>
          <View style={styles.grow}>
            <PrimaryButton
              label={playing ? 'Pause' : 'Play'}
              icon={playing ? <Pause size={20} color={colors.onPrimary} /> : <Play size={20} color={colors.onPrimary} />}
              onPress={() => (player.current?.playing ? player.current.pause() : player.current?.play())}
            />
          </View>
          <SecondaryButton
            label="Stop"
            icon={<Square size={18} color={colors.primary} />}
            onPress={async () => {
              await finish();
              setStarted(false);
              setPlaying(false);
            }}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  grow: { flex: 1 },
});
