import { Play, Square } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { radius, spacing } from '@mera-braj/design-tokens';
import { AppText } from '@/components/AppText';
import { PrimaryButton, SecondaryButton } from '@/components/Buttons';
import { optionalModules } from '@/core/native/optional-modules';
import { useTheme } from '@/theme/ThemeProvider';
import {
  AUTO_TARGETS,
  autoShouldContinue,
  emptyRepetitions,
  onClipFinished,
  onTap,
  type AutoTarget,
  type RepetitionState,
} from './repetition-counter';

/**
 * DEVELOPMENT POC ONLY (shown in Diagnostics, which production builds hide). Streams or downloads a few
 * development samples from a LOCAL server (never bundled into the app) to check expo-audio on a real phone:
 * play/pause/seek, offline playback from a downloaded file, single-clip rapid taps, automatic repetitions,
 * lock screen, interruptions. It does NOT touch Daily Naam Jap, its counts, or its sound settings.
 * English only on purpose (developer tool). Not content; nothing here is a published recording.
 */
const nowMs = () => Date.now();
type Player = import('expo-audio').AudioPlayer;
interface Sample { id: string; compositionId: string; variant: string; voiceType: string; path: string; durationSec: number }

export function BhaktiAudioPoc() {
  const { colors } = useTheme();
  const audio = optionalModules.audio();
  const fsm = optionalModules.fileSystem();
  const [base, setBase] = useState(process.env.EXPO_PUBLIC_BHAKTI_POC_BASE_URL ?? 'http://192.168.1.10:8099/');
  const [samples, setSamples] = useState<Sample[]>([]);
  const [sel, setSel] = useState<Sample | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [reps, setReps] = useState<RepetitionState>(emptyRepetitions());
  const [auto, setAuto] = useState<{ target: AutoTarget } | null>(null);
  const [status, setStatus] = useState('idle');
  const player = useRef<Player | null>(null);
  const sub = useRef<{ remove: () => void } | null>(null);
  const playingRef = useRef(false);
  /** When the current clip last (re)started, in ms. The player's `playing` flag flickers during a seek, so "still sounding" is judged by elapsed time. */
  const startedAt = useRef(0);
  /** Burst report: counters at "Start burst", so a test run reports its own deltas instead of cumulative numbers. */
  const burstStart = useRef<RepetitionState | null>(null);
  const autoRef = useRef<{ target: AutoTarget } | null>(null);
  const repsRef = useRef(reps);
  const note = useCallback((m: string) => setLog((l) => [`${new Date().toLocaleTimeString()} ${m}`, ...l].slice(0, 10)), []);

  const release = useCallback(() => {
    sub.current?.remove();
    sub.current = null;
    try {
      player.current?.setActiveForLockScreen(false);
      player.current?.remove();
    } catch {
      /* already released */
    }
    player.current = null;
    playingRef.current = false;
  }, []);
  useEffect(() => release, [release]);

  const load = async () => {
    try {
      const r = await fetch(`${base}manifest.json`);
      const j = (await r.json()) as { items: Sample[] };
      setSamples(j.items);
      note(`manifest ok: ${j.items.length} items`);
    } catch (e) {
      note(`manifest FAILED: ${String(e)}`);
    }
  };

  const open = async (s: Sample, local?: string) => {
    if (!audio) return note('no audio module in this build');
    release();
    repsRef.current = emptyRepetitions();
    setReps(repsRef.current);
    setSel(s);
    await audio.setAudioModeAsync({ playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'doNotMix' });
    const src = local ?? `${base}${encodeURI(s.path)}`;
    const p = audio.createAudioPlayer(src);
    player.current = p;
    sub.current = p.addListener('playbackStatusUpdate', (st) => {
      if (st.playing !== playingRef.current) note(st.playing ? 'playing' : `not playing (t=${st.currentTime.toFixed(1)}s)`);
      playingRef.current = st.playing;
      setStatus(`${st.playing ? 'playing' : 'paused'} ${st.currentTime.toFixed(1)}/${st.duration.toFixed(1)}s ${st.isBuffering ? 'buffering' : ''}`);
      if (st.didJustFinish) {
        repsRef.current = onClipFinished(repsRef.current);
        setReps(repsRef.current);
        const a = autoRef.current;
        if (a && autoShouldContinue(repsRef.current.completed, a.target)) {
          startedAt.current = nowMs();
          void p.seekTo(0).then(() => p.play());
        } else if (a) {
          autoRef.current = null;
          setAuto(null);
          note(`automatic jaap finished: ${repsRef.current.completed} completed`);
        }
      }
    });
    p.setActiveForLockScreen(true, { title: s.compositionId, artist: 'Bhakti Sangrah POC' });
    note(`opened ${local ? 'DOWNLOADED FILE' : 'stream'} ${s.id}`);
  };

  const download = async (s: Sample) => {
    if (!fsm) return note('no file-system module');
    try {
      const dir = new fsm.Directory(fsm.Paths.document, 'bhakti-poc');
      dir.create({ intermediates: true, idempotent: true });
      const file = await fsm.File.downloadFileAsync(`${base}${encodeURI(s.path)}`, dir, { idempotent: true });
      note(`downloaded ${file.size} bytes -> ${file.uri}`);
      await open(s, file.uri);
    } catch (e) {
      note(`download FAILED: ${String(e)}`);
    }
  };

  const tap = () => {
    const p = player.current;
    if (!p) return;
    // The player's `playing` flag flickers during a seek, so "still sounding" is judged by elapsed time.
    const stillSounding = nowMs() - startedAt.current < p.duration * 1000 - 50;
    repsRef.current = onTap(repsRef.current, stillSounding);
    setReps(repsRef.current);
    startedAt.current = nowMs();
    void p.seekTo(0).then(() => p.play()); // same restart-on-tap approach as Daily Naam Jap
  };
  const burstBegin = () => {
    burstStart.current = { ...repsRef.current };
    note('burst started');
  };
  const burstReport = () => {
    const b = burstStart.current;
    if (!b) return note('press "Start burst" first');
    const r = repsRef.current;
    const taps = r.taps - b.taps, cut = r.restarted - b.restarted, done = r.completed - b.completed;
    // taps = inputs. cut short = taps that restarted a clip still sounding. fresh = taps that started a clip from silence.
    note(`BURST: ${taps} taps = ${cut} cut short + ${taps - cut} fresh starts; ${done} repetitions played to the end`);
  };
  const speedTest = (rate: number) => {
    const p = player.current;
    if (!p) return;
    p.setPlaybackRate(rate);
    void p.seekTo(0).then(() => {
      p.play();
      // Skip the start-up latency, then compare media time with wall time over a 5 s window while actually playing.
      setTimeout(() => {
        const t0 = nowMs(), m0 = p.currentTime;
        setTimeout(() => {
          const wall = (nowMs() - t0) / 1000, media = p.currentTime - m0;
          note(`SPEED ${rate}x: media advanced ${media.toFixed(2)} s in ${wall.toFixed(2)} s wall => measured ${(media / wall).toFixed(2)}x`);
        }, 5000);
      }, 2500);
    });
  };
  const startAuto = (target: AutoTarget) => {
    const p = player.current;
    if (!p) return;
    repsRef.current = emptyRepetitions();
    setReps(repsRef.current);
    autoRef.current = { target };
    setAuto({ target });
    startedAt.current = nowMs();
    void p.seekTo(0).then(() => p.play());
  };
  const stopAuto = () => {
    autoRef.current = null;
    setAuto(null);
    player.current?.pause();
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <AppText weight="bold">Bhakti Sangrah audio POC (development only)</AppText>
      <AppText variant="small" color="textSecondary">
        Run `python -m http.server 8099` inside data/bhakti-sangrah/audio-poc on the PC, put the PC address below, then Load.
        Not content; not Daily Naam Jaap.
      </AppText>
      <TextInput value={base} onChangeText={setBase} autoCapitalize="none" style={[styles.input, { borderColor: colors.border, color: colors.text }]} />
      <SecondaryButton label="Load sample list" onPress={() => void load()} />
      {sel ? (
        <>
          <AppText variant="small">Selected: {sel.id}</AppText>
          <AppText variant="small" color="textSecondary">{status}</AppText>
          <View style={styles.row}>
            <SecondaryButton label="Play" icon={<Play size={16} color={colors.primary} />} onPress={() => player.current?.play()} />
            <SecondaryButton label="Pause" onPress={() => player.current?.pause()} />
            <SecondaryButton label="-10s" onPress={() => void player.current?.seekTo(Math.max(0, (player.current?.currentTime ?? 0) - 10))} />
            <SecondaryButton label="+10s" onPress={() => void player.current?.seekTo((player.current?.currentTime ?? 0) + 10)} />
            <SecondaryButton label="1x/0.75x" onPress={() => player.current?.setPlaybackRate(player.current.playbackRate === 1 ? 0.75 : 1)} />
          </View>
          <AppText weight="bold">Single-clip jaap test</AppText>
          <PrimaryButton label={`TAP — taps ${reps.taps} · played to the end ${reps.completed} · cut short by next tap ${reps.restarted}`} onPress={tap} />
          <AppText variant="small" color="textSecondary">Taps are inputs. Cut short = a tap that restarted a clip still sounding. Played to the end = repetitions that finished (automatic ones too). They are different measurements, not exclusive categories of taps.</AppText>
          <View style={styles.row}>
            <SecondaryButton label="Start burst" onPress={burstBegin} />
            <SecondaryButton label="Burst report" onPress={burstReport} />
            <SecondaryButton label="Speed test 0.75x" onPress={() => speedTest(0.75)} />
            <SecondaryButton label="Speed test 1x" onPress={() => speedTest(1)} />
          </View>
          <View style={styles.row}>
            {AUTO_TARGETS.map((n) => (
              <SecondaryButton key={n} label={`Auto ${n}`} onPress={() => startAuto(n)} />
            ))}
            <SecondaryButton label="Auto ∞" onPress={() => startAuto(null)} />
            <SecondaryButton label="Stop" icon={<Square size={16} color={colors.primary} />} onPress={stopAuto} />
          </View>
          {auto ? <AppText variant="small">Automatic: target {auto.target ?? 'continuous'}, completed {reps.completed}</AppText> : null}
        </>
      ) : null}
      <AppText variant="small" weight="bold">Event log</AppText>
      {log.map((l, i) => (
        <AppText key={i} variant="small" color="textSecondary">{l}</AppText>
      ))}
      <SecondaryButton
        label="Stream a long clip (>60 s)"
        onPress={() => {
          const s = samples.find((x) => x.durationSec > 60);
          if (s) void open(s).then(() => player.current?.play());
          else note('no clip longer than 60 s in manifest');
        }}
      />
      {samples
        .filter((s) => s.variant.includes('jaap') || (s.voiceType === 'human' && s.durationSec < 60) || (s.variant === 'voice-only_slow-chant' && s.voiceType === 'male'))
        .slice(0, 16)
        .map((s) => (
          <View key={s.id} style={styles.row}>
            <AppText variant="small" style={styles.grow}>
              {s.compositionId} · {s.voiceType} · {s.variant} · {s.durationSec}s
            </AppText>
            <SecondaryButton label="Stream" onPress={() => void open(s).then(() => player.current?.play())} />
            <SecondaryButton label="Download" onPress={() => void download(s).then(() => player.current?.play())} />
          </View>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm, marginTop: spacing.xl },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, alignItems: 'center' },
  grow: { flex: 1, minWidth: 160 },
  input: { borderWidth: 1, borderRadius: radius.md, padding: spacing.sm },
});
