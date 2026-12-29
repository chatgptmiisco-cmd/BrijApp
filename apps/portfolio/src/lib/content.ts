// All words on the site, in English and Hindi. Nothing here describes a feature the app does not have:
// each feature carries a status that follows docs/ASSETS.md ("Feature status").
export type Locale = 'en' | 'hi';
export type FeatureId = 'yatra' | 'parivar' | 'seva' | 'shravan' | 'passport' | 'sankalp' | 'bhakti' | 'bhajan';
export type Status = 'available' | 'rolling';

export interface Feature {
  id: FeatureId;
  name: string;
  native: string;
  line: string;
  body: string;
  points: string[];
  status: Status;
}
export interface Place {
  id: string;
  name: string;
  native: string;
  line: string;
  art?: string;
  tint: string;
}
export interface Heritage {
  id: string;
  label: string;
  title: string;
  body: string;
  art: string;
  note?: string;
}

export interface Content {
  meta: { title: string; description: string };
  nav: { home: string; explore: string; features: string; vision: string; download: string; menu: string; close: string; language: string; other: string; otherHref: string };
  hero: { eyebrow: string; lines: string[]; native: string; lead: string; primary: string; secondary: string; scroll: string };
  discover: { eyebrow: string; title: string; lead: string; hint: string; places: Place[] };
  features: { eyebrow: string; title: string; lead: string; legendAvailable: string; legendRolling: string; legend: string; items: Feature[] };
  shravan: { eyebrow: string; title: string; lead: string; stories: { name: string; where: string; art: string }[]; nowPlaying: string; readAloud: string; truth: string; artNote: string; chips: string[] };
  heritage: { eyebrow: string; title: string; lead: string; items: Heritage[]; source: string };
  seva: { eyebrow: string; title: string; lead: string; ways: { name: string; line: string }[]; categories: string[]; no: string; noBody: string };
  vision: { eyebrow: string; quote: string; body: string; principles: { title: string; body: string }[]; languages: string };
  download: { eyebrow: string; title: string; lead: string; webLabel: string; webOpen: string; webHref: string; playLabel: string; storeLabel: string; soon: string; note: string; photos: string };
  footer: { tagline: string; nav: string; privacyTitle: string; privacyBody: string; copyright: string; credits: string };
}

const en: Content = {
  meta: {
    title: 'Mera Brij: a companion for everyone who loves Braj',
    description:
      'Mera Brij is a mobile app for people who love Braj. Record your pilgrimages, keep your own sankalps, hear stories of the places you pass and find organisations doing seva, in your own language.',
  },
  nav: { home: 'Home', explore: 'Explore Brij', features: 'App Features', vision: 'Our Vision', download: 'Download App', menu: 'Menu', close: 'Close', language: 'Language', other: 'हिन्दी', otherHref: '/hi/' },
  hero: {
    eyebrow: 'Mera Brij · the app',
    lines: ['Experience Braj.', 'Carry it in', 'your heart.'],
    native: 'ब्रज की दिव्यता, अब आपके साथ।',
    lead: 'A companion for everyone who loves Braj. Record your pilgrimages, keep your own commitments, hear the stories of the places you pass and find service to take part in, in your own language.',
    primary: 'Get early access',
    secondary: 'Explore the app',
    scroll: 'Scroll',
  },
  discover: {
    eyebrow: 'Discover',
    title: 'The world of Braj',
    lead: 'Eighty-four kos of devotion, remembered one place at a time. These are the names pilgrims carry with them.',
    hint: 'Scroll sideways',
    places: [
      { id: 'vrindavan', name: 'Vrindavan', native: 'वृन्दावन', line: 'Where Krishna’s youth is remembered, in temples, groves and lanes that still ring with his name.', art: 'vrindavan-keshi', tint: '#5a2431' },
      { id: 'mathura', name: 'Mathura', native: 'मथुरा', line: 'The birthplace of Krishna, on the banks of the Yamuna.', art: 'mathura-ghat-boats', tint: '#3c2a1f' },
      { id: 'govardhan', name: 'Govardhan', native: 'गोवर्धन', line: 'The sacred hill Krishna lifted for his villagers, circled on foot by pilgrims.', art: 'govardhan-hill', tint: '#27402f' },
      { id: 'barsana', name: 'Barsana', native: 'बरसाना', line: 'The village of Radha Rani, set on the hills above the plain.', art: 'barsana-radharani', tint: '#6a2233' },
      { id: 'nandgaon', name: 'Nandgaon', native: 'नंदगाँव', line: 'The village of Nand Baba, where Krishna’s family made their home.', art: 'nandgaon-view', tint: '#4a3320' },
      { id: 'gokul', name: 'Gokul', native: 'गोकुल', line: 'Where the infant Krishna grew up among the cowherds.', art: 'gokul-ramanreti', tint: '#34462f' },
      { id: 'radhakund', name: 'Radha Kund', native: 'राधा कुंड', line: 'The sacred kund of Radha, near Govardhan, held dear by every bhakt who visits.', art: 'radhakund', tint: '#2d4a4a' },
    ],
  },
  features: {
    eyebrow: 'Inside the app',
    title: 'Eight ways to stay close to Braj',
    lead: 'Every screen is built for devotion first: calm, private and in your language.',
    legendAvailable: 'Available',
    legendRolling: 'Rolling out',
    legend: 'Rolling out means the feature is built into the app and is still being tested and completed.',
    items: [
      {
        id: 'yatra', name: 'Meri Braj Yatra', native: 'मेरी ब्रज यात्रा',
        line: 'Remember every parikrama.',
        body: 'Start a journey and the app records the path you walk, the distance and the time, even with the screen locked. Your journeys stay on your phone.',
        points: ['Pause and resume without losing the route', 'Honest about gaps: it never joins what it could not record', 'Private by default'],
        status: 'available',
      },
      {
        id: 'parivar', name: 'Mera Braj Parivar', native: 'मेरा ब्रज परिवार',
        line: 'Find your Brij family.',
        body: 'Look for devotees in your own city, browse groups by city and see upcoming events.',
        points: ['Discover groups and events near you', 'Keep a list of the groups you follow'],
        status: 'rolling',
      },
      {
        id: 'seva', name: 'My Seva', native: 'मेरी सेवा',
        line: 'Find service, then reach out directly.',
        body: 'A directory of organisations that serve Braj and beyond. Search by place and category, read what they do and contact them yourself.',
        points: ['Volunteer, services, goods or a direct donation: you see how each organisation accepts help', 'No payments or bookings inside the app'],
        status: 'available',
      },
      {
        id: 'shravan', name: 'Brij Shravan', native: 'ब्रज श्रवण',
        line: 'Hear the places you pass.',
        body: 'Stories of Braj’s sacred places, read aloud as you walk, so a lane or a kund is never just a name on a signboard.',
        points: ['Stories grouped by place', 'Keeps playing when the screen is locked'],
        status: 'rolling',
      },
      {
        id: 'passport', name: 'Yatra Passport', native: 'यात्रा पासपोर्ट',
        line: 'A keepsake of every place you have been.',
        body: 'Mark the sacred places you visit and collect a painted stamp for each. It is a personal memory, not proof of darshan.',
        points: ['Stamps for the places you choose to mark', 'Visible only to you'],
        status: 'rolling',
      },
      {
        id: 'sankalp', name: 'Mera Sankalp', native: 'मेरा संकल्प',
        line: 'Commitments, kept private.',
        body: 'Set your own spiritual goals. Count a daily naam jap of 108 on a bead ring, and see your malas and your calendar without ranks or streaks.',
        points: ['Naam jap with a tap counter', 'Goals only you can see'],
        status: 'available',
      },
      {
        id: 'bhakti', name: 'Bhakti Sangrah', native: 'भक्ति संग्रह',
        line: 'Mantras, aartis, chalisas and prayers.',
        body: 'A library of prayers you can search by deity or category, with transliteration and the meaning beside the words.',
        points: ['Search by deity or category', 'Hindi, English and Gujarati meanings'],
        status: 'rolling',
      },
      {
        id: 'bhajan', name: 'Mera Bhajan', native: 'मेरा भजन',
        line: 'Your voice, your devotion.',
        body: 'Record yourself singing, choose a style and listen to your own bhajan. You do not need any instrument.',
        points: ['Record or upload a recording', 'Choose the style of your bhajan'],
        status: 'rolling',
      },
    ],
  },
  shravan: {
    eyebrow: 'Brij Shravan',
    title: 'Let the place tell its own story.',
    lead: 'Walking from Mansi Ganga to Radha Kund? Open a story and your phone reads it to you, in your language, while your eyes stay on the road.',
    stories: [
      { name: 'Giriraj', where: 'Govardhan', art: 'art-govardhan' },
      { name: 'Mansi Ganga', where: 'Govardhan', art: 'art-night-walk' },
      { name: 'Radha Kund', where: 'Radha Kund', art: 'art-radha-enters' },
    ],
    nowPlaying: 'Now reading aloud',
    readAloud: 'Read aloud by your phone',
    truth: 'Stories are read aloud by your phone’s own voice. Recorded narration is added only where we hold the rights to it.',
    artNote: 'Paintings are historic Mughal and Pahari works, shown as illustration. Only the Giriraj painting depicts its story.',
    chips: ['Stories', 'By place', 'Around you'],
  },
  heritage: {
    eyebrow: 'Sacred heritage',
    title: 'One land, many kinds of holy.',
    lead: 'Braj is not one temple but a whole landscape: shrines, kunds, ghats, groves and the long walks that join them. The app’s atlas gathers them from public sources.',
    source: 'The atlas is built from public sources and is still being reviewed. Photographs show the real places and are credited on the credits page.',
    items: [
      { id: 'temples', label: 'Temples', title: 'Temples', body: 'From the great mandirs of Vrindavan and Mathura to small shrines at the edge of a village.', art: 'temple-shahji' },
      { id: 'kunds', label: 'Kunds and sarovars', title: 'Kunds and sarovars', body: 'Still water held sacred for a leela remembered beside it.', art: 'radhakund-2' },
      { id: 'ghats', label: 'Ghats', title: 'Ghats of the Yamuna', body: 'Steps down to the river, busiest at sunrise and at evening aarti.', art: 'vrindavan-keshi-wide' },
      { id: 'leela', label: 'Leela sthals', title: 'Leela sthals', body: 'The exact spots where Braj says Krishna and Radha played, sang and met.', art: 'govardhan-daan-ghati' },
      { id: 'vans', label: 'Sacred forests', title: 'Vans and upvans', body: 'The twelve vans and their groves, kept alive in name and in walking.', art: 'nidhivan' },
      { id: 'routes', label: 'Parikrama routes', title: 'Parikrama routes', body: 'Walks of devotion, taken barefoot, with friends, and sometimes in silence.', art: 'govardhan-parikrama', note: 'Govardhan Parikrama: about 21 km (route traced from OpenStreetMap).' },
    ],
  },
  seva: {
    eyebrow: 'My Seva',
    title: 'Find the people already doing the work.',
    lead: 'Across Braj, gaushalas feed cows, kitchens feed families and hospitals treat the unwell. My Seva is a directory that helps you find them, learn what they do and contact them yourself.',
    ways: [
      { name: 'Volunteer', line: 'Offer your time and skills.' },
      { name: 'Services', line: 'Share a professional skill.' },
      { name: 'Goods', line: 'Give things people need.' },
      { name: 'Donate', line: 'Give directly to the organisation.' },
    ],
    categories: ['Animal welfare', 'Food', 'Elderly care', 'Rural development', 'Healthcare', 'Education'],
    no: 'No payments. No bookings.',
    noBody: 'Mera Brij does not take donations or run payments. Each organisation lists how it accepts help, and you reach out to it directly.',
  },
  vision: {
    eyebrow: 'Our vision',
    quote: 'Braj has been sung, walked and remembered for centuries. Mera Brij exists so that remembering is never far away.',
    body: 'On a parikrama at dawn, or from a city far from the Yamuna, the app is a quiet companion: a way to record, to listen, to hold on to a sankalp and to serve. It is made for the people of Brij and for everyone who carries Brij in their heart.',
    principles: [
      { title: 'Preserve', body: 'Places and stories carry their sources, so what is shared can be checked and corrected.' },
      { title: 'Connect', body: 'Between a devotee and a sacred place, and between devotees and the people who serve.' },
      { title: 'Include', body: 'Hindi, English, Hinglish and Gujarati in the app, so no one is left outside the story.' },
      { title: 'Respect', body: 'Your journeys, sankalps and photos stay on your phone unless you choose otherwise.' },
    ],
    languages: 'In the app: हिन्दी · English · Hinglish · ગુજરાતી',
  },
  download: {
    eyebrow: 'Early access',
    title: 'Brij is never far from you.',
    lead: 'Mera Brij is being prepared for its first release. Store links will appear on this page the day it is published. You can already use the web app in your browser.',
    webLabel: 'Web App',
    webOpen: 'Open in your browser',
    webHref: 'https://maheshwariradhebraj.org/app/',
    playLabel: 'Google Play',
    storeLabel: 'App Store',
    soon: 'Not yet published',
    note: 'Early access: the mobile app is not on a store yet. The web app is open to use today.',
    photos: 'Screens shown are the app’s Home and recreations of its other screens.',
  },
  footer: {
    tagline: 'Radhe Radhe.',
    nav: 'Explore',
    privacyTitle: 'Your information',
    privacyBody: 'Private by default. Your journeys, sankalps and photos stay on your phone unless you choose otherwise.',
    copyright: '© 2026 Mera Brij. All rights reserved.',
    credits: 'Made for the people of Brij and everyone who carries Brij in their heart.',
  },
};

const hi: Content = {
  meta: {
    title: 'मेरा ब्रज: ब्रज से प्रेम करने वालों का साथी',
    description:
      'मेरा ब्रज उन सबके लिए मोबाइल ऐप है जो ब्रज से प्रेम करते हैं। अपनी यात्राएँ दर्ज करें, अपने संकल्प रखें, रास्ते के स्थानों की कथाएँ सुनें और सेवा करने वाली संस्थाओं को खोजें, अपनी भाषा में।',
  },
  nav: { home: 'मुखपृष्ठ', explore: 'ब्रज दर्शन', features: 'ऐप की विशेषताएँ', vision: 'हमारी दृष्टि', download: 'ऐप पाएँ', menu: 'मेनू', close: 'बंद करें', language: 'भाषा', other: 'English', otherHref: '/' },
  hero: {
    eyebrow: 'मेरा ब्रज · ऐप',
    lines: ['ब्रज को जिएँ।', 'उसे अपने', 'हृदय में रखें।'],
    native: 'Experience Braj. Carry it in your heart.',
    lead: 'ब्रज से प्रेम करने वाले हर व्यक्ति का साथी। अपनी यात्राएँ दर्ज करें, अपने संकल्प निभाएँ, रास्ते के स्थानों की कथाएँ सुनें और सेवा से जुड़ें, अपनी भाषा में।',
    primary: 'शुरुआती पहुँच पाएँ',
    secondary: 'ऐप देखें',
    scroll: 'नीचे जाएँ',
  },
  discover: {
    eyebrow: 'खोजें',
    title: 'ब्रज का संसार',
    lead: 'चौरासी कोस की भक्ति, एक-एक स्थान के स्मरण में। ये वे नाम हैं जो तीर्थयात्री अपने साथ लेकर चलते हैं।',
    hint: 'बगल में सरकाएँ',
    places: [
      { id: 'vrindavan', name: 'वृन्दावन', native: 'Vrindavan', line: 'जहाँ मंदिरों, कुंजों और गलियों में कृष्ण की किशोर लीलाएँ आज भी गूँजती हैं।', art: 'vrindavan-keshi', tint: '#5a2431' },
      { id: 'mathura', name: 'मथुरा', native: 'Mathura', line: 'यमुना के तट पर बसा श्रीकृष्ण का जन्मस्थान।', art: 'mathura-ghat-boats', tint: '#3c2a1f' },
      { id: 'govardhan', name: 'गोवर्धन', native: 'Govardhan', line: 'वह पावन पर्वत जिसे कृष्ण ने ग्रामवासियों के लिए उठाया, जिसकी परिक्रमा श्रद्धालु पैदल करते हैं।', art: 'govardhan-hill', tint: '#27402f' },
      { id: 'barsana', name: 'बरसाना', native: 'Barsana', line: 'राधा रानी का गाँव, मैदान के ऊपर पहाड़ियों पर बसा।', art: 'barsana-radharani', tint: '#6a2233' },
      { id: 'nandgaon', name: 'नंदगाँव', native: 'Nandgaon', line: 'नंद बाबा का गाँव, जहाँ कृष्ण का परिवार रहा।', art: 'nandgaon-view', tint: '#4a3320' },
      { id: 'gokul', name: 'गोकुल', native: 'Gokul', line: 'जहाँ बालकृष्ण ग्वालों के बीच पले-बढ़े।', art: 'gokul-ramanreti', tint: '#34462f' },
      { id: 'radhakund', name: 'राधा कुंड', native: 'Radha Kund', line: 'गोवर्धन के पास राधा जी का पावन कुंड, हर भक्त का प्रिय स्थान।', art: 'radhakund', tint: '#2d4a4a' },
    ],
  },
  features: {
    eyebrow: 'ऐप के भीतर',
    title: 'ब्रज के निकट रहने के आठ तरीके',
    lead: 'हर स्क्रीन भक्ति को पहले रखकर बनी है: शांत, निजी और आपकी अपनी भाषा में।',
    legendAvailable: 'उपलब्ध',
    legendRolling: 'धीरे-धीरे जुड़ रहा है',
    legend: 'धीरे-धीरे जुड़ रहा है का अर्थ है कि सुविधा ऐप में बन चुकी है और अभी परखी तथा पूरी की जा रही है।',
    items: [
      { id: 'yatra', name: 'मेरी ब्रज यात्रा', native: 'Meri Braj Yatra', line: 'हर परिक्रमा को याद रखें।', body: 'यात्रा शुरू करें और ऐप आपका चला हुआ मार्ग, दूरी और समय दर्ज करता है, स्क्रीन बंद होने पर भी। आपकी यात्राएँ आपके फ़ोन में ही रहती हैं।', points: ['रुकें और फिर चलें, मार्ग नहीं खोता', 'जो दर्ज नहीं हो सका उसे जोड़कर नहीं दिखाता', 'डिफ़ॉल्ट रूप से निजी'], status: 'available' },
      { id: 'parivar', name: 'मेरा ब्रज परिवार', native: 'Mera Braj Parivar', line: 'अपना ब्रज परिवार खोजें।', body: 'अपने शहर के भक्तों को खोजें, शहर के अनुसार समूह देखें और आने वाले कार्यक्रम जानें।', points: ['अपने पास के समूह और कार्यक्रम खोजें', 'जिन समूहों से जुड़े हैं उनकी सूची रखें'], status: 'rolling' },
      { id: 'seva', name: 'मेरी सेवा', native: 'My Seva', line: 'सेवा खोजें, फिर सीधे संपर्क करें।', body: 'ब्रज और उससे आगे सेवा करने वाली संस्थाओं की निर्देशिका। स्थान और श्रेणी से खोजें, उनका काम पढ़ें और स्वयं संपर्क करें।', points: ['स्वयंसेवा, सेवाएँ, सामग्री या सीधा दान: हर संस्था बताती है कि वह सहायता कैसे लेती है', 'ऐप के भीतर कोई भुगतान या बुकिंग नहीं'], status: 'available' },
      { id: 'shravan', name: 'ब्रज श्रवण', native: 'Brij Shravan', line: 'रास्ते के स्थानों को सुनें।', body: 'ब्रज के पावन स्थानों की कथाएँ, चलते समय पढ़कर सुनाई जाती हैं, ताकि कोई गली या कुंड केवल साइनबोर्ड का नाम न रहे।', points: ['स्थान के अनुसार कथाएँ', 'स्क्रीन बंद होने पर भी चलती रहती हैं'], status: 'rolling' },
      { id: 'passport', name: 'यात्रा पासपोर्ट', native: 'Yatra Passport', line: 'हर गए हुए स्थान की स्मृति।', body: 'जिन पावन स्थानों पर आप जाएँ उन्हें चिह्नित करें और हर एक के लिए चित्रित मुहर पाएँ। यह निजी स्मृति है, दर्शन का प्रमाण नहीं।', points: ['आपके चुने स्थानों की मुहरें', 'केवल आपको दिखता है'], status: 'rolling' },
      { id: 'sankalp', name: 'मेरा संकल्प', native: 'Mera Sankalp', line: 'संकल्प, निजी रूप से।', body: 'अपने आध्यात्मिक लक्ष्य स्वयं तय करें। माला के मनकों के घेरे पर 108 नाम जप गिनें, और बिना रैंक या स्ट्रीक के अपनी मालाएँ तथा कैलेंडर देखें।', points: ['टैप से गिनने वाला नाम जप', 'लक्ष्य केवल आपको दिखते हैं'], status: 'available' },
      { id: 'bhakti', name: 'भक्ति संग्रह', native: 'Bhakti Sangrah', line: 'मंत्र, आरती, चालीसा और प्रार्थनाएँ।', body: 'प्रार्थनाओं का संग्रह जिसे देवता या श्रेणी से खोजा जा सकता है, शब्दों के साथ लिप्यंतरण और अर्थ भी।', points: ['देवता या श्रेणी से खोजें', 'हिंदी, अंग्रेज़ी और गुजराती अर्थ'], status: 'rolling' },
      { id: 'bhajan', name: 'मेरा भजन', native: 'Mera Bhajan', line: 'आपकी आवाज़, आपकी भक्ति।', body: 'अपना गायन रिकॉर्ड करें, शैली चुनें और अपना भजन सुनें। किसी वाद्य की आवश्यकता नहीं।', points: ['रिकॉर्ड करें या रिकॉर्डिंग जोड़ें', 'अपने भजन की शैली चुनें'], status: 'rolling' },
    ],
  },
  shravan: {
    eyebrow: 'ब्रज श्रवण',
    title: 'स्थान को अपनी कथा स्वयं सुनाने दें।',
    lead: 'मानसी गंगा से राधा कुंड की ओर चल रहे हैं? कथा खोलें और आपका फ़ोन आपकी भाषा में उसे पढ़कर सुनाएगा, और आपकी दृष्टि रास्ते पर बनी रहेगी।',
    stories: [
      { name: 'गिरिराज', where: 'गोवर्धन', art: 'art-govardhan' },
      { name: 'मानसी गंगा', where: 'गोवर्धन', art: 'art-night-walk' },
      { name: 'राधा कुंड', where: 'राधा कुंड', art: 'art-radha-enters' },
    ],
    nowPlaying: 'अभी पढ़कर सुनाया जा रहा है',
    readAloud: 'आपके फ़ोन द्वारा पढ़कर सुनाया जाता है',
    truth: 'कथाएँ आपके फ़ोन की अपनी आवाज़ में पढ़कर सुनाई जाती हैं। रिकॉर्ड की हुई आवाज़ तभी जोड़ी जाती है जब उसके अधिकार हमारे पास हों।',
    artNote: 'चित्र ऐतिहासिक मुग़ल और पहाड़ी कृतियाँ हैं, जो उदाहरण के रूप में दिखाई गई हैं। केवल गिरिराज का चित्र अपनी कथा को दर्शाता है।',
    chips: ['कथाएँ', 'स्थान के अनुसार', 'आपके आसपास'],
  },
  heritage: {
    eyebrow: 'पावन धरोहर',
    title: 'एक भूमि, पवित्रता के अनेक रूप।',
    lead: 'ब्रज केवल एक मंदिर नहीं, पूरा भूदृश्य है: मंदिर, कुंड, घाट, वन और उन्हें जोड़ने वाली लंबी पदयात्राएँ। ऐप का एटलस इन्हें सार्वजनिक स्रोतों से जुटाता है।',
    source: 'एटलस सार्वजनिक स्रोतों से बना है और उसकी समीक्षा अभी जारी है। फ़ोटो असली स्थानों की हैं और श्रेय-पृष्ठ पर उनका श्रेय दिया गया है।',
    items: [
      { id: 'temples', label: 'मंदिर', title: 'मंदिर', body: 'वृन्दावन और मथुरा के भव्य मंदिरों से लेकर गाँव के किनारे के छोटे देवालयों तक।', art: 'temple-shahji' },
      { id: 'kunds', label: 'कुंड और सरोवर', title: 'कुंड और सरोवर', body: 'ठहरा हुआ जल, जो पास में हुई किसी लीला की स्मृति से पावन माना जाता है।', art: 'radhakund-2' },
      { id: 'ghats', label: 'घाट', title: 'यमुना के घाट', body: 'नदी तक उतरती सीढ़ियाँ, जो सूर्योदय और संध्या आरती के समय सबसे जीवंत होती हैं।', art: 'vrindavan-keshi-wide' },
      { id: 'leela', label: 'लीला स्थल', title: 'लीला स्थल', body: 'वे स्थान जहाँ ब्रज के अनुसार कृष्ण और राधा ने खेला, गाया और मिले।', art: 'govardhan-daan-ghati' },
      { id: 'vans', label: 'पावन वन', title: 'वन और उपवन', body: 'बारह वन और उनके कुंज, नाम में भी और पदयात्रा में भी जीवित।', art: 'nidhivan' },
      { id: 'routes', label: 'परिक्रमा मार्ग', title: 'परिक्रमा मार्ग', body: 'भक्ति की पदयात्राएँ, नंगे पाँव, मित्रों के साथ और कभी मौन में।', art: 'govardhan-parikrama', note: 'गोवर्धन परिक्रमा: लगभग 21 किमी (मार्ग OpenStreetMap से लिया गया)।' },
    ],
  },
  seva: {
    eyebrow: 'मेरी सेवा',
    title: 'जो लोग काम कर रहे हैं, उन्हें खोजें।',
    lead: 'ब्रज भर में गौशालाएँ गायों को खिलाती हैं, रसोइयाँ परिवारों को भोजन देती हैं और अस्पताल रोगियों का उपचार करते हैं। मेरी सेवा एक निर्देशिका है जो आपको उन्हें खोजने, उनका काम जानने और स्वयं संपर्क करने में मदद करती है।',
    ways: [
      { name: 'स्वयंसेवा', line: 'अपना समय और कौशल दें।' },
      { name: 'सेवाएँ', line: 'अपना पेशेवर कौशल साझा करें।' },
      { name: 'सामग्री', line: 'लोगों की ज़रूरत की वस्तुएँ दें।' },
      { name: 'दान', line: 'संस्था को सीधे दें।' },
    ],
    categories: ['पशु कल्याण', 'भोजन', 'वृद्ध सेवा', 'ग्रामीण विकास', 'स्वास्थ्य', 'शिक्षा'],
    no: 'कोई भुगतान नहीं। कोई बुकिंग नहीं।',
    noBody: 'मेरा ब्रज दान नहीं लेता और भुगतान नहीं चलाता। हर संस्था स्वयं बताती है कि वह सहायता कैसे लेती है, और आप उससे सीधे संपर्क करते हैं।',
  },
  vision: {
    eyebrow: 'हमारी दृष्टि',
    quote: 'ब्रज को सदियों से गाया, चला और याद किया गया है। मेरा ब्रज इसलिए है कि स्मरण कभी दूर न हो।',
    body: 'भोर की परिक्रमा में, या यमुना से दूर किसी शहर में, यह ऐप एक शांत साथी है: दर्ज करने, सुनने, संकल्प निभाने और सेवा करने का एक माध्यम। यह ब्रज के लोगों के लिए और हर उस व्यक्ति के लिए बना है जो ब्रज को अपने हृदय में रखता है।',
    principles: [
      { title: 'संरक्षण', body: 'स्थान और कथाएँ अपने स्रोत साथ रखते हैं, ताकि जो साझा हो उसे जाँचा और सुधारा जा सके।' },
      { title: 'जुड़ाव', body: 'भक्त और पावन स्थान के बीच, और भक्तों तथा सेवा करने वालों के बीच।' },
      { title: 'समावेश', body: 'ऐप में हिंदी, अंग्रेज़ी, हिंग्लिश और गुजराती, ताकि कोई कथा से बाहर न रहे।' },
      { title: 'सम्मान', body: 'आपकी यात्राएँ, संकल्प और फ़ोटो आपके फ़ोन में रहते हैं, जब तक आप कुछ और न चुनें।' },
    ],
    languages: 'ऐप में: हिन्दी · English · Hinglish · ગુજરાતી',
  },
  download: {
    eyebrow: 'शुरुआती पहुँच',
    title: 'ब्रज कभी आपसे दूर नहीं।',
    lead: 'मेरा ब्रज अपने पहले संस्करण की तैयारी में है। प्रकाशित होने के दिन स्टोर के लिंक इसी पृष्ठ पर दिखेंगे। वेब ऐप आप अभी अपने ब्राउज़र में उपयोग कर सकते हैं।',
    webLabel: 'वेब ऐप',
    webOpen: 'ब्राउज़र में खोलें',
    webHref: 'https://maheshwariradhebraj.org/app/',
    playLabel: 'Google Play',
    storeLabel: 'App Store',
    soon: 'अभी प्रकाशित नहीं',
    note: 'शुरुआती पहुँच: मोबाइल ऐप अभी किसी स्टोर पर नहीं है। वेब ऐप आज से उपयोग के लिए खुला है।',
    photos: 'दिखाई गई स्क्रीन ऐप का होम और उसकी अन्य स्क्रीन के पुनर्निर्माण हैं।',
  },
  footer: {
    tagline: 'राधे राधे।',
    nav: 'देखें',
    privacyTitle: 'आपकी जानकारी',
    privacyBody: 'डिफ़ॉल्ट रूप से निजी। आपकी यात्राएँ, संकल्प और फ़ोटो आपके फ़ोन में रहते हैं, जब तक आप कुछ और न चुनें।',
    copyright: '© 2026 मेरा ब्रज। सर्वाधिकार सुरक्षित।',
    credits: 'ब्रज के लोगों के लिए, और उन सबके लिए जो ब्रज को अपने हृदय में रखते हैं।',
  },
};

export const content: Record<Locale, Content> = { en, hi };
