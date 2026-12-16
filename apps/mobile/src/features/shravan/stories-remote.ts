import type { ContentItem } from '@/core/content/content-sql';
import { createLogger } from '@/core/telemetry/logger';
import { bhaktiClient } from '../bhakti/bhakti-api';
import { rowToContentItem, storiesSelect, type RemoteStoryRow } from './stories-remote-logic';

const log = createLogger('shravan-stories');
const cache = new Map<string, ContentItem[]>();

/**
 * The stories stored on the server (published ones; development and preview builds also get drafts), with the narration in `lang`.
 * Returns null when the server cannot be reached (the screens then keep what they have) and a list, possibly empty, otherwise.
 * One request per language per app run: the list is small (titles plus one script each).
 */
export async function fetchRemoteStories(lang: string): Promise<ContentItem[] | null> {
  const hit = cache.get(lang);
  if (hit) return hit;
  const db = bhaktiClient();
  if (!db) return null;
  try {
    const { data, error } = await db
      .from('brij_stories')
      .select(storiesSelect(lang))
      .order('sort_priority', { ascending: true })
      .order('id', { ascending: true })
      .limit(200);
    if (error) {
      log.warn('stories query failed', { code: error.code });
      return null;
    }
    const items = (data as unknown as RemoteStoryRow[]).map((r) => rowToContentItem(r, lang)).filter((x): x is ContentItem => x !== null);
    cache.set(lang, items);
    return items;
  } catch (e) {
    log.warn('stories fetch threw', { message: String((e as Error)?.message ?? e) });
    return null;
  }
}
