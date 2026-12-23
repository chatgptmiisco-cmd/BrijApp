import type { GuideTour } from '../guide-types';

/**
 * Mera Bhajan: recording or uploading a bhajan in your own voice and finding it again. Targets: `bhajan.record`, `bhajan.upload`,
 * `bhajan.library` (home) and `bhajan.search` (library). The record and upload steps only explain; the one tap step opens the library.
 */
export const bhajanTour: GuideTour = {
  id: 'bhajan',
  version: 1,
  since: '1.1.0',
  route: '/bhajan',
  art: 'icon.flute',
  order: 70,
  offerOnVisit: true,
  steps: [
    { id: 'record', target: 'bhajan.record', route: '/bhajan', kind: 'info' },
    { id: 'upload', target: 'bhajan.upload', route: '/bhajan', kind: 'info' },
    { id: 'library', target: 'bhajan.library', route: '/bhajan', kind: 'tap', safe: 'navigation' },
    { id: 'search', target: 'bhajan.search', route: '/bhajan/library', kind: 'info' },
  ],
  copy: {
    en: {
      title: 'Your own bhajan',
      summary: 'Sing in your voice and keep it',
      what: 'Mera Bhajan lets you record a bhajan in your own voice, or add an old recording, and keep it safely on this phone.',
      why: 'You can listen to your devotion any time, and share it with your family. No instrument is needed.',
      steps: {
        record: { title: 'Record a new bhajan', body: 'This button starts a recording with your voice. It begins only when you choose, and you can listen before you keep it.' },
        upload: { title: 'Add an old recording', body: 'Already have a bhajan on your phone? Use this button to pick it and keep it here.' },
        library: { title: 'Your bhajans', body: 'Tap My Bhajans to see everything you have saved. Tap it now to open the list.' },
        search: { title: 'Find a bhajan', body: 'Type a name here to find a bhajan. The buttons below show only favourites, recorded or uploaded ones.' },
      },
    },
    hi: {
      title: 'आपका अपना भजन',
      summary: 'अपनी आवाज़ में गाइए और सहेजिए',
      what: 'मेरा भजन में आप अपनी आवाज़ में भजन रिकॉर्ड कर सकते हैं, या पुरानी रिकॉर्डिंग जोड़ सकते हैं, और उसे इसी फ़ोन में सुरक्षित रख सकते हैं।',
      why: 'आप अपनी भक्ति कभी भी सुन सकते हैं और परिवार को सुना सकते हैं। किसी वाद्य की ज़रूरत नहीं।',
      steps: {
        record: { title: 'नया भजन रिकॉर्ड करें', body: 'यह बटन आपकी आवाज़ की रिकॉर्डिंग शुरू करता है। यह तभी शुरू होती है जब आप चाहें, और सहेजने से पहले सुन सकते हैं।' },
        upload: { title: 'पुरानी रिकॉर्डिंग जोड़िए', body: 'फ़ोन में पहले से कोई भजन है? इस बटन से उसे चुनिए और यहाँ रख लीजिए।' },
        library: { title: 'आपके भजन', body: 'सहेजे हुए सब भजन देखने के लिए मेरे भजन दबाइए। अभी दबाकर सूची खोलिए।' },
        search: { title: 'भजन खोजिए', body: 'भजन ढूँढने के लिए यहाँ नाम लिखिए। नीचे के बटन केवल पसंदीदा, रिकॉर्ड किए या अपलोड किए भजन दिखाते हैं।' },
      },
    },
    hinglish: {
      title: 'Aapka apna bhajan',
      summary: 'Apni awaaz mein gaaiye aur sahejiye',
      what: 'Mera Bhajan mein aap apni awaaz mein bhajan record kar sakte hain, ya purani recording jod sakte hain, aur use isi phone mein surakshit rakh sakte hain.',
      why: 'Aap apni bhakti kabhi bhi sun sakte hain aur parivar ko suna sakte hain. Kisi vaadya ki zaroorat nahi.',
      steps: {
        record: { title: 'Naya bhajan record karein', body: 'Yeh button aapki awaaz ki recording shuru karta hai. Yeh tabhi shuru hoti hai jab aap chahein, aur save karne se pehle sun sakte hain.' },
        upload: { title: 'Purani recording jodiye', body: 'Phone mein pehle se koi bhajan hai? Is button se use chuniye aur yahan rakh leejiye.' },
        library: { title: 'Aapke bhajan', body: 'Save kiye hue sab bhajan dekhne ke liye Mere Bhajan dabaiye. Abhi dabakar list kholiye.' },
        search: { title: 'Bhajan khojiye', body: 'Bhajan dhoondhne ke liye yahan naam likhiye. Neeche ke button sirf pasandida, record kiye ya upload kiye bhajan dikhate hain.' },
      },
    },
    gu: {
      title: 'તમારું પોતાનું ભજન',
      summary: 'તમારા અવાજમાં ગાઓ અને સાચવો',
      what: 'મારું ભજનમાં તમે તમારા અવાજમાં ભજન રેકોર્ડ કરી શકો છો, અથવા જૂનું રેકોર્ડિંગ ઉમેરી શકો છો, અને તેને આ ફોનમાં સુરક્ષિત રાખી શકો છો.',
      why: 'તમે તમારી ભક્તિ ગમે ત્યારે સાંભળી શકો છો અને પરિવારને સંભળાવી શકો છો. કોઈ વાદ્યની જરૂર નથી.',
      steps: {
        record: { title: 'નવું ભજન રેકોર્ડ કરો', body: 'આ બટન તમારા અવાજનું રેકોર્ડિંગ શરૂ કરે છે. તમે ઇચ્છો ત્યારે જ તે શરૂ થાય છે, અને સાચવતાં પહેલાં સાંભળી શકો છો.' },
        upload: { title: 'જૂનું રેકોર્ડિંગ ઉમેરો', body: 'ફોનમાં પહેલેથી કોઈ ભજન છે? આ બટનથી તેને પસંદ કરો અને અહીં રાખો.' },
        library: { title: 'તમારાં ભજન', body: 'સાચવેલાં બધાં ભજન જોવા મારાં ભજન દબાવો. હમણાં દબાવીને યાદી ખોલો.' },
        search: { title: 'ભજન શોધો', body: 'ભજન શોધવા અહીં નામ લખો. નીચેના બટન ફક્ત પસંદગીનાં, રેકોર્ડ કરેલાં કે અપલોડ કરેલાં ભજન બતાવે છે.' },
      },
    },
  },
};
