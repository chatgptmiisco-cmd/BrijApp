import type { GuideTour } from '../guide-types';

/**
 * My Seva: finding organisations, personal donation notes, listing an organisation.
 * Targets (/seva): `seva.donations`, `seva.search`, `seva.categories`, `seva.register`.
 * The only tap step opens "My donations", which is a screen of the person's own notes (nothing is paid or saved by opening it).
 * "My requests" is not targeted: that row only appears after an organisation request was sent.
 */
export const sevaTour: GuideTour = {
  id: 'seva',
  version: 1,
  since: '1.1.0',
  route: '/seva',
  art: 'sevaHero',
  order: 60,
  offerOnVisit: true,
  steps: [
    { id: 'search', target: 'seva.search', route: '/seva', kind: 'info' },
    { id: 'categories', target: 'seva.categories', route: '/seva', kind: 'info' },
    { id: 'donations', target: 'seva.donations', route: '/seva', kind: 'tap', safe: 'navigation' },
    { id: 'notes', route: '/seva/donations', kind: 'info' },
    { id: 'register', target: 'seva.register', route: '/seva', kind: 'info' },
  ],
  copy: {
    en: {
      title: 'My Seva',
      summary: 'Find organisations and serve Brij',
      what: 'My Seva is a directory of organisations that serve Brij. You can find them, contact them and keep notes of your own giving.',
      why: 'You can reach good work near you directly. Nothing is paid or booked in this app.',
      steps: {
        search: { title: 'Search here', body: 'Tap this bar to look for an organisation, a service or a place. You can also choose a state or city.' },
        categories: { title: 'Areas of work', body: 'Each circle is a kind of seva, such as food or cows. Slide sideways and tap one to see those organisations.' },
        donations: { title: 'My donations', body: 'Tap this row to see your own notes of what you have given.' },
        notes: { title: 'Your own notes', body: 'These notes stay on this phone. The app takes no payment and cannot confirm a gift. After you send a request for an organisation, "My requests" appears on the page before.' },
        register: { title: 'List an organisation', body: 'If you run an organisation, you can ask to list it here so that people can reach you. Nothing is sent until you choose to send it.' },
      },
    },
    hi: {
      title: 'मेरी सेवा',
      summary: 'संस्थाएँ खोजिए और ब्रज की सेवा कीजिए',
      what: 'मेरी सेवा ब्रज की सेवा करने वाली संस्थाओं की निर्देशिका है। यहाँ आप उन्हें खोज सकते हैं, उनसे संपर्क कर सकते हैं और अपने दान के नोट रख सकते हैं।',
      why: 'आप अपने पास के अच्छे कार्यों तक सीधे पहुँच सकते हैं। इस ऐप में कुछ भी भुगतान या बुक नहीं होता।',
      steps: {
        search: { title: 'यहाँ खोजिए', body: 'संस्था, सेवा या स्थान खोजने के लिए इस पट्टी को दबाइए। आप राज्य या शहर भी चुन सकते हैं।' },
        categories: { title: 'कार्य क्षेत्र', body: 'हर गोला एक तरह की सेवा है, जैसे भोजन या गौ सेवा। बगल में सरकाइए और किसी एक को दबाकर उसकी संस्थाएँ देखिए।' },
        donations: { title: 'मेरे दान', body: 'आपने जो दिया उसके अपने नोट देखने के लिए इस पंक्ति को दबाइए।' },
        notes: { title: 'आपके अपने नोट', body: 'ये नोट इसी फ़ोन में रहते हैं। ऐप भुगतान नहीं लेता और किसी दान की पुष्टि नहीं करता। संस्था का अनुरोध भेजने के बाद "मेरे अनुरोध" पिछले पन्ने पर दिखता है।' },
        register: { title: 'अपनी संस्था जोड़ें', body: 'अगर आप कोई संस्था चलाते हैं, तो उसे यहाँ जुड़वाने का अनुरोध कर सकते हैं ताकि लोग आप तक पहुँचें। आप भेजना चुनें, तभी कुछ भेजा जाता है।' },
      },
    },
    hinglish: {
      title: 'Meri seva',
      summary: 'Sansthayein khojiye aur Brij ki seva kijiye',
      what: 'Meri seva Brij ki seva karne wali sansthaon ki directory hai. Yahan aap unhein khoj sakte hain, unse sampark kar sakte hain aur apne daan ke note rakh sakte hain.',
      why: 'Aap apne paas ke achhe kaamon tak seedhe pahunch sakte hain. Is app mein kuch bhi bhugtaan ya book nahin hota.',
      steps: {
        search: { title: 'Yahan khojiye', body: 'Sanstha, seva ya sthaan khojne ke liye is patti ko dabaiye. Aap rajya ya shehar bhi chun sakte hain.' },
        categories: { title: 'Karya kshetra', body: 'Har gola ek tarah ki seva hai, jaise bhojan ya gau seva. Baaju mein sarkaiye aur kisi ek ko dabakar uski sansthayein dekhiye.' },
        donations: { title: 'Mere daan', body: 'Aapne jo diya uske apne note dekhne ke liye is row ko dabaiye.' },
        notes: { title: 'Aapke apne note', body: 'Yeh note isi phone mein rehte hain. App bhugtaan nahin leta aur kisi daan ki pushti nahin karta. Sanstha ka anurodh bhejne ke baad "Mere anurodh" pichhle page par dikhta hai.' },
        register: { title: 'Apni sanstha judwayein', body: 'Agar aap koi sanstha chalate hain, to use yahan judwane ka anurodh kar sakte hain taaki log aap tak pahunchein. Aap bhejna chunein, tabhi kuch bheja jaata hai.' },
      },
    },
    gu: {
      title: 'મારી સેવા',
      summary: 'સંસ્થાઓ શોધો અને બ્રજની સેવા કરો',
      what: 'મારી સેવા બ્રજની સેવા કરતી સંસ્થાઓની નિર્દેશિકા છે. અહીં તમે તેમને શોધી શકો છો, સંપર્ક કરી શકો છો અને તમારા દાનની નોંધ રાખી શકો છો.',
      why: 'તમે તમારી નજીકના સારા કાર્યો સુધી સીધા પહોંચી શકો છો. આ એપમાં કંઈ ચૂકવણી કે બુકિંગ થતું નથી.',
      steps: {
        search: { title: 'અહીં શોધો', body: 'સંસ્થા, સેવા કે સ્થળ શોધવા માટે આ પટ્ટી દબાવો. તમે રાજ્ય કે શહેર પણ પસંદ કરી શકો છો.' },
        categories: { title: 'કાર્ય ક્ષેત્ર', body: 'દરેક ગોળ એક પ્રકારની સેવા છે, જેમ કે ભોજન કે ગૌ સેવા. બાજુમાં સરકાવો અને કોઈ એકને દબાવીને તેની સંસ્થાઓ જુઓ.' },
        donations: { title: 'મારા દાન', body: 'તમે જે આપ્યું તેની તમારી પોતાની નોંધ જોવા માટે આ પંક્તિ દબાવો.' },
        notes: { title: 'તમારી પોતાની નોંધ', body: 'આ નોંધ આ જ ફોનમાં રહે છે. એપ ચૂકવણી લેતી નથી અને કોઈ દાનની ખાતરી કરતી નથી. સંસ્થાની વિનંતી મોકલ્યા પછી "મારી વિનંતીઓ" આગળના પાના પર દેખાય છે.' },
        register: { title: 'તમારી સંસ્થા ઉમેરો', body: 'જો તમે કોઈ સંસ્થા ચલાવો છો, તો તેને અહીં ઉમેરવાની વિનંતી કરી શકો છો, જેથી લોકો તમારો સંપર્ક કરી શકે. તમે મોકલવાનું પસંદ કરો ત્યારે જ કંઈ મોકલાય છે.' },
      },
    },
  },
};
