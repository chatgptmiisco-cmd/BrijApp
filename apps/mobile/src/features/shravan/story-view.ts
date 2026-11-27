import type { ArtName } from '../../components/art/svg.ts';
import type { ContentItem } from '../../core/content/content-sql.ts';
import { pickLocalized } from '../../core/content/content-types.ts';
import { estimateListenMinutes, type StoryLang } from './stories.ts';

/** What the Shravan screens show for one story, built from a content item (sample or published). */
export interface StoryView {
  readonly id: string;
  readonly region: string;
  readonly title: string;
  readonly body: string;
  readonly minutes: number;
  readonly sample: boolean;
  readonly art: ArtName;
}

const STORY_ART: readonly ArtName[] = ['flute', 'hills', 'tulsi', 'lotus'];

/** A stable illustration per story (the same story always gets the same one). */
export function artForKey(key: string, choices: readonly ArtName[] = STORY_ART): ArtName {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return choices[h % choices.length]!;
}

export function toStoryView(item: ContentItem, lang: StoryLang): StoryView {
  const body = pickLocalized(item.data, 'body', lang);
  return {
    id: item.id,
    region: String(item.data.region ?? ''),
    title: pickLocalized(item.data, 'title', lang),
    body,
    minutes: estimateListenMinutes(body),
    sample: item.sample,
    art: artForKey(item.id),
  };
}

/** Search over title, region and text of the stories shown; case-insensitive, empty query matches all. */
export function filterStories(stories: readonly StoryView[], query: string, region: string): StoryView[] {
  const q = query.trim().toLowerCase();
  return stories.filter((s) => {
    if (region !== '' && s.region !== region) return false;
    if (q === '') return true;
    return `${s.title} ${s.region} ${s.body}`.toLowerCase().includes(q);
  });
}

export function regionsOf(stories: readonly StoryView[]): string[] {
  return [...new Set(stories.map((s) => s.region).filter((r) => r !== ''))];
}
