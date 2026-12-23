import type { GuideTour } from '../guide-types';

/**
 * Mera Braj Parivar: communities, events and what stays on the phone. All steps only explain; nothing is tapped.
 * Targets (Parivar tab): `parivar.banner`, `parivar.tiles`, `parivar.mine`.
 */
export const parivarTour: GuideTour = {
  id: 'parivar',
  version: 1,
  since: '1.1.0',
  route: '/parivar',
  art: 'parivarHero',
  order: 50,
  offerOnVisit: true,
  steps: [
    { id: 'welcome', target: 'parivar.banner', route: '/parivar', kind: 'info' },
    { id: 'tiles', target: 'parivar.tiles', route: '/parivar', kind: 'info' },
    { id: 'mine', target: 'parivar.mine', route: '/parivar', kind: 'info' },
    { id: 'private', route: '/parivar', kind: 'info' },
  ],
  copy: {
    en: {
      title: 'Brij Parivar',
      summary: 'Your Brij family of devotees and satsangs',
      what: 'Brij Parivar is where you find communities, satsangs and events of devotees like you.',
      why: 'You can see who gathers near you and keep your own list of groups and events.',
      steps: {
        welcome: { title: 'Devotees together', body: 'This is your Brij family. Groups and events of devotees are gathered here for you.' },
        tiles: { title: 'Three doors', body: 'My Community shows groups and satsangs. Events shows what is coming. My Seva opens a way to serve in Brij.' },
        mine: { title: 'My Parivar', body: 'The groups you join appear here first. Tap View all to see every group and choose the ones you like.' },
        private: { title: 'Only on your phone', body: 'Joining a group or saying you will attend is saved on this phone only. Nobody is told, and nothing is booked.' },
      },
    },
    hi: {
      title: 'ब्रज परिवार',
      summary: 'भक्तों और सत्संगों का आपका ब्रज परिवार',
      what: 'ब्रज परिवार वह जगह है जहाँ आपको अपने जैसे भक्तों के समुदाय, सत्संग और कार्यक्रम मिलते हैं।',
      why: 'आप देख सकते हैं कि आपके पास कौन मिलता है, और अपने समूहों और कार्यक्रमों की अपनी सूची रख सकते हैं।',
      steps: {
        welcome: { title: 'भक्त एक साथ', body: 'यह आपका ब्रज परिवार है। भक्तों के समूह और कार्यक्रम आपके लिए यहाँ इकट्ठा हैं।' },
        tiles: { title: 'तीन द्वार', body: '"मेरा समुदाय" में समूह और सत्संग हैं। "कार्यक्रम" में आने वाले आयोजन हैं। "मेरी सेवा" ब्रज में सेवा का रास्ता खोलती है।' },
        mine: { title: 'मेरा परिवार', body: 'जिन समूहों से आप जुड़ते हैं, वे यहाँ सबसे पहले दिखते हैं। "सभी देखें" दबाकर सारे समूह देखिए और अपनी पसंद चुनिए।' },
        private: { title: 'केवल आपके फ़ोन में', body: 'समूह से जुड़ना या आने की बात चुनना केवल इसी फ़ोन में सहेजा जाता है। किसी को सूचना नहीं जाती और कुछ बुक नहीं होता।' },
      },
    },
    hinglish: {
      title: 'Brij Parivar',
      summary: 'Bhakton aur satsangon ka aapka Brij parivar',
      what: 'Brij Parivar woh jagah hai jahan aapko apne jaise bhakton ke samudaay, satsang aur kaaryakram milte hain.',
      why: 'Aap dekh sakte hain ki aapke paas kaun milta hai, aur apne samoohon aur kaaryakramon ki apni list rakh sakte hain.',
      steps: {
        welcome: { title: 'Bhakt ek saath', body: 'Yeh aapka Brij parivar hai. Bhakton ke samooh aur kaaryakram aapke liye yahan ikatthe hain.' },
        tiles: { title: 'Teen dwaar', body: '"Mera samudaay" mein samooh aur satsang hain. "Kaaryakram" mein aane wale aayojan hain. "Meri seva" Brij mein seva ka raasta kholti hai.' },
        mine: { title: 'Mera parivar', body: 'Jin samoohon se aap judte hain, woh yahan sabse pehle dikhte hain. "Sabhi dekhein" dabakar saare samooh dekhiye aur apni pasand chuniye.' },
        private: { title: 'Sirf aapke phone mein', body: 'Samooh se judna ya aane ki baat chunna sirf isi phone mein save hota hai. Kisi ko soochna nahin jaati aur kuch book nahin hota.' },
      },
    },
    gu: {
      title: 'વ્રજ પરિવાર',
      summary: 'ભક્તો અને સત્સંગોનો તમારો વ્રજ પરિવાર',
      what: 'વ્રજ પરિવાર એ જગ્યા છે જ્યાં તમને તમારા જેવા ભક્તોના સમુદાયો, સત્સંગ અને કાર્યક્રમો મળે છે.',
      why: 'તમે જોઈ શકો છો કે તમારી નજીક કોણ મળે છે, અને તમારા જૂથો અને કાર્યક્રમોની તમારી પોતાની યાદી રાખી શકો છો.',
      steps: {
        welcome: { title: 'ભક્તો સાથે', body: 'આ તમારો વ્રજ પરિવાર છે. ભક્તોના જૂથો અને કાર્યક્રમો તમારા માટે અહીં એકઠા છે.' },
        tiles: { title: 'ત્રણ દ્વાર', body: '"મારો સમુદાય" માં જૂથો અને સત્સંગ છે. "કાર્યક્રમો" માં આવનારા આયોજનો છે. "મારી સેવા" વ્રજમાં સેવાનો રસ્તો ખોલે છે.' },
        mine: { title: 'મારો પરિવાર', body: 'જે જૂથોમાં તમે જોડાઓ છો તે અહીં સૌથી પહેલા દેખાય છે. "બધા જુઓ" દબાવીને બધા જૂથો જુઓ અને તમારી પસંદ ચૂંટો.' },
        private: { title: 'ફક્ત તમારા ફોનમાં', body: 'જૂથમાં જોડાવું કે આવવાનું પસંદ કરવું ફક્ત આ ફોનમાં સચવાય છે. કોઈને જાણ થતી નથી અને કશું બુક થતું નથી.' },
      },
    },
  },
};
