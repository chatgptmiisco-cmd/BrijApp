import type { ContentItem } from '../../core/content/content-sql.ts';
import { pickLocalized } from '../../core/content/content-types.ts';

/** What the Seva screens show, built from content items (sample today, published content later). */
export interface NgoView {
  readonly id: string;
  readonly name: string;
  readonly city: string;
  readonly about: string;
  /** True only when the content says it was independently verified. Never inferred. */
  readonly verified: boolean;
  readonly sample: boolean;
}

export type CampaignType = 'volunteer' | 'goods' | '';

export interface CampaignView {
  readonly id: string;
  readonly ngoId: string;
  readonly title: string;
  readonly about: string;
  readonly goal: string;
  readonly type: CampaignType;
  readonly sample: boolean;
}

export function toNgoView(item: ContentItem, lang: string): NgoView {
  return {
    id: item.id,
    name: pickLocalized(item.data, 'name', lang),
    city: String(item.data.city ?? ''),
    about: pickLocalized(item.data, 'about', lang),
    verified: item.data.verified === true,
    sample: item.sample,
  };
}

export function toCampaignView(item: ContentItem, lang: string): CampaignView {
  const type = item.data.type === 'volunteer' || item.data.type === 'goods' ? item.data.type : '';
  return {
    id: item.id,
    ngoId: String(item.data.ngo ?? ''),
    title: pickLocalized(item.data, 'title', lang),
    about: pickLocalized(item.data, 'about', lang),
    goal: item.data.goal ? String(item.data.goal) : '',
    type,
    sample: item.sample,
  };
}

/** Campaigns of one type; an untyped campaign is shown under neither tile, only in "all". */
export function campaignsOfType(campaigns: readonly CampaignView[], type: CampaignType | 'all'): CampaignView[] {
  return type === 'all' ? [...campaigns] : campaigns.filter((c) => c.type === type);
}

export function campaignsOfNgo(campaigns: readonly CampaignView[], ngoId: string): CampaignView[] {
  return campaigns.filter((c) => c.ngoId === ngoId);
}
