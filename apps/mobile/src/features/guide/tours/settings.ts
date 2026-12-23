import type { GuideTour } from '../guide-types';

/**
 * Settings: language, theme, audio language, notifications and text size. Information only: nothing is ever changed by the guide.
 * Targets: `settings.appearance`, `settings.notifications`, `settings.accessibility` (all on /settings).
 */
export const settingsTour: GuideTour = {
  id: 'settings',
  version: 1,
  since: '1.1.0',
  route: '/settings',
  art: 'homeHero',
  order: 90,
  offerOnVisit: true,
  steps: [
    { id: 'look', target: 'settings.appearance', route: '/settings', kind: 'info' },
    { id: 'alerts', target: 'settings.notifications', route: '/settings', kind: 'info' },
    { id: 'size', target: 'settings.accessibility', route: '/settings', kind: 'info' },
  ],
  copy: {
    en: {
      title: 'Making the app yours',
      summary: 'Language, theme, text size and notifications',
      what: 'Settings is where you choose how Mera Brij looks, sounds and speaks to you.',
      why: 'Bigger letters, your own language and fewer messages make the app comfortable to use every day.',
      steps: {
        look: { title: 'Theme, language and audio', body: 'Choose the colours of the app, the language of the screens, and the language of spoken stories. Tap a row to change it.' },
        alerts: { title: 'Notifications', body: 'Decide which messages you want from Mera Brij. You can switch them off any time.' },
        size: { title: 'Text size', body: 'Pick Standard, Large or Extra large to make all the letters easier to read. The change is immediate.' },
      },
    },
    hi: {
      title: 'ऐप को अपने अनुसार बनाइए',
      summary: 'भाषा, थीम, अक्षरों का आकार और सूचनाएँ',
      what: 'सेटिंग्स में आप चुनते हैं कि मेरा ब्रज कैसा दिखे, कैसा सुनाई दे और किस भाषा में बात करे।',
      why: 'बड़े अक्षर, अपनी भाषा और कम संदेश, ऐप को रोज़ इस्तेमाल करना आरामदायक बना देते हैं।',
      steps: {
        look: { title: 'थीम, भाषा और ऑडियो', body: 'ऐप के रंग, स्क्रीन की भाषा और सुनाई जाने वाली कथाओं की भाषा चुनिए। बदलने के लिए किसी पंक्ति को दबाइए।' },
        alerts: { title: 'सूचनाएँ', body: 'तय कीजिए कि मेरा ब्रज से आपको कौन-से संदेश चाहिए। इन्हें कभी भी बंद कर सकते हैं।' },
        size: { title: 'अक्षरों का आकार', body: 'सामान्य, बड़ा या बहुत बड़ा चुनिए, ताकि सारे अक्षर पढ़ने में आसान हों। बदलाव तुरंत दिखता है।' },
      },
    },
    hinglish: {
      title: 'App ko apne anusaar banaiye',
      summary: 'Bhasha, theme, akshar ka size aur notifications',
      what: 'Settings mein aap chunte hain ki Mera Brij kaisa dikhe, kaisa sunai de aur kis bhasha mein baat kare.',
      why: 'Bade akshar, apni bhasha aur kam messages, app ko roz istemal karna aaramdayak bana dete hain.',
      steps: {
        look: { title: 'Theme, bhasha aur audio', body: 'App ke rang, screen ki bhasha aur sunayi jaane wali kathaon ki bhasha chuniye. Badalne ke liye kisi row ko dabaiye.' },
        alerts: { title: 'Notifications', body: 'Tay kijiye ki Mera Brij se aapko kaun se messages chahiye. Inhe kabhi bhi band kar sakte hain.' },
        size: { title: 'Akshar ka size', body: 'Saamaanya, Bada ya Bahut bada chuniye, taaki saare akshar padhne mein aasan hon. Badlav turant dikhta hai.' },
      },
    },
    gu: {
      title: 'એપને તમારા મુજબ બનાવો',
      summary: 'ભાષા, થીમ, અક્ષરોનું કદ અને સૂચનાઓ',
      what: 'સેટિંગ્સમાં તમે નક્કી કરો છો કે મેરા વ્રજ કેવું દેખાય, કેવું સંભળાય અને કઈ ભાષામાં વાત કરે.',
      why: 'મોટા અક્ષરો, પોતાની ભાષા અને ઓછા સંદેશા એપને રોજ વાપરવામાં આરામદાયક બનાવે છે.',
      steps: {
        look: { title: 'થીમ, ભાષા અને ઑડિયો', body: 'એપના રંગો, સ્ક્રીનની ભાષા અને સંભળાવાતી કથાઓની ભાષા પસંદ કરો. બદલવા માટે કોઈ પંક્તિ દબાવો.' },
        alerts: { title: 'સૂચનાઓ', body: 'નક્કી કરો કે મેરા વ્રજ તરફથી તમને કયા સંદેશા જોઈએ છે. તેને ગમે ત્યારે બંધ કરી શકો છો.' },
        size: { title: 'અક્ષરોનું કદ', body: 'સામાન્ય, મોટું કે ખૂબ મોટું પસંદ કરો, જેથી બધા અક્ષરો વાંચવામાં સરળ બને. ફેરફાર તરત દેખાય છે.' },
      },
    },
  },
};
