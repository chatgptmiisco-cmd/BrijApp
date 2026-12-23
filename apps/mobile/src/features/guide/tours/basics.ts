import type { GuideTour } from '../guide-types';

/**
 * Getting around Brij: Home, the five bottom buttons, and where every guide lives. This is the tour offered after the welcome screens.
 * Targets: `home.hero`, `home.modules` (Home), and `tabs.bar` (the bottom bar, on every tab screen).
 */
export const basicsTour: GuideTour = {
  id: 'basics',
  version: 1,
  since: '1.1.0',
  route: '/home',
  art: 'homeHero',
  order: 0,
  steps: [
    { id: 'home', target: 'home.hero', route: '/home', kind: 'info' },
    { id: 'doors', target: 'home.modules', route: '/home', kind: 'info' },
    { id: 'bar', target: 'tabs.bar', route: '/home', kind: 'info' },
  ],
  copy: {
    en: {
      title: 'Getting around Brij',
      summary: 'Home and the bottom buttons',
      what: 'Mera Brij is your companion for the land of Radha and Krishna: journeys, stories, places and your own devotion, all in one app.',
      why: 'Knowing where things are makes the whole app feel simple. This takes about a minute.',
      steps: {
        home: { title: 'This is your Home', body: 'Your greeting and your progress live here. Come back to Home any time with the first button below.' },
        doors: { title: 'Six doors into Brij', body: 'Each tile opens one part of the app: your yatra, stories, passport, sankalp, family and seva. Tap any tile to open it.' },
        bar: { title: 'The buttons at the bottom', body: 'These take you anywhere: Home, Explore, your Yatra in the middle, Parivar, and Profile. They stay in the same place on every page.' },
      },
    },
    hi: {
      title: 'ब्रज में रास्ता जानिए',
      summary: 'होम, नीचे के बटन और आपके गाइड',
      what: 'मेरा ब्रज राधा-कृष्ण की भूमि में आपका साथी है: यात्राएँ, कथाएँ, पावन स्थान और आपकी अपनी भक्ति, सब एक ही ऐप में।',
      why: 'चीज़ें कहाँ हैं, यह जान लेने से पूरा ऐप आसान लगता है। इसमें लगभग एक मिनट लगेगा।',
      steps: {
        home: { title: 'यह आपका होम है', body: 'आपका अभिनंदन और आपकी प्रगति यहीं रहती है। नीचे के पहले बटन से कभी भी होम पर लौट आइए।' },
        doors: { title: 'ब्रज के छह द्वार', body: 'हर पट्टी ऐप का एक हिस्सा खोलती है: आपकी यात्रा, कथाएँ, पासपोर्ट, संकल्प, परिवार और सेवा। कोई भी पट्टी दबाकर खोलिए।' },
        bar: { title: 'नीचे के बटन', body: 'ये आपको कहीं भी ले जाते हैं: होम, एक्सप्लोर, बीच में आपकी यात्रा, परिवार और प्रोफ़ाइल। ये हर पन्ने पर एक ही जगह रहते हैं।' },
      },
    },
    hinglish: {
      title: 'Brij mein raasta jaaniye',
      summary: 'Home, neeche ke button aur aapke guide',
      what: 'Mera Brij Radha-Krishna ki bhoomi mein aapka saathi hai: yatrayein, kathayein, pavan sthan aur aapki apni bhakti, sab ek hi app mein.',
      why: 'Cheezein kahan hain, yeh jaan lene se poora app aasan lagta hai. Isme lagbhag ek minute lagega.',
      steps: {
        home: { title: 'Yeh aapka Home hai', body: 'Aapka abhinandan aur aapki pragati yahin rehti hai. Neeche ke pehle button se kabhi bhi Home par laut aaiye.' },
        doors: { title: 'Brij ke chhah dwaar', body: 'Har patti app ka ek hissa kholti hai: aapki yatra, kathayein, passport, sankalp, parivar aur seva. Koi bhi patti dabakar kholiye.' },
        bar: { title: 'Neeche ke button', body: 'Yeh aapko kahin bhi le jaate hain: Home, Explore, beech mein aapki Yatra, Parivar aur Profile. Yeh har page par ek hi jagah rehte hain.' },
      },
    },
    gu: {
      title: 'બ્રજમાં રસ્તો જાણો',
      summary: 'હોમ, નીચેના બટન અને તમારી માર્ગદર્શિકાઓ',
      what: 'મેરા બ્રજ રાધા-કૃષ્ણની ભૂમિમાં તમારો સાથી છે: યાત્રાઓ, કથાઓ, પવિત્ર સ્થળો અને તમારી પોતાની ભક્તિ, બધું એક જ એપમાં.',
      why: 'વસ્તુઓ ક્યાં છે તે જાણવાથી આખી એપ સરળ લાગે છે. આમાં લગભગ એક મિનિટ લાગશે.',
      steps: {
        home: { title: 'આ તમારું હોમ છે', body: 'તમારું અભિવાદન અને તમારી પ્રગતિ અહીં રહે છે. નીચેના પહેલા બટનથી ગમે ત્યારે હોમ પર પાછા આવો.' },
        doors: { title: 'બ્રજના છ દ્વાર', body: 'દરેક પટ્ટી એપનો એક ભાગ ખોલે છે: તમારી યાત્રા, કથાઓ, પાસપોર્ટ, સંકલ્પ, પરિવાર અને સેવા. કોઈપણ પટ્ટી દબાવીને ખોલો.' },
        bar: { title: 'નીચેના બટન', body: 'આ તમને ક્યાંય પણ લઈ જાય છે: હોમ, એક્સપ્લોર, વચ્ચે તમારી યાત્રા, પરિવાર અને પ્રોફાઇલ. આ દરેક પાના પર એક જ જગ્યાએ રહે છે.' },
      },
    },
  },
};
