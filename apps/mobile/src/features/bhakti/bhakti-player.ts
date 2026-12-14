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
  current(): Track | undefined;
  playQueue(queue: Track[], index: number): void;
  toggle(): void;
  next(): void;
  previous(): void;
  seek(seconds: number): void;
  toggleShuffle(): void;
  cycleRepeat(): void;
  close(): void;
}

type Player = ReturnType<typeof import('expo-audio').createAudioPlayer>;
let player: Player | null = null;
let sub: { remove(): void } | null = null;
let ticket = 0; // ignores a slow URL lookup when the person has already moved to another track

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
    if (s.didJustFinish) advance(true);
  };

  const load = (i: number) => {
    const { queue } = get();
    const track = queue[i];
    if (!track) return;
    const mine = ++ticket;
    set({ index: i, loading: true, failed: false, position: 0, duration: track.variant.durationMs / 1000 });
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
    close: () => {
      ticket++;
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
      set({ queue: [], index: 0, playing: false, loading: false, failed: false, position: 0, duration: 0 });
    },
  };
});
