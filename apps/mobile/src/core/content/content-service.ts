import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { identityRepository } from '@/core/identity/identity-repository';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';
import { listChoices, listContent, seedContentOnce, setChoice, type ChoiceKind, type ContentItem } from './content-sql';
import type { ContentKind } from './content-types';
import { SEED_CONTENT } from './seed';

const log = createLogger('content');
let seeding: Promise<void> | null = null;

/** Adds the sample library once per device, before the first read. Never throws. */
export function ensureContentSeeded(): Promise<void> {
  seeding ??= (async () => {
    try {
      const { db } = await getDatabase();
      await seedContentOnce(db, SEED_CONTENT, new Date().toISOString());
    } catch (error) {
      log.warn('could not seed the sample content', error);
      seeding = null; // try again on the next read instead of staying empty until the app restarts
    }
  })();
  return seeding;
}

/** The items of one kind, reloaded every time the screen comes into focus (so edits show at once). */
export function useContentList(kind: ContentKind): { items: ContentItem[]; loaded: boolean } {
  const [items, setItems] = useState<ContentItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      void (async () => {
        try {
          await ensureContentSeeded();
          const { db } = await getDatabase();
          const rows = await listContent(db, kind);
          if (!cancelled) {
            setItems(rows);
            setLoaded(true);
          }
        } catch (error) {
          log.warn('could not read content', error);
          if (!cancelled) setLoaded(true);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [kind]),
  );
  return { items, loaded };
}

/** What this person chose in a preview (joined, RSVP, interested), saved on this phone only. */
export function useChoices(kind: ChoiceKind): { chosen: ReadonlySet<string>; toggle: (refId: string) => Promise<void> } {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      void (async () => {
        try {
          const owner = await identityRepository.ensureActiveOwner();
          const { db } = await getDatabase();
          const set = await listChoices(db, owner.id, kind);
          if (!cancelled) setChosen(set);
        } catch (error) {
          log.warn('could not read choices', error);
        }
      })();
      return () => {
        cancelled = true;
      };
    }, [kind]),
  );
  const toggle = useCallback(
    async (refId: string) => {
      try {
        const owner = await identityRepository.ensureActiveOwner();
        const { db } = await getDatabase();
        const on = !chosen.has(refId);
        await setChoice(db, owner.id, kind, refId, on, new Date().toISOString());
        setChosen(await listChoices(db, owner.id, kind));
      } catch (error) {
        log.warn('could not save the choice', error);
      }
    },
    [chosen, kind],
  );
  return { chosen, toggle };
}
