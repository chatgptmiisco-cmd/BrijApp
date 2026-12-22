import { useCallback, useEffect, useState } from 'react';
import { identityRepository } from '@/core/identity/identity-repository';
import { readFavourites, toggleFavourite, writeFavourites } from '@/core/presence/favourites';
import { getDatabase } from '@/core/storage/database';
import { createLogger } from '@/core/telemetry/logger';

const log = createLogger('favourites');

/** The hearted places of this person (saved on the phone) and a way to heart or un-heart one. */
export function useFavourites(): { has: (key: string) => boolean; toggle: (key: string) => void } {
  const [list, setList] = useState<string[]>([]);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const owner = await identityRepository.ensureActiveOwner();
        const { db } = await getDatabase();
        const stored = await readFavourites(db, owner.id);
        if (!cancelled) setList(stored);
      } catch (error) {
        log.warn('could not read favourites', error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  const toggle = useCallback((key: string) => {
    setList((current) => {
      const next = toggleFavourite(current, key);
      void (async () => {
        try {
          const owner = await identityRepository.ensureActiveOwner();
          const { db } = await getDatabase();
          await writeFavourites(db, owner.id, next, new Date().toISOString());
        } catch (error) {
          log.warn('could not save favourites', error);
        }
      })();
      return next;
    });
  }, []);
  return { has: (key) => list.includes(key), toggle };
}
