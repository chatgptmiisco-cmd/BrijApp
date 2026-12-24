import type { GuideTour } from '../guide-types';

/**
 * Yatra Passport: sacred places visited, collected as a personal record.
 * Targets (Passport home): `passport.cover`, `passport.stats`, `passport.scan` (header), `passport.collection` (only once places load),
 * `passport.add`, `passport.history` (lower on the page, so they show as a centred card when off-screen).
 * All steps are info only: scanning uses the camera and adding a visit saves a record.
 */
export const passportTour: GuideTour = {
  id: 'passport',
  version: 1,
  since: '1.1.0',
  route: '/passport',
  art: 'passportCover',
  order: 30,
  offerOnVisit: true,
  steps: [
    { id: 'stats', target: 'passport.stats', route: '/passport', kind: 'info' },
    { id: 'scan', target: 'passport.scan', route: '/passport', kind: 'info' },
    { id: 'collection', target: 'passport.collection', route: '/passport', kind: 'info' },
    { id: 'add', target: 'passport.add', route: '/passport', kind: 'info' },
    { id: 'history', target: 'passport.history', route: '/passport', kind: 'info' },
  ],
  copy: {
    en: {
      title: 'Brij Yatra Passport',
      summary: 'Keep a record of the holy places you visit',
      what: 'The passport is your private book of sacred places in Brij. Each place you visit becomes a stamp.',
      why: 'You can see how many places you have been to, and which are still left.',
      steps: {
        stats: { title: 'Your progress', body: 'These three numbers show the places you visited, your journeys, and how much of the passport is complete.' },
        scan: { title: 'Scan a code', body: 'At some places there is a code to scan. Tap this button to open the camera. Brij asks your permission first.' },
        collection: { title: 'All the places', body: 'Places by Region groups every place by Brij\u2019s regions. Tap View all places to see every place and which ones you have visited.' },
        add: { title: 'Add a visit', body: 'After a darshan, tap Add a place visit to note it down. You choose the place, and nothing is saved until you confirm.' },
        history: { title: 'Your visits', body: 'My visits lists the places you have noted, with the dates. Come here whenever you wish to remember them.' },
      },
    },
    hi: {
      title: 'ब्रज यात्रा पासपोर्ट',
      summary: 'देखे हुए पावन स्थानों का रिकॉर्ड रखिए',
      what: 'पासपोर्ट ब्रज के पावन स्थानों की आपकी निजी पुस्तिका है। हर देखा हुआ स्थान एक मुहर बन जाता है।',
      why: 'आप जान सकते हैं कि कितने स्थान देख लिए और कितने बाकी हैं।',
      steps: {
        stats: { title: 'आपकी प्रगति', body: 'ये तीन संख्याएँ बताती हैं: देखे गए स्थान, आपकी यात्राएँ, और पासपोर्ट कितना पूरा हुआ।' },
        scan: { title: 'कोड स्कैन करें', body: 'कुछ स्थानों पर स्कैन करने के लिए कोड होता है। कैमरा खोलने के लिए यह बटन दबाइए। पहले आपसे अनुमति पूछी जाएगी।' },
        collection: { title: 'सभी स्थान', body: '"क्षेत्र अनुसार स्थान" में ब्रज के हर क्षेत्र के स्थान दिखते हैं। "सभी स्थान देखें" दबाकर हर स्थान और देखे हुए स्थान जानिए।' },
        add: { title: 'दर्शन जोड़िए', body: 'दर्शन के बाद "स्थान की यात्रा जोड़ें" दबाकर उसे दर्ज कीजिए। स्थान आप चुनते हैं, और आपकी हामी के बिना कुछ सहेजा नहीं जाता।' },
        history: { title: 'आपकी यात्राएँ', body: '"मेरी यात्राएँ (स्थान)" में आपके दर्ज किए स्थान तारीख़ के साथ दिखते हैं। याद करने के लिए कभी भी यहाँ आइए।' },
      },
    },
    hinglish: {
      title: 'Brij Yatra Passport',
      summary: 'Dekhe hue pavan sthaanon ka record rakhiye',
      what: 'Passport Brij ke pavan sthaanon ki aapki niji pustika hai. Har dekha hua sthaan ek muhar ban jaata hai.',
      why: 'Aap jaan sakte hain ki kitne sthaan dekh liye aur kitne baaki hain.',
      steps: {
        stats: { title: 'Aapki pragati', body: 'Yeh teen sankhyayein batati hain: dekhe gaye sthaan, aapki yatrayein, aur passport kitna poora hua.' },
        scan: { title: 'Code scan karein', body: 'Kuch sthaanon par scan karne ke liye code hota hai. Camera kholne ke liye yeh button dabayein. Pehle aapse permission poochhi jayegi.' },
        collection: { title: 'Sabhi sthaan', body: '"Kshetra anusaar sthaan" mein Brij ke har kshetra ke sthaan dikhte hain. "Sabhi sthaan dekhein" dabakar har sthaan dekhiye.' },
        add: { title: 'Darshan jodiye', body: 'Darshan ke baad "Sthaan ki yatra jodein" dabakar use likh lijiye. Sthaan aap chunte hain, aur aapki haan ke bina kuch save nahi hota.' },
        history: { title: 'Aapki yatrayein', body: '"Meri yatrayein (sthaan)" mein aapke likhe sthaan tareekh ke saath dikhte hain. Yaad karne ke liye kabhi bhi yahan aaiye.' },
      },
    },
    gu: {
      title: 'વ્રજ યાત્રા પાસપોર્ટ',
      summary: 'દર્શન કરેલાં પવિત્ર સ્થળોની નોંધ રાખો',
      what: 'પાસપોર્ટ વ્રજનાં પવિત્ર સ્થળોની તમારી અંગત પોથી છે. દર્શન કરેલું દરેક સ્થળ એક મહોર બને છે.',
      why: 'તમે જાણી શકો છો કે કેટલાં સ્થળો જોયાં અને કેટલાં બાકી છે.',
      steps: {
        stats: { title: 'તમારી પ્રગતિ', body: 'આ ત્રણ આંકડા બતાવે છે: જોયેલા સ્થળો, તમારી યાત્રાઓ, અને પાસપોર્ટ કેટલો પૂરો થયો.' },
        scan: { title: 'કોડ સ્કેન કરો', body: 'કેટલાંક સ્થળો પર સ્કેન કરવા માટે કોડ હોય છે. કેમેરા ખોલવા આ બટન દબાવો. પહેલાં તમારી મંજૂરી માગવામાં આવશે.' },
        collection: { title: 'બધાં સ્થળો', body: '"વિસ્તાર પ્રમાણે સ્થળો" માં વ્રજના દરેક વિસ્તારનાં સ્થળો દેખાય છે. "બધાં સ્થળો જુઓ" દબાવીને દરેક સ્થળ જુઓ.' },
        add: { title: 'દર્શન ઉમેરો', body: 'દર્શન પછી "સ્થળની મુલાકાત ઉમેરો" દબાવીને નોંધ કરો. સ્થળ તમે પસંદ કરો છો, અને તમારી હા વિના કશું સચવાતું નથી.' },
        history: { title: 'તમારી મુલાકાતો', body: '"મારી મુલાકાતો" માં તમે નોંધેલાં સ્થળો તારીખ સાથે દેખાય છે. યાદ કરવા ગમે ત્યારે અહીં આવો.' },
      },
    },
  },
};
