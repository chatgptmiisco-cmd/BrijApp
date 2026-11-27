/**
 * SAMPLE story library for Brij Shravan. This is placeholder text written for development, NOT reviewed
 * scripts: no scholar, local reviewer or narration owner has approved it, and it must be replaced by
 * reviewed content before any real release. Every story is marked `sample: true` and the screen says so.
 * Statements are kept to widely told traditions, phrased as "it is said". There are no coordinates and
 * no GPS triggers here: these are for manual listening only (no location needed).
 */
export type StoryLang = 'hi' | 'en' | 'hinglish' | 'gu';

export interface SampleStory {
  readonly id: string;
  readonly sample: true;
  readonly region: string;
  readonly title: Readonly<Record<StoryLang, string>>;
  readonly body: Readonly<Record<StoryLang, string>>;
}

export const SAMPLE_STORIES: readonly SampleStory[] = [
  {
    id: 'sample-giriraj',
    sample: true,
    region: 'Govardhan',
    title: {
      hi: 'गिरिराज जी की कथा',
      en: 'The story of Giriraj',
      hinglish: 'Giriraj ji ki katha',
      gu: 'ગિરિરાજજીની કથા',
    },
    body: {
      hi: 'कहा जाता है कि ब्रज में जब इंद्र के क्रोध से भारी वर्षा हुई, तब श्रीकृष्ण ने गोवर्धन पर्वत को अपनी छोटी उँगली पर उठा लिया। ब्रजवासी और उनकी गायें सात दिन तक उसकी छाया में सुरक्षित रहे। तभी से भक्त गिरिराज जी को श्रद्धा से नमन करते हैं और उनकी परिक्रमा करते हैं।',
      en: 'It is said that when heavy rains fell on Brij in the anger of Indra, Shri Krishna lifted Govardhan hill on his little finger. The people of Brij and their cows stayed safe in its shelter for seven days. Since then devotees bow to Giriraj with love and walk around the hill.',
      hinglish: 'Kaha jaata hai ki Brij mein jab Indra ke krodh se bhaari barsaat hui, tab Shri Krishna ne Govardhan parvat ko apni chhoti ungli par utha liya. Brajvaasi aur unki gaayein saat din tak uski chhaya mein surakshit rahe. Tabhi se bhakt Giriraj ji ko shraddha se naman karte hain aur unki parikrama karte hain.',
      gu: 'કહેવાય છે કે વ્રજમાં જ્યારે ઇન્દ્રના ક્રોધથી ભારે વરસાદ પડ્યો, ત્યારે શ્રીકૃષ્ણે ગોવર્ધન પર્વતને પોતાની નાની આંગળી પર ઊંચક્યો. વ્રજવાસીઓ અને તેમની ગાયો સાત દિવસ સુધી તેની છાયામાં સુરક્ષિત રહ્યા. ત્યારથી ભક્તો ગિરિરાજજીને શ્રદ્ધાથી નમન કરે છે અને તેમની પરિક્રમા કરે છે.',
    },
  },
  {
    id: 'sample-mansi-ganga',
    sample: true,
    region: 'Govardhan',
    title: {
      hi: 'मानसी गंगा',
      en: 'Mansi Ganga',
      hinglish: 'Mansi Ganga',
      gu: 'માનસી ગંગા',
    },
    body: {
      hi: 'परंपरा के अनुसार नंद बाबा और यशोदा जी गंगा स्नान की इच्छा रखते थे। कहा जाता है कि श्रीकृष्ण ने अपने मन के संकल्प से गंगा को गोवर्धन में प्रकट किया, इसलिए इसे मानसी गंगा कहते हैं। परिक्रमा करने वाले भक्त यहाँ कुछ देर रुककर जल को प्रणाम करते हैं।',
      en: 'According to tradition, Nanda Baba and Yashoda wished to bathe in the Ganga. It is said that Shri Krishna brought the Ganga to Govardhan by the will of his mind, which is why it is called Mansi Ganga. Devotees on parikrama often pause here to bow to the water.',
      hinglish: 'Parampara ke anusaar Nand Baba aur Yashoda ji Ganga snaan ki ichchha rakhte the. Kaha jaata hai ki Shri Krishna ne apne mann ke sankalp se Ganga ko Govardhan mein prakat kiya, isliye ise Mansi Ganga kehte hain. Parikrama karne waale bhakt yahaan kuch der rukkar jal ko pranaam karte hain.',
      gu: 'પરંપરા મુજબ નંદબાબા અને યશોદાજી ગંગાસ્નાનની ઇચ્છા રાખતા હતા. કહેવાય છે કે શ્રીકૃષ્ણે પોતાના મનના સંકલ્પથી ગંગાને ગોવર્ધનમાં પ્રગટ કરી, તેથી તેને માનસી ગંગા કહે છે. પરિક્રમા કરનારા ભક્તો અહીં થોડીવાર રોકાઈને જળને પ્રણામ કરે છે.',
    },
  },
  {
    id: 'sample-radha-kund',
    sample: true,
    region: 'Radha Kund',
    title: {
      hi: 'राधा कुंड और श्याम कुंड',
      en: 'Radha Kund and Shyam Kund',
      hinglish: 'Radha Kund aur Shyam Kund',
      gu: 'રાધા કુંડ અને શ્યામ કુંડ',
    },
    body: {
      hi: 'कहा जाता है कि अरिष्टासुर के प्रसंग के बाद राधा रानी और सखियों ने पवित्र कुंड की इच्छा की। परंपरा में श्याम कुंड और राधा कुंड, दोनों को प्रेम और भक्ति का प्रतीक माना जाता है। भक्त यहाँ शांत मन से दर्शन और स्नान की भावना के साथ आते हैं।',
      en: 'It is said that after the episode of the demon Arishtasura, Radha Rani and her friends wished for a sacred pool. In tradition, Shyam Kund and Radha Kund are both seen as symbols of love and devotion. Devotees come here with a quiet mind, in the spirit of darshan and bathing.',
      hinglish: 'Kaha jaata hai ki Arishtasur ke prasang ke baad Radha Rani aur sakhiyon ne pavitra kund ki ichchha ki. Parampara mein Shyam Kund aur Radha Kund, dono ko prem aur bhakti ka prateek maana jaata hai. Bhakt yahaan shaant mann se darshan aur snaan ki bhaavna ke saath aate hain.',
      gu: 'કહેવાય છે કે અરિષ્ટાસુરના પ્રસંગ પછી રાધારાણી અને સખીઓએ પવિત્ર કુંડની ઇચ્છા કરી. પરંપરામાં શ્યામ કુંડ અને રાધા કુંડ બંનેને પ્રેમ અને ભક્તિનું પ્રતીક માનવામાં આવે છે. ભક્તો અહીં શાંત મનથી દર્શન અને સ્નાનની ભાવના સાથે આવે છે.',
    },
  },
  {
    id: 'sample-parikrama',
    sample: true,
    region: 'Govardhan',
    title: {
      hi: 'परिक्रमा का भाव',
      en: 'The spirit of parikrama',
      hinglish: 'Parikrama ka bhaav',
      gu: 'પરિક્રમાનો ભાવ',
    },
    body: {
      hi: 'परिक्रमा का अर्थ है श्रद्धा के साथ पूज्य स्थान के चारों ओर चलना। गोवर्धन में भक्त नाम जप करते हुए, कई बार नंगे पाँव, पर्वत के चारों ओर चलते हैं। हर कोई अपनी गति से चलता है; रुकना, विश्राम करना और जल पीना भी यात्रा का हिस्सा है।',
      en: 'Parikrama means walking around a revered place with devotion. At Govardhan, devotees walk around the hill chanting the Name, often barefoot. Everyone walks at their own pace; stopping, resting and drinking water are all part of the journey.',
      hinglish: 'Parikrama ka arth hai shraddha ke saath poojya sthaan ke chaaron or chalna. Govardhan mein bhakt naam jap karte hue, kai baar nange paanv, parvat ke chaaron or chalte hain. Har koi apni gati se chalta hai; rukna, vishraam karna aur jal peena bhi yatra ka hissa hai.',
      gu: 'પરિક્રમાનો અર્થ છે શ્રદ્ધા સાથે પૂજ્ય સ્થાનની ચારે બાજુ ચાલવું. ગોવર્ધનમાં ભક્તો નામજપ કરતાં, ઘણીવાર ઉઘાડા પગે, પર્વતની આસપાસ ચાલે છે. દરેક પોતાની ગતિએ ચાલે છે; રોકાવું, આરામ કરવો અને પાણી પીવું એ પણ યાત્રાનો ભાગ છે.',
    },
  },
];

/** Language the phone's speech engine should use. Romanised Hindi is read best by the English voice. */
export function speechLanguageFor(lang: StoryLang): string {
  switch (lang) {
    case 'hi':
      return 'hi-IN';
    case 'gu':
      return 'gu-IN';
    default:
      return 'en-IN';
  }
}

/** True when any installed voice matches the language's primary subtag (e.g. "hi" for "hi-IN"). */
export function hasVoiceFor(voices: readonly { language: string }[], speechLanguage: string): boolean {
  const primary = speechLanguage.split('-')[0]?.toLowerCase() ?? '';
  return voices.some((v) => v.language.toLowerCase().replace('_', '-').split('-')[0] === primary);
}

/**
 * Rough length of reading a text aloud, in whole minutes (at least 1). It is an ESTIMATE from the word
 * count (about 140 words a minute), shown as "about N min", never as a recorded duration.
 */
export function estimateListenMinutes(text: string): number {
  const words = text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
  return Math.max(1, Math.round(words / 140));
}
