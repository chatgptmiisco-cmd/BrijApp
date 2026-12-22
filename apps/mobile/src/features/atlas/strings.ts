import type { Lang } from './types.ts';

/** Atlas UI strings in the three app languages (Hindi/Gujarati are machine-written and await native review). */
const S = {
  title: { en: 'Braj Atlas', hi: 'ब्रज एटलस', gu: 'વ્રજ એટલાસ' },
  searchPh: { en: 'Search: गोवर्धन, ગોવર્ધન, Radha Kund…', hi: 'खोजें: गोवर्धन, Radha Kund…', gu: 'શોધો: ગોવર્ધન, Radha Kund…' },
  browse: { en: 'Browse by kind', hi: 'प्रकार से देखें', gu: 'પ્રકાર પ્રમાણે જુઓ' },
  regions: { en: 'Browse by region', hi: 'क्षेत्र से देखें', gu: 'પ્રદેશ પ્રમાણે જુઓ' },
  all: { en: 'All', hi: 'सभी', gu: 'બધા' },
  places: { en: 'places', hi: 'स्थान', gu: 'સ્થળ' },
  onMap: { en: 'on the map', hi: 'मानचित्र पर', gu: 'નકશા પર' },
  map: { en: 'Map', hi: 'मानचित्र', gu: 'નકશો' },
  list: { en: 'List', hi: 'सूची', gu: 'યાદી' },
  results: { en: 'Results', hi: 'परिणाम', gu: 'પરિણામ' },
  nearby: { en: 'Nearby sacred places', hi: 'पास के पावन स्थल', gu: 'નજીકનાં પવિત્ર સ્થળો' },
  facilitiesNearby: { en: 'Visitor facilities nearby', hi: 'पास की यात्री सुविधाएँ', gu: 'નજીકની સુવિધાઓ' },
  searchArea: { en: 'Search this area', hi: 'इस क्षेत्र में खोजें', gu: 'આ વિસ્તારમાં શોધો' },
  myLocation: { en: 'Use my location', hi: 'मेरा स्थान', gu: 'મારું સ્થાન' },
  noMatch: { en: 'No place matches this search. The atlas is still incomplete, so this does not mean the place does not exist.', hi: 'इस खोज से कोई स्थान नहीं मिला। एटलस अभी अधूरा है, इसका अर्थ यह नहीं कि स्थान नहीं है।', gu: 'આ શોધથી કોઈ સ્થળ મળ્યું નથી. એટલાસ હજી અધૂરો છે, તેથી સ્થળ નથી એવું નથી.' },
  notMapped: { en: 'Not on the map', hi: 'मानचित्र पर नहीं', gu: 'નકશા પર નથી' },
  noBundle: { en: 'The atlas data is not present in this build.', hi: 'इस बिल्ड में एटलस डेटा नहीं है।', gu: 'આ બિલ્ડમાં એટલાસ ડેટા નથી.' },
  mapFailed: { en: 'The base map could not load (offline?). The list below still works.', hi: 'आधार मानचित्र नहीं खुला (ऑफ़लाइन?)। नीचे की सूची काम करती है।', gu: 'બેઝ નકશો ખૂલ્યો નહીં (ઑફલાઇન?). નીચેની યાદી ચાલે છે.' },
  noMapModule: { en: 'The map module is not in this build. The list still works.', hi: 'इस बिल्ड में मानचित्र नहीं है। सूची काम करती है।', gu: 'આ બિલ્ડમાં નકશો નથી. યાદી ચાલે છે.' },
  parikrama: { en: 'Show parikrama route', hi: 'परिक्रमा मार्ग दिखाएँ', gu: 'પરિક્રમા માર્ગ બતાવો' },
  // detail
  about: { en: 'About this place', hi: 'इस स्थान के बारे में', gu: 'આ સ્થળ વિશે' },
  spiritual: { en: 'Spiritual significance', hi: 'आध्यात्मिक महत्व', gu: 'આધ્યાત્મિક મહત્વ' },
  history: { en: 'History, as recorded by the sources', hi: 'इतिहास (स्रोतों के अनुसार)', gu: 'ઇતિહાસ (સ્રોતો મુજબ)' },
  mentions: { en: 'Mentioned in the sources', hi: 'स्रोतों में उल्लेख', gu: 'સ્રોતોમાં ઉલ્લેખ' },
  deities: { en: 'Deities', hi: 'देवता', gu: 'દેવતા' },
  saints: { en: 'Saints & figures', hi: 'संत और व्यक्ति', gu: 'સંતો અને વ્યક્તિઓ' },
  leelas: { en: 'Leelas', hi: 'लीलाएँ', gu: 'લીલાઓ' },
  festivals: { en: 'Festivals', hi: 'उत्सव', gu: 'ઉત્સવ' },
  traditions: { en: 'Traditions', hi: 'परंपराएँ', gu: 'પરંપરાઓ' },
  scripture: { en: 'Scripture references', hi: 'शास्त्र संदर्भ', gu: 'શાસ્ત્ર સંદર્ભો' },
  scriptureNote: { en: 'AI interpretation, awaiting Sanskrit expert review. Where a name only came to be identified with this place later, it is marked as a later identification.', hi: 'AI व्याख्या, संस्कृत विशेषज्ञ की समीक्षा लंबित। जहाँ नाम बाद में इस स्थान से जोड़ा गया, वह "बाद की पहचान" के रूप में चिह्नित है।', gu: 'AI અર્થઘટન, સંસ્કૃત નિષ્ણાતની સમીક્ષા બાકી. જ્યાં નામ પછીથી આ સ્થળ સાથે જોડાયું, ત્યાં "પછીની ઓળખ" લખ્યું છે.' },
  explicit: { en: 'Named in the text', hi: 'पाठ में नाम', gu: 'પાઠમાં નામ' },
  later: { en: 'Later identification', hi: 'बाद की पहचान', gu: 'પછીની ઓળખ' },
  timings: { en: 'Darshan timings (official temple source)', hi: 'दर्शन समय (मंदिर का आधिकारिक स्रोत)', gu: 'દર્શન સમય (મંદિરનો અધિકૃત સ્રોત)' },
  timingsNote: { en: 'Timings change. Confirm with the temple before travelling.', hi: 'समय बदलते रहते हैं। यात्रा से पहले मंदिर से पुष्टि करें।', gu: 'સમય બદલાતા રહે છે. મુસાફરી પહેલાં મંદિરને પૂછો.' },
  photos: { en: 'Photographs', hi: 'चित्र', gu: 'ચિત્રો' },
  photoLoading: { en: 'Loading photograph…', hi: 'चित्र लोड हो रहा है…', gu: 'ચિત્ર લોડ થાય છે…' },
  photoFailed: { en: 'The photograph could not be loaded (offline or slow connection). The rest of this page is not affected.', hi: 'चित्र लोड नहीं हो सका (ऑफ़लाइन या धीमा नेटवर्क)। पृष्ठ की बाकी जानकारी सही है।', gu: 'ચિત્ર લોડ થઈ શક્યું નહીં (ઑફલાઇન અથવા ધીમું નેટવર્ક). પાનાની બાકી માહિતી યોગ્ય છે.' },
  retry: { en: 'Try again', hi: 'फिर प्रयास करें', gu: 'ફરી પ્રયાસ કરો' },
  loading: { en: 'Loading…', hi: 'लोड हो रहा है…', gu: 'લોડ થઈ રહ્યું છે…' },
  loadFailed: { en: 'Could not load. Check your internet connection and try again.', hi: 'लोड नहीं हो सका। इंटरनेट कनेक्शन जाँचकर फिर प्रयास करें।', gu: 'લોડ થઈ શક્યું નહીં. ઇન્ટરનેટ કનેક્શન તપાસી ફરી પ્રયાસ કરો.' },
  notConfigured: { en: 'The atlas is not configured in this build (Supabase address or key missing).', hi: 'इस बिल्ड में एटलस कॉन्फ़िगर नहीं है (Supabase पता या कुंजी नहीं)।', gu: 'આ બિલ્ડમાં એટલાસ ગોઠવેલો નથી (Supabase સરનામું અથવા કી નથી).' },
  loadingMore: { en: 'Loading more…', hi: 'और लोड हो रहा है…', gu: 'વધુ લોડ થાય છે…' },
  endOfList: { en: 'End of list', hi: 'सूची समाप्त', gu: 'યાદી પૂરી' },
  seeAll: { en: 'See all in Braj Atlas', hi: 'ब्रज एटलस में सब देखें', gu: 'વ્રજ એટલાસમાં બધું જુઓ' },
  morePlaces: { en: 'Show more places', hi: 'और स्थान दिखाएँ', gu: 'વધુ સ્થળો બતાવો' },
  sacredPlaces: { en: 'Sacred places of Braj', hi: 'ब्रज के पावन स्थल', gu: 'વ્રજનાં પવિત્ર સ્થળો' },
  where: { en: 'Location', hi: 'स्थान', gu: 'સ્થાન' },
  area: { en: 'Area', hi: 'क्षेत्र', gu: 'વિસ્તાર' },
  names: { en: 'Also known as', hi: 'अन्य नाम', gu: 'અન્ય નામ' },
  sources: { en: 'Sources and evidence', hi: 'स्रोत और प्रमाण', gu: 'સ્રોતો અને પુરાવા' },
  showAll: { en: 'Show all', hi: 'सभी दिखाएँ', gu: 'બધું બતાવો' },
  showLess: { en: 'Show less', hi: 'कम दिखाएँ', gu: 'ઓછું બતાવો' },
  opensPage: { en: 'Open source page', hi: 'स्रोत पृष्ठ खोलें', gu: 'સ્રોત પૃષ્ઠ ખોલો' },
  machine: { en: 'Hindi and Gujarati text is machine-written and awaiting language review. English is the source version.', hi: 'हिंदी और गुजराती पाठ मशीन से बना है और भाषा-समीक्षा की प्रतीक्षा में है। अंग्रेज़ी मूल संस्करण है।', gu: 'હિન્દી અને ગુજરાતી લખાણ મશીનથી બનેલું છે અને ભાષા-સમીક્ષા બાકી છે. અંગ્રેજી મૂળ આવૃત્તિ છે.' },
  review: { en: 'Not yet reviewed by a person; not field-verified. Being near this point is not proof of a visit.', hi: 'किसी व्यक्ति द्वारा समीक्षित नहीं; मौके पर सत्यापित नहीं।', gu: 'કોઈ વ્યક્તિએ સમીક્ષા કરી નથી; સ્થળ પર ચકાસણી નથી.' },
  noInfo: { en: 'No further information has been documented for this place yet.', hi: 'इस स्थान की और जानकारी अभी दर्ज नहीं है।', gu: 'આ સ્થળની વધુ માહિતી હજી નોંધાયેલી નથી.' },
  restricted: { en: 'Internal only: reuse permission pending', hi: 'केवल आंतरिक: पुनः उपयोग की अनुमति लंबित', gu: 'ફક્ત આંતરિક: ફરી ઉપયોગની પરવાનગી બાકી' },
  openMapPos: { en: 'Show on map', hi: 'मानचित्र पर देखें', gu: 'નકશા પર જુઓ' },
  conflict: { en: 'Sources differ', hi: 'स्रोतों में मतभेद', gu: 'સ્રોતોમાં તફાવત' },
} as const;

export type StringKey = keyof typeof S;
export function str(key: StringKey, language: string): string {
  const e = S[key];
  const l: Lang = language === 'hi' ? 'hi' : language === 'gu' ? 'gu' : 'en';
  return e[l];
}

const VER: Record<string, { en: string; hi: string; gu: string }> = {
  imported: { en: 'From published sources', hi: 'प्रकाशित स्रोतों से', gu: 'પ્રકાશિત સ્રોતોમાંથી' },
  source_documented: { en: 'Documented in a source', hi: 'स्रोत में दर्ज', gu: 'સ્રોતમાં નોંધાયેલ' },
  cross_source_corroborated: { en: 'Corroborated by 2+ sources', hi: '2+ स्रोतों से पुष्ट', gu: '2+ સ્રોતોથી પુષ્ટ' },
  field_verified: { en: 'Field-verified', hi: 'मौके पर सत्यापित', gu: 'સ્થળ પર ચકાસેલ' },
};
export function verificationLabel(vl: string, language: string): string {
  const e = VER[vl] ?? VER.imported!;
  return language === 'hi' ? e.hi : language === 'gu' ? e.gu : e.en;
}
