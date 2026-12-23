import type { GuideTour } from '../guide-types';

/**
 * Meri Braj Yatra: record a walk, and find the journeys already saved.
 * Targets (Yatra tab, when no journey is open): `yatra.intro`, `yatra.start`, `yatra.why`, `yatra.history`.
 * All steps are info only: starting a recording asks for location and must never be triggered by a guide.
 */
export const yatraTour: GuideTour = {
  id: 'yatra',
  version: 1,
  since: '1.1.0',
  route: '/yatra',
  art: 'yatraBanner',
  order: 10,
  offerOnVisit: true,
  steps: [
    { id: 'intro', target: 'yatra.intro', route: '/yatra', kind: 'info' },
    { id: 'start', target: 'yatra.start', route: '/yatra', kind: 'info' },
    { id: 'why', target: 'yatra.why', route: '/yatra', kind: 'info' },
    { id: 'history', target: 'yatra.history', route: '/yatra', kind: 'info' },
  ],
  copy: {
    en: {
      title: 'My Brij Journey',
      summary: 'Record your parikrama and keep it',
      what: 'This page records your walk, such as a parikrama, and keeps it safely on your phone.',
      why: 'You can look back at how far you walked, and remember each pilgrimage.',
      steps: {
        intro: { title: 'Walk at your own pace', body: 'This card is where a journey begins. You may give it a name, or keep the one already written.' },
        start: { title: 'Start when you are ready', body: 'Tap Start Parikrama when you set off. Brij will ask your permission first. You can pause or finish at any time.' },
        why: { title: 'Why location?', body: 'Brij uses your location only while you record, to measure the distance. It is never shared. Tap here to read more.' },
        history: { title: 'Your saved journeys', body: 'My journeys shows every walk you saved. You can also add an older journey by hand.' },
      },
    },
    hi: {
      title: 'मेरी ब्रज यात्रा',
      summary: 'अपनी परिक्रमा दर्ज करें और सहेजें',
      what: 'यहाँ आपकी पैदल यात्रा, जैसे परिक्रमा, दर्ज होती है। वह आपके फ़ोन में सुरक्षित रहती है।',
      why: 'आप देख सकते हैं कि कितना चले, और हर तीर्थयात्रा को याद रख सकते हैं।',
      steps: {
        intro: { title: 'अपनी गति से चलिए', body: 'यहीं से यात्रा शुरू होती है। आप इसका नाम लिख सकते हैं, या पहले से लिखा नाम रहने दीजिए।' },
        start: { title: 'तैयार हों, तब शुरू कीजिए', body: 'चलते समय "परिक्रमा शुरू करें" दबाइए। पहले आपसे अनुमति पूछी जाएगी। आप जब चाहें रोक या समाप्त कर सकते हैं।' },
        why: { title: 'लोकेशन क्यों?', body: 'दूरी नापने के लिए ही रिकॉर्डिंग के समय आपका स्थान लिया जाता है। यह कभी साझा नहीं होता। पढ़ने के लिए यहाँ दबाइए।' },
        history: { title: 'आपकी सहेजी यात्राएँ', body: '"मेरी यात्राएँ" में आपकी सहेजी हर यात्रा दिखती है। आप पिछली यात्रा भी हाथ से जोड़ सकते हैं।' },
      },
    },
    hinglish: {
      title: 'Meri Brij Yatra',
      summary: 'Apni parikrama record karein aur sahejein',
      what: 'Yahan aapki paidal yatra, jaise parikrama, record hoti hai. Woh aapke phone mein surakshit rehti hai.',
      why: 'Aap dekh sakte hain ki kitna chale, aur har tirthyatra ko yaad rakh sakte hain.',
      steps: {
        intro: { title: 'Apni gati se chaliye', body: 'Yahin se yatra shuru hoti hai. Aap iska naam likh sakte hain, ya pehle se likha naam rehne dein.' },
        start: { title: 'Taiyaar ho, tab shuru karein', body: 'Chalte samay "Parikrama Shuru Karein" dabayein. Pehle aapse permission poochhi jayegi. Aap jab chahein ruk ya samaapt kar sakte hain.' },
        why: { title: 'Location kyon?', body: 'Doori naapne ke liye hi record karte samay aapki location li jaati hai. Yeh kabhi share nahi hoti. Padhne ke liye yahan dabayein.' },
        history: { title: 'Aapki saheji yatrayein', body: '"Meri yatraein" mein aapki saheji har yatra dikhti hai. Aap pichhli yatra bhi haath se jod sakte hain.' },
      },
    },
    gu: {
      title: 'મારી વ્રજ યાત્રા',
      summary: 'તમારી પરિક્રમા નોંધો અને સાચવો',
      what: 'અહીં તમારી પગપાળા યાત્રા, જેમ કે પરિક્રમા, નોંધાય છે. તે તમારા ફોનમાં સુરક્ષિત રહે છે.',
      why: 'તમે જોઈ શકો છો કે કેટલું ચાલ્યા, અને દરેક તીર્થયાત્રાને યાદ રાખી શકો છો.',
      steps: {
        intro: { title: 'તમારી ગતિએ ચાલો', body: 'અહીંથી યાત્રા શરૂ થાય છે. તમે તેનું નામ લખી શકો છો, અથવા પહેલેથી લખેલું નામ રહેવા દો.' },
        start: { title: 'તૈયાર થાઓ ત્યારે શરૂ કરો', body: 'ચાલતી વખતે "પરિક્રમા શરૂ કરો" દબાવો. પહેલાં તમારી મંજૂરી માગવામાં આવશે. તમે ગમે ત્યારે અટકાવી કે પૂરી કરી શકો છો.' },
        why: { title: 'સ્થાન કેમ?', body: 'અંતર માપવા માટે જ નોંધણી દરમિયાન તમારું સ્થાન લેવાય છે. તે ક્યારેય વહેંચાતું નથી. વાંચવા માટે અહીં દબાવો.' },
        history: { title: 'તમારી સાચવેલી યાત્રાઓ', body: '"મારી યાત્રાઓ" માં તમારી સાચવેલી દરેક યાત્રા દેખાય છે. તમે જૂની યાત્રા હાથથી પણ ઉમેરી શકો છો.' },
      },
    },
  },
};
