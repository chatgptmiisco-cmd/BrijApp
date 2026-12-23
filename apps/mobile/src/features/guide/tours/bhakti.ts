import type { GuideTour } from '../guide-types';

/**
 * Bhakti Sangrah: the library of prayers and recordings. Targets (on /bhakti and on the Bhakti tab of Brij Shravan):
 * `bhakti.switch`, `bhakti.search`, `bhakti.voice` (only while Recordings is open), `bhakti.view`. All are info steps.
 */
export const bhaktiTour: GuideTour = {
  id: 'bhakti',
  version: 1,
  since: '1.1.0',
  route: '/bhakti',
  art: 'shravanCover',
  order: 80,
  offerOnVisit: true,
  steps: [
    { id: 'switch', target: 'bhakti.switch', route: '/bhakti', kind: 'info' },
    { id: 'search', target: 'bhakti.search', route: '/bhakti', kind: 'info' },
    { id: 'voice', target: 'bhakti.voice', route: '/bhakti', kind: 'info' },
    { id: 'view', target: 'bhakti.view', route: '/bhakti', kind: 'info' },
    { id: 'open', route: '/bhakti', kind: 'info' },
  ],
  copy: {
    en: {
      title: 'Prayers and songs',
      summary: 'Find an aarti or bhajan to read or hear',
      what: 'Bhakti Sangrah is a library of prayers, aartis and bhajans that you can read or listen to.',
      why: 'Your favourite aarti or bhajan is always a few taps away, for your morning prayer or for the temple.',
      steps: {
        switch: { title: 'Recordings or Prayers', body: 'Choose Recordings to hear songs. Choose Prayers to read the words of an aarti or prayer.' },
        search: { title: 'Search by name', body: 'Tap here and type a name, such as Hanuman Chalisa. Only matching items will stay on the page.' },
        voice: { title: 'Choose the voice', body: 'In Recordings you can choose AI voice or Human voice. Tap the one you like better.' },
        view: { title: 'Grid or list', body: 'These two buttons change how the items look: pictures in a grid, or a simple list. Use what is easier for your eyes.' },
        open: { title: 'Open one and enjoy', body: 'Tap any item to open it. A recording starts playing and a prayer shows its words. Playing is always your choice.' },
      },
    },
    hi: {
      title: 'प्रार्थनाएँ और भजन',
      summary: 'आरती या भजन खोजिए, पढ़िए और सुनिए',
      what: 'भक्ति संग्रह प्रार्थनाओं, आरतियों और भजनों का पुस्तकालय है, जिन्हें आप पढ़ या सुन सकते हैं।',
      why: 'आपकी प्रिय आरती या भजन बस कुछ बार दबाने की दूरी पर है, सुबह की पूजा या मंदिर के लिए।',
      steps: {
        switch: { title: 'रिकॉर्डिंग या प्रार्थनाएँ', body: 'गीत सुनने के लिए "रिकॉर्डिंग" चुनिए। आरती या प्रार्थना के शब्द पढ़ने के लिए "प्रार्थनाएँ" चुनिए।' },
        search: { title: 'नाम से खोजिए', body: 'यहाँ दबाइए और कोई नाम लिखिए, जैसे हनुमान चालीसा। केवल मेल खाने वाली चीज़ें पन्ने पर रहेंगी।' },
        voice: { title: 'आवाज़ चुनिए', body: 'रिकॉर्डिंग में आप "एआई आवाज़" या "मानव आवाज़" चुन सकते हैं। जो अच्छी लगे, उसे दबाइए।' },
        view: { title: 'ग्रिड या सूची', body: 'ये दो बटन चीज़ों का रूप बदलते हैं: चित्रों वाला ग्रिड, या सीधी-सादी सूची। जो आँखों को आसान लगे, वही रखिए।' },
        open: { title: 'एक खोलिए और आनंद लीजिए', body: 'कोई भी चीज़ दबाकर खोलिए। रिकॉर्डिंग चलने लगती है और प्रार्थना के शब्द दिखते हैं। सुनना सदा आपकी इच्छा से होता है।' },
      },
    },
    hinglish: {
      title: 'Prarthanayein aur bhajan',
      summary: 'Aarti ya bhajan khojiye, padhiye aur suniye',
      what: 'Bhakti Sangrah prarthanaon, aartiyon aur bhajanon ka pustakalay hai, jinhe aap padh ya sun sakte hain.',
      why: 'Aapki priya aarti ya bhajan bas kuch baar dabane ki doori par hai, subah ki puja ya mandir ke liye.',
      steps: {
        switch: { title: 'Recordings ya Prarthanayein', body: 'Geet sunne ke liye Recordings chuniye. Aarti ya prarthna ke shabd padhne ke liye Prarthanayein chuniye.' },
        search: { title: 'Naam se khojiye', body: 'Yahan dabaiye aur koi naam likhiye, jaise Hanuman Chalisa. Sirf mel khane wali cheezein page par rahengi.' },
        voice: { title: 'Awaaz chuniye', body: 'Recordings mein aap AI awaaz ya Insaani awaaz chun sakte hain. Jo achhi lage, use dabaiye.' },
        view: { title: 'Grid ya list', body: 'Yeh do button cheezon ka roop badalte hain: tasveeron wala grid, ya seedhi-saadi list. Jo aankhon ko aasan lage, wahi rakhiye.' },
        open: { title: 'Ek kholiye aur anand lijiye', body: 'Koi bhi cheez dabakar kholiye. Recording chalne lagti hai aur prarthna ke shabd dikhte hain. Sunna sada aapki ichha se hota hai.' },
      },
    },
    gu: {
      title: 'પ્રાર્થનાઓ અને ભજનો',
      summary: 'આરતી કે ભજન શોધો, વાંચો અને સાંભળો',
      what: 'ભક્તિ સંગ્રહ પ્રાર્થનાઓ, આરતીઓ અને ભજનોનું પુસ્તકાલય છે, જેને તમે વાંચી કે સાંભળી શકો છો.',
      why: 'તમારી પ્રિય આરતી કે ભજન બસ થોડા સ્પર્શ દૂર છે, સવારની પૂજા કે મંદિર માટે.',
      steps: {
        switch: { title: 'રેકોર્ડિંગ કે પ્રાર્થનાઓ', body: 'ગીત સાંભળવા માટે "રેકોર્ડિંગ" પસંદ કરો. આરતી કે પ્રાર્થનાના શબ્દો વાંચવા "પ્રાર્થનાઓ" પસંદ કરો.' },
        search: { title: 'નામથી શોધો', body: 'અહીં દબાવો અને કોઈ નામ લખો, જેમ કે હનુમાન ચાલીસા. ફક્ત મળતી વસ્તુઓ પાના પર રહેશે.' },
        voice: { title: 'અવાજ પસંદ કરો', body: 'રેકોર્ડિંગમાં તમે "એઆઈ અવાજ" કે "માનવ અવાજ" પસંદ કરી શકો છો. જે ગમે તે દબાવો.' },
        view: { title: 'ગ્રિડ કે યાદી', body: 'આ બે બટન વસ્તુઓનું રૂપ બદલે છે: ચિત્રોવાળું ગ્રિડ, કે સીધી-સાદી યાદી. જે આંખોને સહેલું લાગે તે રાખો.' },
        open: { title: 'એક ખોલો અને આનંદ લો', body: 'કોઈપણ વસ્તુ દબાવીને ખોલો. રેકોર્ડિંગ વાગવા લાગે છે અને પ્રાર્થનાના શબ્દો દેખાય છે. સાંભળવું હંમેશા તમારી ઇચ્છાથી થાય છે.' },
      },
    },
  },
};
