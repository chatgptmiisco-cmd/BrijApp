import type { GuideTour } from '../guide-types';

/**
 * Mera Sankalp: making a vow, counting jap and keeping track. Targets: `sankalp.note`, `sankalp.list`, `sankalp.new` (list screen) and
 * `sankalp.templates` (the new-sankalp screen). The only tap step opens the empty "new sankalp" screen; nothing is saved by the tour.
 */
export const sankalpTour: GuideTour = {
  id: 'sankalp',
  version: 1,
  since: '1.1.0',
  route: '/sankalp',
  art: 'tile.sankalp',
  order: 40,
  offerOnVisit: true,
  steps: [
    { id: 'private', target: 'sankalp.note', route: '/sankalp', kind: 'info' },
    { id: 'list', target: 'sankalp.list', route: '/sankalp', kind: 'info' },
    { id: 'new', target: 'sankalp.new', route: '/sankalp', kind: 'tap', safe: 'navigation' },
    { id: 'templates', target: 'sankalp.templates', route: '/sankalp/new', kind: 'info' },
  ],
  copy: {
    en: {
      title: 'Your sankalp',
      summary: 'A vow you keep for yourself',
      what: 'A sankalp is a promise you make for your own devotion, such as daily naam jap. It stays private on this phone.',
      why: 'It helps you keep a steady practice. You can count jap, see your progress and feel encouraged each day.',
      steps: {
        private: { title: 'Always private', body: 'Your sankalps are only for you. Nothing is shared or uploaded.' },
        list: { title: 'Your sankalps live here', body: 'Each sankalp appears as a card. Open a card to count your jap and see how far you have come.' },
        new: { title: 'Begin a new sankalp', body: 'Tap this button to start one. Tap it now to see the choices. Nothing is saved yet.' },
        templates: { title: 'Pick one to begin', body: 'Choose a ready-made sankalp, like daily naam jap. You can change the name and number before you save.' },
      },
    },
    hi: {
      title: 'आपका संकल्प',
      summary: 'अपने लिए लिया गया प्रण',
      what: 'संकल्प वह प्रण है जो आप अपनी भक्ति के लिए लेते हैं, जैसे रोज़ नाम जप। यह इसी फ़ोन में निजी रहता है।',
      why: 'इससे आपकी साधना नियमित रहती है। आप जप गिन सकते हैं, अपनी प्रगति देख सकते हैं और रोज़ उत्साह पा सकते हैं।',
      steps: {
        private: { title: 'हमेशा निजी', body: 'आपके संकल्प केवल आपके लिए हैं। कुछ भी साझा या अपलोड नहीं होता।' },
        list: { title: 'आपके संकल्प यहाँ हैं', body: 'हर संकल्प एक पट्टी में दिखता है। पट्टी खोलकर अपना जप गिनिए और देखिए कितना पूरा हुआ।' },
        new: { title: 'नया संकल्प शुरू कीजिए', body: 'नया संकल्प शुरू करने के लिए यह बटन दबाइए। अभी दबाकर विकल्प देखिए। अभी कुछ सहेजा नहीं जाएगा।' },
        templates: { title: 'एक चुनकर शुरू कीजिए', body: 'पहले से तैयार संकल्प चुनिए, जैसे रोज़ नाम जप। सहेजने से पहले नाम और संख्या बदल सकते हैं।' },
      },
    },
    hinglish: {
      title: 'Aapka sankalp',
      summary: 'Apne liye liya gaya pran',
      what: 'Sankalp woh pran hai jo aap apni bhakti ke liye lete hain, jaise roz naam jap. Yeh isi phone mein nijee rehta hai.',
      why: 'Isse aapki sadhna niyamit rehti hai. Aap jap gin sakte hain, apni pragati dekh sakte hain aur roz utsaah pa sakte hain.',
      steps: {
        private: { title: 'Hamesha nijee', body: 'Aapke sankalp sirf aapke liye hain. Kuch bhi share ya upload nahin hota.' },
        list: { title: 'Aapke sankalp yahan hain', body: 'Har sankalp ek card mein dikhta hai. Card kholkar apna jap ginein aur dekhein kitna poora hua.' },
        new: { title: 'Naya sankalp shuru karein', body: 'Naya sankalp shuru karne ke liye yeh button dabaiye. Abhi dabakar vikalp dekhiye. Abhi kuch save nahin hoga.' },
        templates: { title: 'Ek chunkar shuru karein', body: 'Pehle se taiyaar sankalp chuniye, jaise roz naam jap. Save karne se pehle naam aur sankhya badal sakte hain.' },
      },
    },
    gu: {
      title: 'તમારો સંકલ્પ',
      summary: 'તમે પોતાના માટે લીધેલી પ્રતિજ્ઞા',
      what: 'સંકલ્પ એટલે તમે તમારી ભક્તિ માટે લીધેલી પ્રતિજ્ઞા, જેમ કે રોજ નામ જપ. તે આ ફોનમાં ખાનગી રહે છે.',
      why: 'તેનાથી તમારી સાધના નિયમિત રહે છે. તમે જપ ગણી શકો છો, પ્રગતિ જોઈ શકો છો અને રોજ ઉત્સાહ મેળવી શકો છો.',
      steps: {
        private: { title: 'હંમેશાં ખાનગી', body: 'તમારા સંકલ્પો ફક્ત તમારા માટે છે. કશું શેર કે અપલોડ થતું નથી.' },
        list: { title: 'તમારા સંકલ્પો અહીં છે', body: 'દરેક સંકલ્પ એક પટ્ટીમાં દેખાય છે. પટ્ટી ખોલીને તમારો જપ ગણો અને જુઓ કેટલું પૂરું થયું.' },
        new: { title: 'નવો સંકલ્પ શરૂ કરો', body: 'નવો સંકલ્પ શરૂ કરવા આ બટન દબાવો. હમણાં દબાવીને વિકલ્પો જુઓ. હમણાં કશું સાચવાશે નહીં.' },
        templates: { title: 'એક પસંદ કરીને શરૂ કરો', body: 'તૈયાર સંકલ્પ પસંદ કરો, જેમ કે રોજ નામ જપ. સાચવતાં પહેલાં નામ અને સંખ્યા બદલી શકો છો.' },
      },
    },
  },
};
