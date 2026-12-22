import type { ContentItem } from '@/core/content/content-sql';
import { createLogger } from '@/core/telemetry/logger';
import { bhaktiClient } from '../bhakti/bhakti-api';
import { rowToContentItem, storiesSelect, type RemoteStoryRow } from './stories-remote-logic';

const log = createLogger('shravan-stories');

/** How many stories one request brings; the list asks for the next page when the reader scrolls near its end. */
export const STORIES_PAGE_SIZE = 10;

export interface StoriesPage {
  items: ContentItem[];
  /** The offset of the next page, or null when the server has no more stories. */
  next: number | null;
}

const pages = new Map<string, StoriesPage>();

/**
 * One page of the stories stored on the server (published ones; development and preview builds also get drafts), with the
 * narration in `lang`, starting at `offset`. Returns null when the server cannot be reached (the screens keep what they have).
 */
export async function fetchRemoteStoriesPage(lang: string, offset: number): Promise<StoriesPage | null> {
  const key = `${lang}:${offset}`;
  const hit = pages.get(key);
  if (hit) return hit;
  const db = bhaktiClient();
  if (!db) return null;
  try {
    const { data, error } = await db
      .from('brij_stories')
      .select(storiesSelect(lang))
      .order('sort_priority', { ascending: true })
      .order('id', { ascending: true })
      .range(offset, offset + STORIES_PAGE_SIZE - 1);
    if (error) {
      log.warn('stories page failed', { code: error.code });
      return null;
    }
    const rows = data as unknown as RemoteStoryRow[];
    const items = rows.map((r) => rowToContentItem(r, lang)).filter((x): x is ContentItem => x !== null);
    // A full page means there may be more; the offset counts server rows, including any that were skipped as unusable.
    const page: StoriesPage = { items, next: rows.length === STORIES_PAGE_SIZE ? offset + rows.length : null };
    pages.set(key, page);
    return page;
  } catch (e) {
    log.warn('stories page threw', { message: String((e as Error)?.message ?? e) });
    return null;
  }
}

/** Stories by id (a story opened from history or a link may not be on a page the reader has reached yet). */
export async function fetchRemoteStoriesByIds(lang: string, ids: readonly string[]): Promise<ContentItem[]> {
  const db = bhaktiClient();
  if (!db || ids.length === 0) return [];
  try {
    const { data, error } = await db.from('brij_stories').select(storiesSelect(lang)).in('id', [...ids]);
    if (error) {
      log.warn('stories by id failed', { code: error.code });
      return [];
    }
    return (data as unknown as RemoteStoryRow[]).map((r) => rowToContentItem(r, lang)).filter((x): x is ContentItem => x !== null);
  } catch (e) {
    log.warn('stories by id threw', { message: String((e as Error)?.message ?? e) });
    return [];
  }
}
