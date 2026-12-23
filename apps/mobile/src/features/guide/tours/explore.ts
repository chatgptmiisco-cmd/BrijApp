import type { GuideTour } from '../guide-types';

/**
 * The Explore tab: search, the six quick doors (places, stories, routes, groups, events, seva), the Brij towns row, and the
 * "near you" sections below it (town banner, places in your town, sacred places near you).
 * Targets: `explore.search`, `explore.categories`, `explore.towns` (all on /explore).
 */
export const exploreTour: GuideTour = {
  id: 'explore',
  version: 1,
  since: '1.1.0',
  route: '/explore',
  art: 'exploreHero',
  order: 15,
  offerOnVisit: true,
  steps: [
    { id: 'search', target: 'explore.search', route: '/explore', kind: 'info' },
    { id: 'doors', target: 'explore.categories', route: '/explore', kind: 'info' },
    { id: 'towns', target: 'explore.towns', route: '/explore', kind: 'info' },
    { id: 'near', route: '/explore', kind: 'info' },
  ],
  copy: {
    en: {
      title: 'Exploring Brij',
      summary: 'Find places, stories and towns of Brij',
      what: 'Explore is the place to look around Brij. It shows the towns of Brij and the sacred places near you.',
      why: 'Whether you are planning a visit or standing in a temple town, you can quickly find where to go next.',
      steps: {
        search: { title: 'Search and filter', body: 'Type a name to find a town. The small button beside the search box lets you show only the towns of one state.' },
        doors: { title: 'Quick doors', body: 'These six buttons open Places, Stories, Routes, Groups, Events and Seva. Tap any one to go straight there.' },
        towns: { title: 'The towns of Brij', body: 'Swipe this row sideways to see the towns. Tap a town to read about it and see its temples.' },
        near: { title: 'Near you', body: 'Scroll down to see the town you are in, its places, and sacred places close by. Turn on location in Profile to see them.' },
      },
    },
    hi: {
      title: 'ब्रज दर्शन की सैर',
      summary: 'ब्रज के स्थान, कथाएँ और नगर खोजिए',
      what: 'ब्रज दर्शन में आप पूरे ब्रज को देख सकते हैं। यहाँ ब्रज के नगर और आपके पास के पवित्र स्थान दिखते हैं।',
      why: 'चाहे यात्रा की तैयारी हो या आप किसी तीर्थ-नगर में हों, आगे कहाँ जाना है, यह आसानी से मिल जाता है।',
      steps: {
        search: { title: 'खोजिए और छाँटिए', body: 'नगर का नाम लिखकर खोजिए। खोज के बगल का छोटा बटन दबाकर किसी एक राज्य के नगर ही देख सकते हैं।' },
        doors: { title: 'सीधे रास्ते', body: 'ये छह बटन स्थान, कथाएँ, मार्ग, समूह, कार्यक्रम और सेवा खोलते हैं। कोई भी दबाइए, सीधे वहीं पहुँचेंगे।' },
        towns: { title: 'ब्रज के नगर', body: 'नगरों को देखने के लिए इस पट्टी को दाएँ-बाएँ सरकाइए। किसी नगर को दबाकर उसके बारे में पढ़िए और मंदिर देखिए।' },
        near: { title: 'आपके पास', body: 'नीचे जाइए: आप जिस नगर में हैं, उसके स्थान और पास के पवित्र स्थान दिखेंगे। इसके लिए प्रोफ़ाइल में लोकेशन चालू कीजिए।' },
      },
    },
    hinglish: {
      title: 'Brij Darshan ki sair',
      summary: 'Brij ke sthaan, kathayein aur shehar khojiye',
      what: 'Brij Darshan mein aap poora Brij dekh sakte hain. Yahan Brij ke shehar aur aapke paas ke pavitra sthaan dikhte hain.',
      why: 'Chahe yatra ki taiyari ho ya aap kisi tirth-shehar mein hon, aage kahan jaana hai, yeh aasani se mil jata hai.',
      steps: {
        search: { title: 'Khojiye aur chhantiye', body: 'Shehar ka naam likhkar khojiye. Search ke bagal ka chhota button dabakar kisi ek rajya ke shehar hi dekh sakte hain.' },
        doors: { title: 'Seedhe raaste', body: 'Yeh chhah button Sthaan, Kathayein, Marg, Samooh, Karyakram aur Seva kholte hain. Koi bhi dabaiye, seedhe wahin pahunchenge.' },
        towns: { title: 'Brij ke shehar', body: 'Shehar dekhne ke liye is patti ko daayein-baayein sarkaiye. Kisi shehar ko dabakar uske baare mein padhiye aur mandir dekhiye.' },
        near: { title: 'Aapke paas', body: 'Neeche jaaiye: aap jis shehar mein hain, uski jagah aur paas ke pavitra sthaan dikhenge. Iske liye Profile mein location chalu kijiye.' },
      },
    },
    gu: {
      title: 'વ્રજ દર્શનની સહેલ',
      summary: 'વ્રજના સ્થળો, કથાઓ અને નગરો શોધો',
      what: 'વ્રજ દર્શનમાં તમે આખું વ્રજ જોઈ શકો છો. અહીં વ્રજના નગરો અને તમારી નજીકના પવિત્ર સ્થળો દેખાય છે.',
      why: 'યાત્રાની તૈયારી હોય કે તમે કોઈ તીર્થ-નગરમાં હો, આગળ ક્યાં જવું તે સહેલાઈથી મળી જાય છે.',
      steps: {
        search: { title: 'શોધો અને ગાળો', body: 'નગરનું નામ લખીને શોધો. શોધની બાજુનું નાનું બટન દબાવીને કોઈ એક રાજ્યના નગરો જ જોઈ શકો છો.' },
        doors: { title: 'સીધા રસ્તા', body: 'આ છ બટન સ્થળો, કથાઓ, માર્ગ, જૂથો, કાર્યક્રમો અને સેવા ખોલે છે. કોઈપણ દબાવો, સીધા ત્યાં પહોંચશો.' },
        towns: { title: 'વ્રજના નગરો', body: 'નગરો જોવા માટે આ પટ્ટીને જમણે-ડાબે સરકાવો. કોઈ નગર દબાવીને તેના વિશે વાંચો અને મંદિરો જુઓ.' },
        near: { title: 'તમારી નજીક', body: 'નીચે જાઓ: તમે જે નગરમાં છો તેના સ્થળો અને નજીકના પવિત્ર સ્થળો દેખાશે. આ માટે પ્રોફાઇલમાં લોકેશન ચાલુ કરો.' },
      },
    },
  },
};
