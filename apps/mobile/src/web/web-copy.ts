import { previewFeaturesEnabled } from '@/core/config/feature-flags';
import { i18n } from '@/i18n';
import { applyModuleCopy } from './copy';
import { applyDeviceWording } from './copy/device-wording';

/**
 * Browser wording. The app's shared strings talk about "this phone"; in a browser that is inaccurate (data lives in the browser,
 * the voice is the browser's, recording needs the tab open). These overrides are applied only by the web build (see init.web.ts),
 * only for the strings the web screens show, and never touch the native resources.
 */
type Copy = { yatra: Record<string, string>; ui: Record<string, string>; web: Record<string, string> };

const en: Copy = {
  web: { upNext: 'Up next', mapLoading: 'Loading map…', mapSlow: 'This is taking longer than usual. Check your connection. Recording a journey does not depend on the map.' },
  yatra: {
    startIntro: 'Record your own journey. It stays in this browser unless you choose to back it up later.',
    permEnableBody: 'Location is switched off for this browser. Turn it on in your browser or device settings, then try again.',
    permApproxBody: 'Distances will be unreliable. For a good record, allow precise location in your browser or device settings.',
    discardBody: 'Everything recorded so far will be deleted from this browser. This cannot be undone.',
    recoveredBody: 'Recording stopped when the page was closed or reloaded. What was saved is kept. You can continue, finish or discard.',
    deleteBody: 'It will be removed from this browser. This cannot be undone.',
    foregroundOnlyNote: 'Keep this tab open while you record. Recording can pause if the tab goes to sleep or the device sleeps.',
  },
  ui: {
    yatraIntroBody: 'Walk at your own pace. Your path stays in this browser.',
    historyEmptyBody: 'Record a parikrama and it is saved privately in this browser.',
    mapLocationOff: 'Location is switched off for this browser.',
    shrVoiceNote: "Read aloud by your browser's voice. Narration recordings are not available yet.",
    shrVoiceShort: 'Read aloud by your browser',
    shrDownloadsEmpty: 'Narration downloads are not available yet. Stories are read aloud by your browser, so there is nothing to download.',
    storiesNoVoice:
      "Your browser has no voice installed for this language, so it cannot read aloud. You can still read the text. Add the voice in your device's text-to-speech settings.",
    historyLocalOnly: 'Your journeys are stored in this browser only. They are not backed up yet.',
    photosEmpty: 'Add photos to remember this journey. They stay in this browser.',
  },
};

const hi: Copy = {
  web: { upNext: 'आगे की कथाएँ', mapLoading: 'नक्शा लोड हो रहा है…', mapSlow: 'इसमें सामान्य से ज़्यादा समय लग रहा है। अपना कनेक्शन जाँचें। यात्रा की रिकॉर्डिंग नक्शे पर निर्भर नहीं है।' },
  yatra: {
    startIntro: 'अपनी यात्रा रिकॉर्ड करें। यह इस ब्राउज़र में ही रहती है, जब तक आप बाद में उसका बैकअप न लें।',
    permEnableBody: 'इस ब्राउज़र के लिए लोकेशन बंद है। अपने ब्राउज़र या डिवाइस की सेटिंग में इसे चालू करें, फिर दोबारा कोशिश करें।',
    permApproxBody: 'दूरी भरोसेमंद नहीं होगी। अच्छे रिकॉर्ड के लिए ब्राउज़र या डिवाइस की सेटिंग में सटीक लोकेशन की अनुमति दें।',
    discardBody: 'अब तक जो रिकॉर्ड हुआ है, वह सब इस ब्राउज़र से मिट जाएगा। इसे वापस नहीं लाया जा सकता।',
    recoveredBody: 'पेज बंद या रीलोड होने पर रिकॉर्डिंग रुक गई। जो सहेजा गया था, वह रखा गया है। आप जारी रख सकते हैं, पूरा कर सकते हैं या हटा सकते हैं।',
    deleteBody: 'यह इस ब्राउज़र से हटा दी जाएगी। इसे वापस नहीं लाया जा सकता।',
    foregroundOnlyNote: 'रिकॉर्डिंग के दौरान यह टैब खुला रखें। टैब सो जाए या डिवाइस स्लीप में जाए तो रिकॉर्डिंग रुक सकती है।',
  },
  ui: {
    yatraIntroBody: 'अपनी गति से चलें। आपका रास्ता इस ब्राउज़र में ही रहता है।',
    historyEmptyBody: 'एक परिक्रमा रिकॉर्ड करें, वह इस ब्राउज़र में निजी रूप से सहेजी जाएगी।',
    mapLocationOff: 'इस ब्राउज़र के लिए लोकेशन बंद है।',
    shrVoiceNote: 'आपके ब्राउज़र की आवाज़ में पढ़कर सुनाई जाती है। रिकॉर्ड की हुई कथाएँ अभी उपलब्ध नहीं हैं।',
    shrVoiceShort: 'आपके ब्राउज़र द्वारा पढ़कर सुनाई जाती है',
    shrDownloadsEmpty: 'कथा के डाउनलोड अभी उपलब्ध नहीं हैं। कथाएँ आपका ब्राउज़र पढ़कर सुनाता है, इसलिए डाउनलोड करने को कुछ नहीं है।',
    storiesNoVoice: 'आपके ब्राउज़र में इस भाषा की आवाज़ इंस्टॉल नहीं है, इसलिए वह पढ़कर नहीं सुना सकता। आप फिर भी पाठ पढ़ सकते हैं। डिवाइस की टेक्स्ट-टू-स्पीच सेटिंग में आवाज़ जोड़ें।',
    historyLocalOnly: 'आपकी यात्राएँ केवल इस ब्राउज़र में रखी हैं। अभी उनका बैकअप नहीं है।',
    photosEmpty: 'इस यात्रा की याद के लिए फ़ोटो जोड़ें। वे इस ब्राउज़र में ही रहती हैं।',
  },
};

const gu: Copy = {
  web: { upNext: 'હવે પછી', mapLoading: 'નકશો લોડ થઈ રહ્યો છે…', mapSlow: 'આમાં સામાન્ય કરતાં વધુ સમય લાગે છે. તમારું કનેક્શન તપાસો. યાત્રાનું રેકોર્ડિંગ નકશા પર આધાર રાખતું નથી.' },
  yatra: {
    startIntro: 'તમારી પોતાની યાત્રા રેકોર્ડ કરો. તમે પછી બેકઅપ ન લો ત્યાં સુધી તે આ બ્રાઉઝરમાં જ રહે છે.',
    permEnableBody: 'આ બ્રાઉઝર માટે લોકેશન બંધ છે. તમારા બ્રાઉઝર અથવા ડિવાઇસના સેટિંગમાં તેને ચાલુ કરો, પછી ફરી પ્રયાસ કરો.',
    permApproxBody: 'અંતર વિશ્વસનીય નહીં હોય. સારા રેકોર્ડ માટે બ્રાઉઝર અથવા ડિવાઇસના સેટિંગમાં ચોક્કસ લોકેશનની મંજૂરી આપો.',
    discardBody: 'અત્યાર સુધી રેકોર્ડ થયેલું બધું આ બ્રાઉઝરમાંથી કાઢી નખાશે. આ પાછું લાવી શકાતું નથી.',
    recoveredBody: 'પેજ બંધ અથવા રીલોડ થતાં રેકોર્ડિંગ અટકી ગયું. જે સાચવાયું હતું તે રાખ્યું છે. તમે ચાલુ રાખી શકો, પૂરું કરી શકો અથવા કાઢી શકો.',
    deleteBody: 'આ બ્રાઉઝરમાંથી તેને કાઢી નાખવામાં આવશે. આ પાછું લાવી શકાતું નથી.',
    foregroundOnlyNote: 'રેકોર્ડિંગ દરમિયાન આ ટેબ ખુલ્લું રાખો. ટેબ સૂઈ જાય અથવા ડિવાઇસ સ્લીપમાં જાય તો રેકોર્ડિંગ અટકી શકે છે.',
  },
  ui: {
    yatraIntroBody: 'તમારી ગતિએ ચાલો. તમારો માર્ગ આ બ્રાઉઝરમાં જ રહે છે.',
    historyEmptyBody: 'એક પરિક્રમા રેકોર્ડ કરો, તે આ બ્રાઉઝરમાં ખાનગી રીતે સચવાશે.',
    mapLocationOff: 'આ બ્રાઉઝર માટે લોકેશન બંધ છે.',
    shrVoiceNote: 'તમારા બ્રાઉઝરના અવાજમાં વાંચીને સંભળાવાય છે. રેકોર્ડ કરેલી કથાઓ હજુ ઉપલબ્ધ નથી.',
    shrVoiceShort: 'તમારા બ્રાઉઝર દ્વારા વાંચીને સંભળાવાય છે',
    shrDownloadsEmpty: 'કથાના ડાઉનલોડ હજુ ઉપલબ્ધ નથી. કથાઓ તમારું બ્રાઉઝર વાંચી સંભળાવે છે, એટલે ડાઉનલોડ કરવા જેવું કંઈ નથી.',
    storiesNoVoice: 'તમારા બ્રાઉઝરમાં આ ભાષાનો અવાજ ઇન્સ્ટૉલ નથી, તેથી તે વાંચી શકતું નથી. તમે લખાણ તો વાંચી શકો છો. ડિવાઇસના ટેક્સ્ટ-ટુ-સ્પીચ સેટિંગમાં અવાજ ઉમેરો.',
    historyLocalOnly: 'તમારી યાત્રાઓ ફક્ત આ બ્રાઉઝરમાં રાખેલી છે. હજુ તેનો બેકઅપ નથી.',
    photosEmpty: 'આ યાત્રાની યાદ માટે ફોટા ઉમેરો. તે આ બ્રાઉઝરમાં જ રહે છે.',
  },
};

const hinglish: Copy = {
  web: { upNext: 'Aage ki kathayein', mapLoading: 'Map load ho raha hai…', mapSlow: 'Isme normal se zyada time lag raha hai. Apna connection check karein. Yatra ki recording map par nirbhar nahin hai.' },
  yatra: {
    startIntro: 'Apni yatra record karein. Jab tak aap baad mein backup na lein, yeh is browser mein hi rehti hai.',
    permEnableBody: 'Is browser ke liye location band hai. Browser ya device ki settings mein ise chalu karein, phir dobara koshish karein.',
    permApproxBody: 'Doori bharosemand nahin hogi. Achhe record ke liye browser ya device ki settings mein precise location allow karein.',
    discardBody: 'Ab tak jo record hua hai woh sab is browser se mita diya jayega. Ise wapas nahin laya ja sakta.',
    recoveredBody: 'Page band ya reload hone par recording ruk gayi. Jo save hua tha woh rakha gaya hai. Aap jaari rakh sakte hain, finish kar sakte hain ya hata sakte hain.',
    deleteBody: 'Yeh is browser se hata diya jayega. Ise wapas nahin laya ja sakta.',
    foregroundOnlyNote: 'Recording ke dauran yeh tab khula rakhein. Tab so jaye ya device sleep mein jaye to recording ruk sakti hai.',
  },
  ui: {
    yatraIntroBody: 'Apni raftaar se chalein. Aapka raasta is browser mein hi rehta hai.',
    historyEmptyBody: 'Ek parikrama record karein, woh is browser mein nijee roop se save hogi.',
    mapLocationOff: 'Is browser ke liye location band hai.',
    shrVoiceNote: 'Aapke browser ki awaaz mein padhkar sunayi jaati hai. Recorded kathayein abhi uplabdh nahin hain.',
    shrVoiceShort: 'Aapke browser dwara padhkar sunayi jaati hai',
    shrDownloadsEmpty: 'Katha ke downloads abhi uplabdh nahin hain. Kathayein aapka browser padhkar sunata hai, isliye download karne ko kuch nahin hai.',
    storiesNoVoice: 'Aapke browser mein is bhasha ki awaaz install nahin hai, isliye woh padh nahin sakta. Aap text phir bhi padh sakte hain. Device ki text-to-speech settings mein awaaz jodein.',
    historyLocalOnly: 'Aapki yatrayein sirf is browser mein rakhi hain. Abhi unka backup nahin hai.',
    photosEmpty: 'Is yatra ki yaad ke liye photos jodein. Woh is browser mein hi rehti hain.',
  },
};

const BUNDLES = { en, hi, gu, hinglish } as const;

/** Without Mera Bhajan (production web) Home offers five modules, so the line that counts them says five. */
const FIVE_MODULES: Record<string, string> = {
  en: 'Five ways to stay connected with Brij.',
  hi: 'ब्रज से जुड़े रहने के पाँच तरीके।',
  gu: 'વ્રજ સાથે જોડાયેલા રહેવાની પાંચ રીતો.',
  hinglish: 'Brij se jude rehne ke paanch tareeke.',
};

export function applyWebCopy(): void {
  applyDeviceWording();
  applyModuleCopy();
  for (const [lng, copy] of Object.entries(BUNDLES)) i18n.addResourceBundle(lng, 'translation', copy, true, true);
  if (!previewFeaturesEnabled()) {
    for (const [lng, text] of Object.entries(FIVE_MODULES)) i18n.addResourceBundle(lng, 'translation', { home: { modulesSubtitle: text } }, true, true);
  }
}
