import type { GuideTour } from '../guide-types';

/**
 * Brij Shravan: listening to stories of Brij. Targets (on /shravan): `shravan.tabs`, `shravan.history`.
 * The history step opens /shravan/history, where the last step is a centred card.
 */
export const shravanTour: GuideTour = {
  id: 'shravan',
  version: 1,
  since: '1.1.0',
  route: '/shravan',
  art: 'shravanCover',
  order: 20,
  offerOnVisit: true,
  steps: [
    { id: 'tabs', target: 'shravan.tabs', route: '/shravan', kind: 'info' },
    { id: 'listen', route: '/shravan', kind: 'info' },
    { id: 'history', target: 'shravan.history', route: '/shravan', kind: 'tap', safe: 'navigation' },
    { id: 'historyPage', route: '/shravan/history', kind: 'info' },
  ],
  copy: {
    en: {
      title: 'Hearing the stories of Brij',
      summary: 'Listen to stories of the holy places',
      what: 'Brij Shravan lets you listen to reviewed stories of the places of Brij, told in a calm voice.',
      why: 'You can hear about a holy place at home, on the road or at the temple, without reading anything.',
      steps: {
        tabs: { title: 'Stories and Bhakti Sangrah', body: 'These two buttons switch between spoken Stories and the Bhakti Sangrah, a library of prayers and songs.' },
        listen: { title: 'Choose a story and listen', body: 'Tap any story to open it, then tap the play button. The story is told in Hindi first. On the story page you can pick another language.' },
        history: { title: 'Your listening history', body: 'This button shows what you have heard. Tap it now to see.' },
        historyPage: { title: 'Pick up where you left', body: 'Every story you play is listed here, so you can find it again. Go back with the round arrow at the top.' },
      },
    },
    hi: {
      title: 'ब्रज की कथाएँ सुनना',
      summary: 'पावन स्थानों की कथाएँ सुनिए',
      what: 'ब्रज श्रवण में आप ब्रज के स्थानों की जाँची-परखी कथाएँ शांत आवाज़ में सुन सकते हैं।',
      why: 'घर पर, रास्ते में या मंदिर में, बिना कुछ पढ़े आप किसी पावन स्थान के बारे में सुन सकते हैं।',
      steps: {
        tabs: { title: 'कथाएँ और भक्ति संग्रह', body: 'ये दो बटन आपको सुनने की कथाओं और भक्ति संग्रह के बीच ले जाते हैं। भक्ति संग्रह में प्रार्थनाएँ और भजन हैं।' },
        listen: { title: 'कथा चुनिए और सुनिए', body: 'कोई भी कथा दबाकर खोलिए, फिर चलाने वाला बटन दबाइए। कथा पहले हिंदी में सुनाई जाती है। कथा के पन्ने पर आप दूसरी भाषा चुन सकते हैं।' },
        history: { title: 'आपका सुनने का इतिहास', body: 'यह बटन दिखाता है कि आपने क्या सुना है। अभी इसे दबाकर देखिए।' },
        historyPage: { title: 'जहाँ छोड़ा था, वहीं से', body: 'आपने जो भी कथा चलाई, वह यहाँ दिखती है, ताकि आप उसे फिर पा सकें। ऊपर के गोल तीर से पीछे लौटिए।' },
      },
    },
    hinglish: {
      title: 'Brij ki kathayein sunna',
      summary: 'Pavan sthanon ki kathayein suniye',
      what: 'Brij Shravan mein aap Brij ke sthanon ki jaanchi-parkhi kathayein shaant awaaz mein sun sakte hain.',
      why: 'Ghar par, raaste mein ya mandir mein, bina kuch padhe aap kisi pavan sthan ke baare mein sun sakte hain.',
      steps: {
        tabs: { title: 'Kathayein aur Bhakti Sangrah', body: 'Yeh do button aapko sunne ki kathayein aur Bhakti Sangrah ke beech le jaate hain. Bhakti Sangrah mein prarthanayein aur bhajan hain.' },
        listen: { title: 'Katha chuniye aur suniye', body: 'Koi bhi katha dabakar kholiye, phir play button dabaiye. Katha pehle Hindi mein sunai jaati hai. Katha ke page par aap doosri bhasha chun sakte hain.' },
        history: { title: 'Aapka sunne ka itihaas', body: 'Yeh button dikhata hai ki aapne kya suna hai. Abhi ise dabakar dekhiye.' },
        historyPage: { title: 'Jahan chhoda tha, wahin se', body: 'Aapne jo bhi katha chalayi, woh yahan dikhti hai, taaki aap use phir pa sakein. Upar ke gol teer se peeche laut aaiye.' },
      },
    },
    gu: {
      title: 'વ્રજની કથાઓ સાંભળવી',
      summary: 'પાવન સ્થળોની કથાઓ સાંભળો',
      what: 'વ્રજ શ્રવણમાં તમે વ્રજના સ્થળોની ચકાસાયેલી કથાઓ શાંત અવાજમાં સાંભળી શકો છો.',
      why: 'ઘરે, રસ્તામાં કે મંદિરમાં, કંઈ વાંચ્યા વગર તમે કોઈ પાવન સ્થળ વિશે સાંભળી શકો છો.',
      steps: {
        tabs: { title: 'કથાઓ અને ભક્તિ સંગ્રહ', body: 'આ બે બટન તમને સાંભળવાની કથાઓ અને ભક્તિ સંગ્રહ વચ્ચે લઈ જાય છે. ભક્તિ સંગ્રહમાં પ્રાર્થનાઓ અને ભજનો છે.' },
        listen: { title: 'કથા પસંદ કરો અને સાંભળો', body: 'કોઈપણ કથા દબાવીને ખોલો, પછી ચલાવવાનું બટન દબાવો. કથા પહેલા હિન્દીમાં સંભળાવાય છે. કથાના પાના પર તમે બીજી ભાષા પસંદ કરી શકો છો.' },
        history: { title: 'તમારો સાંભળવાનો ઇતિહાસ', body: 'આ બટન બતાવે છે કે તમે શું સાંભળ્યું છે. હમણાં તેને દબાવીને જુઓ.' },
        historyPage: { title: 'જ્યાં છોડ્યું હતું ત્યાંથી', body: 'તમે જે કથા ચલાવી તે અહીં દેખાય છે, જેથી તમે તેને ફરી શોધી શકો. ઉપરના ગોળ તીરથી પાછા જાઓ.' },
      },
    },
  },
};
