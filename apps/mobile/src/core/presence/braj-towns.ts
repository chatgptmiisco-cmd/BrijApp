/**
 * The towns and cities of Brij (the owner's list of 44) with the well-known temples and sacred places
 * of each. Names only: no timings, distances, descriptions or claims about any place.
 *
 * !! Data status: the town names come from the owner. The temple names and the town centres were
 * written by the developer from general knowledge and have NOT been reviewed by a local person.
 * A town with an empty `temples` list means no name was confident enough to list, NOT that it has none.
 * A town without `centre` cannot be recognised from the phone's location (no confident coordinates);
 * it is still listed and its places still show when opened from the Brij towns page.
 */

export type BrijState = 'Uttar Pradesh' | 'Rajasthan' | 'Haryana';

export interface Temple {
  readonly en: string;
  readonly hi: string;
}

export interface BrijTown {
  /** Stable key (also what a place in the content library calls its `region`). */
  readonly id: string;
  readonly state: BrijState;
  readonly en: string;
  readonly hi: string;
  readonly gu: string;
  /** Approximate centre and the distance within which a position counts as "in this town". */
  readonly centre?: { readonly latitude: number; readonly longitude: number; readonly radiusM: number };
  readonly temples: readonly Temple[];
}

const t = (en: string, hi: string): Temple => ({ en, hi });
const c = (latitude: number, longitude: number, radiusM: number) => ({ latitude, longitude, radiusM });

export const BRIJ_TOWNS: readonly BrijTown[] = [
  // ---- Uttar Pradesh: core Brij ----
  {
    id: 'Mathura', state: 'Uttar Pradesh', en: 'Mathura', hi: 'मथुरा', gu: 'મથુરા', centre: c(27.4924, 77.6737, 5000),
    temples: [
      t('Shri Krishna Janmabhoomi', 'श्रीकृष्ण जन्मभूमि'),
      t('Dwarkadhish Temple', 'द्वारकाधीश मंदिर'),
      t('Vishram Ghat', 'विश्राम घाट'),
      t('Bhuteshwar Mahadev Temple', 'भूतेश्वर महादेव मंदिर'),
      t('Gita Mandir', 'गीता मंदिर'),
    ],
  },
  {
    id: 'Vrindavan', state: 'Uttar Pradesh', en: 'Vrindavan', hi: 'वृन्दावन', gu: 'વૃંદાવન', centre: c(27.5794, 77.7006, 4000),
    temples: [
      t('Banke Bihari Temple', 'बांके बिहारी मंदिर'),
      t('Prem Mandir', 'प्रेम मंदिर'),
      t('ISKCON Vrindavan (Krishna Balaram Mandir)', 'इस्कॉन वृंदावन (कृष्ण बलराम मंदिर)'),
      t('Radha Raman Temple', 'राधा रमण मंदिर'),
      t('Radha Vallabh Temple', 'राधा वल्लभ मंदिर'),
      t('Nidhivan', 'निधिवन'),
      t('Seva Kunj', 'सेवा कुंज'),
      t('Madan Mohan Temple', 'मदन मोहन मंदिर'),
      t('Rangji Temple', 'रंगजी मंदिर'),
      t('Radha Damodar Temple', 'राधा दामोदर मंदिर'),
      t('Shahji Temple', 'शाहजी मंदिर'),
      t('Katyayani Peeth', 'कात्यायनी पीठ'),
    ],
  },
  {
    id: 'Govardhan', state: 'Uttar Pradesh', en: 'Govardhan', hi: 'गोवर्धन', gu: 'ગોવર્ધન', centre: c(27.4964, 77.4654, 3500),
    temples: [
      t('Daan Ghati Temple', 'दानघाटी मंदिर'),
      t('Mansi Ganga', 'मानसी गंगा'),
      t('Kusum Sarovar', 'कुसुम सरोवर'),
      t('Harideva Temple', 'हरिदेव मंदिर'),
      t('Chakleshwar Mahadev', 'चकलेश्वर महादेव'),
    ],
  },
  {
    id: 'Barsana', state: 'Uttar Pradesh', en: 'Barsana', hi: 'बरसाना', gu: 'બરસાના', centre: c(27.6489, 77.379, 4000),
    temples: [
      t('Shriji Temple (Ladli Ji)', 'श्रीजी मंदिर (लाडली जी)'),
      t('Maan Mandir', 'मान मंदिर'),
      t('Mor Kutir', 'मोर कुटी'),
      t('Sankari Khor', 'सांकरी खोर'),
    ],
  },
  {
    id: 'Nandgaon', state: 'Uttar Pradesh', en: 'Nandgaon', hi: 'नंदगांव', gu: 'નંદગાંવ', centre: c(27.7194, 77.3787, 3500),
    temples: [t('Nand Bhavan', 'नंद भवन'), t('Pavan Sarovar', 'पावन सरोवर')],
  },
  {
    id: 'Gokul', state: 'Uttar Pradesh', en: 'Gokul', hi: 'गोकुल', gu: 'ગોકુળ', centre: c(27.4417, 77.7231, 2500),
    temples: [
      t('Gokulnath Temple', 'गोकुलनाथ मंदिर'),
      t('Raman Reti', 'रमण रेती'),
      t('Brahmand Ghat', 'ब्रह्मांड घाट'),
      t('Thakurani Ghat', 'ठकुरानी घाट'),
    ],
  },
  { id: 'Mahavan', state: 'Uttar Pradesh', en: 'Mahavan', hi: 'महावन', gu: 'મહાવન', temples: [t('Chaurasi Khamba', 'चौरासी खंभा')] },
  { id: 'Baldeo', state: 'Uttar Pradesh', en: 'Baldeo (Dauji)', hi: 'बलदेव (दाऊजी)', gu: 'બળદેવ (દાઉજી)', centre: c(27.4083, 77.8264, 3000), temples: [t('Dauji Temple', 'दाऊजी मंदिर')] },
  {
    id: 'Radha Kund', state: 'Uttar Pradesh', en: 'Radha Kund', hi: 'राधाकुंड', gu: 'રાધાકુંડ', centre: c(27.5177, 77.4677, 1800),
    temples: [t('Radha Kund', 'राधा कुंड'), t('Shyam Kund', 'श्याम कुंड')],
  },
  { id: 'Kosi Kalan', state: 'Uttar Pradesh', en: 'Kosi Kalan', hi: 'कोसी कलां', gu: 'કોસી કલાં', centre: c(27.7945, 77.4343, 3500), temples: [] },
  { id: 'Chhata', state: 'Uttar Pradesh', en: 'Chhata', hi: 'छाता', gu: 'છાતા', centre: c(27.7230, 77.5030, 3000), temples: [] },
  { id: 'Shergarh', state: 'Uttar Pradesh', en: 'Shergarh', hi: 'शेरगढ़', gu: 'શેરગઢ', temples: [] },
  { id: 'Raya', state: 'Uttar Pradesh', en: 'Raya', hi: 'राया', gu: 'રાયા', temples: [] },
  { id: 'Mant', state: 'Uttar Pradesh', en: 'Mant', hi: 'मांट', gu: 'માંટ', temples: [t('Bhandirvan', 'भांडीरवन')] },
  { id: 'Bajna', state: 'Uttar Pradesh', en: 'Bajna', hi: 'बाजना', gu: 'બાજના', temples: [] },
  { id: 'Sonkh', state: 'Uttar Pradesh', en: 'Sonkh', hi: 'सौंख', gu: 'સૌંખ', temples: [] },
  { id: 'Farah', state: 'Uttar Pradesh', en: 'Farah', hi: 'फरह', gu: 'ફરાહ', temples: [] },
  { id: 'Chaumuhan', state: 'Uttar Pradesh', en: 'Chaumuhan', hi: 'चौमुहां', gu: 'ચૌમુહાં', temples: [] },
  { id: 'Aring', state: 'Uttar Pradesh', en: 'Aring', hi: 'अड़ींग', gu: 'અડીંગ', temples: [] },
  { id: 'Jatipura', state: 'Uttar Pradesh', en: 'Jatipura', hi: 'जतीपुरा', gu: 'જતીપુરા', temples: [t('Mukharvind Temple', 'मुखारविंद मंदिर')] },
  { id: 'Raval', state: 'Uttar Pradesh', en: 'Raval', hi: 'रावल', gu: 'રાવલ', temples: [t('Radha Rani Temple, Raval', 'राधा रानी मंदिर, रावल')] },
  { id: 'Chhatikara', state: 'Uttar Pradesh', en: 'Chhatikara', hi: 'छटीकरा', gu: 'છટીકરા', temples: [t('Garud Govind Temple', 'गरुड़ गोविंद मंदिर')] },
  { id: 'Jaint', state: 'Uttar Pradesh', en: 'Jaint', hi: 'जैंत', gu: 'જૈંત', temples: [] },
  { id: 'Kotvan', state: 'Uttar Pradesh', en: 'Kotvan', hi: 'कोटवन', gu: 'કોટવન', temples: [] },
  { id: 'Paigaon', state: 'Uttar Pradesh', en: 'Paigaon', hi: 'पैगांव', gu: 'પૈગાંવ', temples: [] },
  // ---- Rajasthan: Brij region ----
  {
    id: 'Bharatpur', state: 'Rajasthan', en: 'Bharatpur', hi: 'भरतपुर', gu: 'ભરતપુર', centre: c(27.2152, 77.4891, 5000),
    temples: [t('Ganga Maharani Temple', 'गंगा महारानी मंदिर'), t('Laxman Temple', 'लक्ष्मण मंदिर')],
  },
  { id: 'Deeg', state: 'Rajasthan', en: 'Deeg', hi: 'डीग', gu: 'ડીગ', centre: c(27.47, 77.33, 3500), temples: [] },
  {
    id: 'Kaman', state: 'Rajasthan', en: 'Kaman (Kamyavan)', hi: 'कामां (काम्यवन)', gu: 'કામાં (કામ્યવન)', centre: c(27.6590, 77.2700, 3500),
    temples: [t('Vimal Kund', 'विमल कुंड'), t('Chaurasi Khamba, Kaman', 'चौरासी खंभा, कामां')],
  },
  { id: 'Nagar', state: 'Rajasthan', en: 'Nagar', hi: 'नगर', gu: 'નગર', temples: [] },
  { id: 'Jurhera', state: 'Rajasthan', en: 'Jurhera', hi: 'जुरहरा', gu: 'જુરહેરા', temples: [] },
  { id: 'Khoh', state: 'Rajasthan', en: 'Khoh', hi: 'खोह', gu: 'ખોહ', temples: [] },
  { id: 'Pasopa', state: 'Rajasthan', en: 'Pasopa', hi: 'पसोपा', gu: 'પસોપા', temples: [] },
  { id: 'Adi Badri', state: 'Rajasthan', en: 'Adi Badri', hi: 'आदि बद्री', gu: 'આદિ બદ્રી', temples: [t('Adi Badri Temple', 'आदि बद्री मंदिर')] },
  { id: 'Bahaj', state: 'Rajasthan', en: 'Bahaj', hi: 'बहज', gu: 'બહજ', temples: [] },
  { id: 'Poonchhari', state: 'Rajasthan', en: 'Poonchhari', hi: 'पूंछरी', gu: 'પૂંછરી', temples: [t('Poonchhari ka Lautha', 'पूंछरी का लौठा')] },
  { id: 'Paramdara', state: 'Rajasthan', en: 'Paramdara', hi: 'परमदरा', gu: 'પરમદરા', temples: [] },
  // ---- Haryana: Brij region ----
  { id: 'Hodal', state: 'Haryana', en: 'Hodal', hi: 'होडल', gu: 'હોડલ', centre: c(27.8920, 77.3670, 3500), temples: [] },
  { id: 'Punahana', state: 'Haryana', en: 'Punahana', hi: 'पुन्हाना', gu: 'પુન્હાના', temples: [] },
  { id: 'Hasanpur', state: 'Haryana', en: 'Hasanpur', hi: 'हसनपुर', gu: 'હસનપુર', temples: [] },
  { id: 'Banchari', state: 'Haryana', en: 'Banchari', hi: 'बंचारी', gu: 'બંચારી', temples: [] },
  { id: 'Bichhor', state: 'Haryana', en: 'Bichhor', hi: 'बिछौर', gu: 'બિછોર', temples: [] },
  { id: 'Singar', state: 'Haryana', en: 'Singar', hi: 'सिंगार', gu: 'સિંગાર', temples: [] },
  { id: 'Khambi', state: 'Haryana', en: 'Khambi', hi: 'खाम्बी', gu: 'ખામ્બી', temples: [] },
  { id: 'Palwal', state: 'Haryana', en: 'Palwal', hi: 'पलवल', gu: 'પલવલ', centre: c(28.144, 77.326, 5000), temples: [] },
];

export const BRIJ_STATES: readonly BrijState[] = ['Uttar Pradesh', 'Rajasthan', 'Haryana'];

export function townById(id: string | null | undefined): BrijTown | undefined {
  if (!id) return undefined;
  const key = id.trim().toLowerCase();
  return BRIJ_TOWNS.find((town) => town.id.toLowerCase() === key);
}

/** A name in the person's language ('hi' | 'gu' have their own script; others use the English name). */
export function townName(town: BrijTown, language: string): string {
  return language === 'hi' ? town.hi : language === 'gu' ? town.gu : town.en;
}

/** Temple names: Hindi in Hindi, otherwise the English name (no Gujarati names have been written yet). */
export function templeName(temple: Temple, language: string): string {
  return language === 'hi' ? temple.hi : temple.en;
}
