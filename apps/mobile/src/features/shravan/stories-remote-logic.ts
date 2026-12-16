import type { ContentItem } from '../../core/content/content-sql.ts';
import { LANGS } from '../../core/content/content-types.ts';

/** One row of public.brij_stories as the list query returns it: all titles, but the narration in ONE language only (`text`). */
export interface RemoteStoryRow {
  id: string;
  title: Record<string, string> | null;
  region: string | null;
  category: string | null;
  status: string | null;
  text: string | null;
}

/**
 * Turns a server row into the same shape the local sample stories have, so the existing Stories screens (list, details, player,
 * history) work unchanged. Only published stories count as real content; a draft (seen in development / preview builds only)
 * is flagged `sample`, which keeps it out of real devotional listening totals and shows the "not reviewed" note.
 */
export function rowToContentItem(row: RemoteStoryRow, lang: string): ContentItem | null {
  const title = row.title ?? {};
  const hasTitle = LANGS.some((l) => typeof title[l] === 'string' && title[l]!.trim() !== '');
  const text = (row.text ?? '').trim();
  if (!row.id || !hasTitle || text === '') return null;
  const data: Record<string, string> = { region: (row.region ?? '').trim() };
  for (const l of LANGS) if (typeof title[l] === 'string') data[`title_${l}`] = title[l]!;
  data[`body_${lang}`] = text;
  return { id: row.id, kind: 'story', data, sample: row.status !== 'published', createdAt: '' };
}

/** The select list for the stories query: every title, plus the narration of one language as `text`. */
export function storiesSelect(lang: string): string {
  const safe = (LANGS as readonly string[]).includes(lang) ? lang : 'en';
  return `id,title,region,category,status,text:body->>${safe}`;
}
