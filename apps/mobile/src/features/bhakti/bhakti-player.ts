import { create } from 'zustand';
import { optionalModules } from '@/core/native/optional-modules';
import { audioUrl } from './bhakti-api';
import type { AudioVariant } from './bhakti-logic';

/** One playable item of the music player. `real` = a human recording; `synthetic` = a computer-generated voice. */
export interface Track {
  id: string;
  compositionId: string;
  title: string;
  subtitle: string;
  artworkUri: string | null;
  variant: AudioVariant;
  real: boolean;
}

export type RepeatMode = 'off' | 'all' | 'one';
/** Chant counter choices (how many times the open recording repeats before it stops) and sleep timer choices (minutes). 0 = off. */
export const CHANT_STEPS = [0, 11, 21, 108] as const;
export const SLEEP_STEPS = [0, 15, 30, 60] as const;

interface PlayerState {
  queue: Track[];
  index: number;
  playing: boolean;
  loading: boolean;
  failed: boolean;
  position: number; // seconds
  duration: number; // seconds
  shuffle: boolean;
  repeat: RepeatMode;
  /** Chant counter: the recording repeats this many times and then stops (0 = off); `chantDone` counts the finished repetitions. */
  chantTarget: number;
  chantDone: number;
  /** Sleep timer in minutes (0 = off): playback pauses when it runs out. */
  sleepMinutes: number;
  current(): Track | undefined;
  playQueue(queue: Track[], index: number): void;
  toggle(): void;
  next(): void;
  previous(): void;
  seek(seconds: number): void;
  toggleShuffle(): void;
  cycleRepeat(): void;
  cycleChant(): void;
  cycleSleep(): void;
  removeAt(index: number): void;
  close(): void;
}

type Player = ReturnType<typeof import('expo-audio').createAudioPlayer>;
let player: Player | null = null;
let sub: { remove(): void } | null = null;
let ticket = 0; // ignores a slow URL lookup when the person has already moved to another track
let sleepTimer: ReturnType<typeof setTimeout> | null = null;
const clearSleep = () => {
  if (sleepTimer) clearTimeout(sleepTimer);
  sleepTimer = null;
};

function ensurePlayer(onStatus: (s: { currentTime: number; duration: number; playing: boolean; didJustFinish: boolean }) => void): Player | null {
  if (player) return player;
  const audio = optionalModules.audio();
  if (!audio) return null;
  void audio.setAudioModeAsync({ playsInSilentMode: true, allowsRecording: false, shouldPlayInBackground: true }).catch(() => undefined);
  player = audio.createAudioPlayer(null, { updateInterval: 500 });
  sub = player.addListener('playbackStatusUpdate', onStatus);
  return player;
}

export const useBhaktiPlayer = create<PlayerState>((set, get) => {
  const onStatus = (s: { currentTime: number; duration: number; playing: boolean; didJustFinish: boolean }) => {
    set({ position: s.currentTime, duration: s.duration > 0 ? s.duration : get().duration, playing: s.playing });
    if (!s.didJustFinish) return;
    const { chantTarget, chantDone } = get();
    if (chantTarget > 0) {
      // Chant counter: repeat the same recording until the chosen number of repetitions is complete, then stop.
      if (chantDone + 1 < chantTarget) {
        set({ chantDone: chantDone + 1 });
        void player?.seekTo(0);
        player?.play();
      } else {
        set({ chantDone: 0, playing: false });
      }
      return;
    }
    advance(true);
  };

  const load = (i: number) => {
    const { queue } = get();
    const track = queue[i];
    if (!track) return;
    const mine = ++ticket;
    set({ index: i, loading: true, failed: false, position: 0, duration: track.variant.durationMs / 1000, chantDone: 0 });
    void audioUrl(track.variant).then((url) => {
      if (mine !== ticket) return;
      const p = ensurePlayer(onStatus);
      if (!url || !p) {
        set({ loading: false, failed: true, playing: false });
        return;
      }
      p.replace({ uri: url });
      p.play();
      try {
        p.setActiveForLockScreen(true, { title: track.title, artist: track.subtitle });
      } catch {
        // lock-screen controls are optional
      }
      set({ loading: false });
    });
  };

  const advance = (auto: boolean) => {
    const { queue, index, repeat, shuffle } = get();
    if (queue.length === 0) return;
    if (auto && repeat === 'one') return load(index);
    if (shuffle && queue.length > 1) {
      let n = index;
      while (n === index) n = Math.floor(Math.random() * queue.length);
      return load(n);
    }
    if (index + 1 < queue.length) return load(index + 1);
    if (repeat === 'all' || !auto) return load(0);
    set({ playing: false });
  };

  return {
    queue: [],
    index: 0,
    playing: false,
    loading: false,
    failed: false,
    position: 0,
    duration: 0,
    shuffle: false,
    repeat: 'off',
    chantTarget: 0,
    chantDone: 0,
    sleepMinutes: 0,
    current: () => get().queue[get().index],
    playQueue: (queue, index) => {
      set({ queue });
      load(index);
    },
    toggle: () => {
      const p = player;
      if (!p) return;
      if (get().playing) p.pause();
      else {
        const { duration, position } = get();
        if (duration > 0 && position >= duration - 0.15) void p.seekTo(0);
        p.play();
      }
    },
    next: () => advance(false),
    previous: () => {
      if (get().position > 3 || get().index === 0) {
        void player?.seekTo(0);
        return;
      }
      load(get().index - 1);
    },
    seek: (seconds) => {
      void player?.seekTo(Math.max(0, seconds));
      set({ position: Math.max(0, seconds) });
    },
    toggleShuffle: () => set({ shuffle: !get().shuffle }),
    cycleRepeat: () => set({ repeat: ({ off: 'all', all: 'one', one: 'off' } as const)[get().repeat] }),
    cycleChant: () => {
      const at = CHANT_STEPS.indexOf(get().chantTarget as (typeof CHANT_STEPS)[number]);
      set({ chantTarget: CHANT_STEPS[(at + 1) % CHANT_STEPS.length] ?? 0, chantDone: 0 });
    },
    cycleSleep: () => {
      const at = SLEEP_STEPS.indexOf(get().sleepMinutes as (typeof SLEEP_STEPS)[number]);
      const minutes = SLEEP_STEPS[(at + 1) % SLEEP_STEPS.length] ?? 0;
      clearSleep();
      set({ sleepMinutes: minutes });
      if (minutes > 0) {
        sleepTimer = setTimeout(() => {
          sleepTimer = null;
          try {
            player?.pause();
          } catch {
            // already released
          }
          set({ sleepMinutes: 0 });
        }, minutes * 60_000);
      }
    },
    removeAt: (i) => {
      const { queue, index } = get();
      if (i < 0 || i >= queue.length) return;
      const rest = queue.filter((_, n) => n !== i);
      if (rest.length === 0) return get().close();
      if (i === index) {
        // The playing track was removed: continue with the one that took its place (or the last one).
        set({ queue: rest });
        return load(Math.min(i, rest.length - 1));
      }
      set({ queue: rest, index: i < index ? index - 1 : index });
    },
    close: () => {
      ticket++;
      clearSleep();
      try {
        player?.pause();
        player?.clearLockScreenControls?.();
      } catch {
        // already released
      }
      sub?.remove();
      sub = null;
      player?.remove();
      player = null;
      set({ queue: [], index: 0, playing: false, loading: false, failed: false, position: 0, duration: 0, chantTarget: 0, chantDone: 0, sleepMinutes: 0 });
    },
  };
});
