import { track } from '@/core/analytics/analytics-runtime';
import { randomUUID } from 'expo-crypto';
import { create } from 'zustand';
import { identityRepository } from '@/core/identity/identity-repository';
import { optionalModules } from '@/core/native/optional-modules';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { recordListen } from './listening-sql';
import { speechLanguageFor, type StoryLang } from './stories';

const log = createLogger('shravan-playback');
const nowMs = () => Date.now();

export interface NowPlaying {
  readonly storyId: string;
  readonly title: string;
  readonly region: string;
  readonly lang: StoryLang;
  readonly startedMs: number;
  /** Development sample content: never counted as real devotional listening. */
  readonly sample: boolean;
}

interface Session extends NowPlaying {
  readonly id: string;
  readonly startedAt: string;
}

interface PlaybackState {
  readonly current: NowPlaying | null;
  /** False when this build cannot read aloud (no speech module). */
  available(): boolean;
  play(input: { storyId: string; title: string; region: string; lang: StoryLang; text: string; sample: boolean }): Promise<boolean>;
  stop(): Promise<void>;
}

let session: Session | null = null;

async function save(completed: boolean): Promise<void> {
  const s = session;
  session = null;
  if (!s) return;
  if (!s.sample) track('story_complete', { story_id: s.storyId, seconds: Math.round((nowMs() - s.startedMs) / 1000), finished: completed });
  try {
    const owner = await identityRepository.ensureActiveOwner();
    const { db } = await getDatabase();
    await recordListen(db, owner.id, {
      id: s.id,
      itemId: s.storyId,
      startedAt: s.startedAt,
      playedMs: nowMs() - s.startedMs,
      completed,
      isFixture: s.sample,
    });
  } catch (error) {
    log.warn('could not save the listening record', error);
  }
}

/**
 * ONE playback service for the whole app (catalogue, details, full player, mini-player). A story with
 * only text is read aloud by the phone's own speech voice; nothing here pretends a recording exists.
 * At most one story plays at a time, and the time actually played is saved to listening history.
 */
export const usePlaybackStore = create<PlaybackState>()((set) => ({
  current: null,

  available: () => optionalModules.speech() !== null,

  async play({ storyId, title, region, lang, text, sample }) {
    const speech = optionalModules.speech();
    if (!speech) return false;
    if (session) {
      await speech.stop();
      await save(false);
    }
    const startedMs = nowMs();
    session = { id: randomUUID(), startedAt: new Date().toISOString(), storyId, title, region, lang, startedMs, sample };
    if (!sample) track('story_play', { story_id: storyId });
    set({ current: { storyId, title, region, lang, startedMs, sample } });
    const end = (completed: boolean) => {
      // ignore callbacks of a story that was already replaced
      if (session?.storyId !== storyId) return;
      set({ current: null });
      void save(completed);
    };
    speech.speak(text, {
      language: speechLanguageFor(lang),
      onDone: () => end(true),
      onStopped: () => end(false),
      onError: () => end(false),
    });
    return true;
  },

  async stop() {
    const speech = optionalModules.speech();
    await speech?.stop();
    if (session) {
      set({ current: null });
      await save(false);
    }
  },
}));
