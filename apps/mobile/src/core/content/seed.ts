import { SAMPLE_STORIES } from '../../features/shravan/stories.ts';
import type { SeedItem } from './content-sql.ts';

/**
 * SAMPLE library, added once per device and marked as sample everywhere it is shown. Written by the
 * developer for testing: place names are real well-known places but NO coordinates are included and
 * nothing is marked reviewed; communities, events, NGOs and campaigns are invented examples and are
 * NOT real organisations. Replace or delete them from the Content manager.
 */
const stories: SeedItem[] = SAMPLE_STORIES.map((s) => ({
  id: s.id,
  kind: 'story' as const,
  data: {
    region: s.region,
    title_en: s.title.en,
    title_hi: s.title.hi,
    title_hinglish: s.title.hinglish,
    title_gu: s.title.gu,
    body_en: s.body.en,
    body_hi: s.body.hi,
    body_hinglish: s.body.hinglish,
    body_gu: s.body.gu,
  },
}));

const place = (id: string, region: string, en: string, hi: string): SeedItem => ({
  id: `sample-place-${id}`,
  kind: 'place',
  data: { region, name_en: en, name_hi: hi, reviewed: false },
});

const places: SeedItem[] = [
  place('mansi-ganga', 'Govardhan', 'Mansi Ganga', 'मानसी गंगा'),
  place('dan-ghati', 'Govardhan', 'Daan Ghati Temple', 'दानघाटी मंदिर'),
  place('kusum-sarovar', 'Govardhan', 'Kusum Sarovar', 'कुसुम सरोवर'),
  place('radha-kund', 'Govardhan', 'Radha Kund', 'राधा कुंड'),
  place('shyam-kund', 'Govardhan', 'Shyam Kund', 'श्याम कुंड'),
  place('banke-bihari', 'Vrindavan', 'Banke Bihari Temple', 'बांके बिहारी मंदिर'),
  place('prem-mandir', 'Vrindavan', 'Prem Mandir', 'प्रेम मंदिर'),
  place('nidhivan', 'Vrindavan', 'Nidhivan', 'निधिवन'),
  place('janmabhoomi', 'Mathura', 'Shri Krishna Janmabhoomi', 'श्रीकृष्ण जन्मभूमि'),
  place('vishram-ghat', 'Mathura', 'Vishram Ghat', 'विश्राम घाट'),
  place('shriji-mandir', 'Barsana', 'Shriji Temple', 'श्रीजी मंदिर'),
  place('nand-bhavan', 'Nandgaon', 'Nandgaon Temple', 'नंदगाँव मंदिर'),
];

const communities: SeedItem[] = [
  {
    id: 'sample-community-ahmedabad',
    kind: 'community',
    data: {
      city: 'Ahmedabad',
      name_en: 'Sample: Ahmedabad Brij Group',
      name_hi: 'नमूना: अहमदाबाद ब्रज समूह',
      about_en: 'An invented example group for testing. It is not a real community or coordinator.',
      about_hi: 'परीक्षण के लिए बनाया गया काल्पनिक समूह। यह कोई वास्तविक समुदाय या समन्वयक नहीं है।',
    },
  },
  {
    id: 'sample-community-delhi',
    kind: 'community',
    data: {
      city: 'Delhi',
      name_en: 'Sample: Delhi Satsang Group',
      name_hi: 'नमूना: दिल्ली सत्संग समूह',
      about_en: 'An invented example group for testing. It is not a real community or coordinator.',
      about_hi: 'परीक्षण के लिए बनाया गया काल्पनिक समूह। यह कोई वास्तविक समुदाय या समन्वयक नहीं है।',
    },
  },
];

const events: SeedItem[] = [
  {
    id: 'sample-event-satsang',
    kind: 'event',
    data: {
      community: 'sample-community-ahmedabad',
      title_en: 'Sample: Weekend satsang',
      title_hi: 'नमूना: सप्ताहांत सत्संग',
      date: '2026-12-13',
      where: 'Sample venue',
      capacity: 40,
    },
  },
  {
    id: 'sample-event-yatra',
    kind: 'event',
    data: {
      community: 'sample-community-delhi',
      title_en: 'Sample: Group parikrama plan',
      title_hi: 'नमूना: समूह परिक्रमा योजना',
      date: '2027-01-10',
      where: 'Sample meeting point',
    },
  },
];

const ngos: SeedItem[] = [
  {
    id: 'sample-ngo-one',
    kind: 'ngo',
    data: {
      city: 'Mathura',
      name_en: 'Sample Seva Trust (not a real organisation)',
      name_hi: 'नमूना सेवा ट्रस्ट (वास्तविक संस्था नहीं)',
      about_en: 'An invented example used to show how an NGO page looks. It has not been verified by anyone.',
      about_hi: 'एक काल्पनिक उदाहरण, जो दिखाता है कि संस्था का पृष्ठ कैसा दिखेगा। इसे किसी ने सत्यापित नहीं किया है।',
      verified: false,
    },
  },
];

const campaigns: SeedItem[] = [
  {
    id: 'sample-campaign-trees',
    kind: 'campaign',
    data: {
      ngo: 'sample-ngo-one',
      type: 'volunteer',
      title_en: 'Sample: Tree plantation drive',
      title_hi: 'नमूना: वृक्षारोपण अभियान',
      about_en: 'An invented example campaign for testing. Nothing here is real and no money can be given.',
      about_hi: 'परीक्षण के लिए काल्पनिक अभियान। इसमें कुछ भी वास्तविक नहीं है और कोई धन नहीं दिया जा सकता।',
      goal: 'Plant sample trees',
    },
  },
  {
    id: 'sample-campaign-clean',
    kind: 'campaign',
    data: {
      ngo: 'sample-ngo-one',
      type: 'volunteer',
      title_en: 'Sample: Parikrama path cleaning',
      title_hi: 'नमूना: परिक्रमा मार्ग सफ़ाई',
      about_en: 'An invented example campaign for testing. Nothing here is real and no money can be given.',
      about_hi: 'परीक्षण के लिए काल्पनिक अभियान। इसमें कुछ भी वास्तविक नहीं है और कोई धन नहीं दिया जा सकता।',
    },
  },
];

export const SEED_CONTENT: readonly SeedItem[] = [...stories, ...places, ...communities, ...events, ...ngos, ...campaigns];
