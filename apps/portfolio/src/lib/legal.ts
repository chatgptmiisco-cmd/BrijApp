import type { Locale } from './content';

/**
 * Legal pages: privacy policy, terms, child safety standards, how to delete an account.
 * Written from what the app does today (see docs/LEGAL_REVIEW.md for the source of every
 * statement and the items the owner must confirm). NOT legal advice and NOT yet reviewed by a lawyer.
 */

export type Slug = 'privacy' | 'terms' | 'child-safety' | 'delete-account';
export const SLUGS: Slug[] = ['privacy', 'terms', 'child-safety', 'delete-account'];

export const UPDATED = { en: '30 December 2026', hi: '30 दिसंबर 2026' } as const;
/** Owner-supplied; when empty the pages say the address will be published, instead of inventing one. */
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? '';

export interface Section { h: string; p?: string[]; ul?: string[] }
export interface Doc { nav: string; title: string; lead: string; sections: Section[] }

const en: Record<Slug, Doc> = {
  privacy: {
    nav: 'Privacy Policy',
    title: 'Privacy Policy',
    lead: 'Mera Brij is built to keep your devotion private. This page explains what the app keeps on your phone, what it sends to our servers, and the choices you have.',
    sections: [
      { h: 'Who this applies to', p: ['This policy covers the Mera Brij mobile app and this website. The app is for adults aged 18 and over.'] },
      { h: 'What you give us', ul: [
        'Your mobile number, to create your account and log in. A one-time code is sent only on WhatsApp, to that number.',
        'Your name, if you enter it. It is kept only on your phone.',
        'Anything you create in the app: journeys (Yatra), sankalps, Naam Jap goals, Passport visits, photos, a profile picture and your bhajan recordings.',
      ] },
      { h: 'What stays on your phone', p: ['Your journeys, sankalps, photos, profile picture, listening history, Passport visits and preferences are stored on your phone. Your name and the photos you add to your journeys are not uploaded. Your profile picture is the one exception: when you are signed in, it is also saved to your account (see below).'] },
      { h: 'What is saved to your account', ul: [
        'When you are signed in, the app saves your journeys (including the route points recorded during a journey) and your sankalps to your own account on our servers, so they can be kept safe. There is no separate switch for this.',
        'When you are signed in, your profile picture is saved to your account, so it can be restored on a new phone. Choosing a new picture replaces it, and removing the picture deletes the saved copy.',
        'If you manage a seva listing, the images and documents you add to it are uploaded to our servers. Listing images are shown publicly with the listing.',
        'Your data is stored with Supabase, our database provider. Only you can read your own account records.',
      ] },
      { h: 'Location', ul: [
        'During a journey the app records your position to measure distance and draw your route. This needs your permission and runs only while you record.',
        '“Nearby places and distance” is optional and off until you turn it on. When on, the app uses your location all the time to count the distance you cover and to tell you which town you are in. It keeps distance per day, the town, and one last position that is overwritten. It keeps no route. This distance, town and last position stay on your phone and are not uploaded.',
        'To show sacred places near you, the app sends your current position to our servers with the request for nearby places, only while you use that screen with location on.',
        'You can turn location off at any time in the app or in your phone’s settings.',
      ] },
      { h: 'Basic activity signal', p: ['The app sends a small signal to our servers while it is open: a random app ID created on your phone, the platform, app version, phone operating system version, whether the app is active, and your push notification token if you turned notifications on. It does not contain your name, phone number, location or anything you write, and it is not linked to your account.'] },
      { h: 'Optional choices (off until you turn them on)', ul: [
        'Anonymous usage statistics, to see which features are useful.',
        'Updates and offers from Mera Brij.',
        'Notifications for reminders and updates.',
        'Making a song from your bhajan recording. Your recording is normally processed on your phone. Only if you choose to make a song with the cloud option is the recording, and any lyrics you add, uploaded to a private space only you can open and processed on secure servers; an AI music model sings your lyrics. You can delete it at any time.',
      ] },
      { h: 'Services that help us run the app', ul: [
        'Supabase, for the database, sign-in and storage.',
        'WhatsApp (Meta), to deliver the one-time login code.',
        'Expo push notification services, to deliver notifications if you turn them on.',
      ] },
      { h: 'What we do not do', ul: [
        'We do not sell your information.',
        'We do not show advertising and the app contains no advertising software.',
        'We do not build a profile of you to match with other apps or to track you across the web.',
        'Messages you share from the app do not contain your route, location, name or phone number.',
      ] },
      { h: 'Your choices and rights', ul: [
        'Share a copy of your data from the app’s Privacy screen.',
        'Delete all your data on the phone from the same screen.',
        'Turn optional choices on or off at any time. Turning one off takes effect immediately.',
        'Ask us to delete your account and the data saved to it. See “How to delete your account”.',
        'Ask us to correct or tell you what we hold, using the contact below.',
      ] },
      { h: 'Keeping data', p: ['Data on your phone stays until you delete it or remove the app. Data saved to your account stays until you ask for the account to be deleted. Basic activity signals are not linked to your account, so they cannot be matched to you when an account is deleted.'] },
      { h: 'Security', p: ['Data is sent over encrypted connections and each person’s records are separated so others cannot read them. No system is perfectly secure, and data on your phone is protected by your phone’s own lock and security.'] },
      { h: 'Children', p: ['Mera Brij is for adults aged 18 and over. We do not knowingly collect information from anyone under 18. If you believe a child has used the app, contact us and we will remove the account. See our Child Safety Standards.'] },
      { h: 'Changes', p: ['If we change how we handle your information we will update this page and its date. Material changes will also be shown in the app.'] },
    ],
  },
  terms: {
    nav: 'Terms & Conditions',
    title: 'Terms & Conditions',
    lead: 'These terms apply when you use the Mera Brij app and this website. By creating an account or using the app you agree to them.',
    sections: [
      { h: 'Using the app', ul: [
        'You must be 18 or older.',
        'Give a mobile number that is yours. You are responsible for what happens under your account.',
        'Use the app lawfully and with respect for the sacred places and the people of Brij.',
      ] },
      { h: 'What you must not do', ul: [
        'Do not try to break, overload, copy or reverse-engineer the app or our servers.',
        'Do not use the app to harm, harass or deceive others.',
        'Do not upload anything unlawful, or anything you have no right to upload.',
        'Do not use the app to exploit or endanger children in any way.',
      ] },
      { h: 'Your content', p: ['Your journeys, sankalps, photos and recordings belong to you. You allow us to store and process them only to run the app for you, as described in the Privacy Policy. We do not publish them.'] },
      { h: 'Information about places and rituals', p: ['Place details, stories and routes are shared for general guidance and are not a promise of accuracy. Timings, access and conditions change. Check locally. Take care of your own safety on any walk or parikrama, including heat, traffic, crowds and your health. Distances measured by your phone are approximate.'] },
      { h: 'My Seva', p: ['My Seva helps you find verified service opportunities. It is not a payment or donation service, and the app does not take donations or payments.'] },
      { h: 'Features that are still arriving', p: ['Some features are being rolled out and may change, be limited, or be withdrawn. The website shows which features are available and which are rolling out.'] },
      { h: 'Our content', p: ['The app, its design, artwork and text belong to Mera Brij or its licensors. You may use them to use the app, but may not copy or reuse them without permission.'] },
      { h: 'Ending your use', p: ['You can stop using the app at any time and ask for your account to be deleted. We may suspend or end an account that breaks these terms or puts others at risk.'] },
      { h: 'Our responsibility', p: ['The app is provided as it is. To the extent the law allows, we are not responsible for loss that comes from relying on the app, from an interruption of the service, or from events outside our control. Nothing here limits any right you have by law.'] },
      { h: 'Law', p: ['These terms are governed by the laws of India.'] },
      { h: 'Changes', p: ['We may update these terms. The date at the top shows the latest version. Continuing to use the app after a change means you accept it.'] },
    ],
  },
  'child-safety': {
    nav: 'Child Safety Standards',
    title: 'Child Safety Standards',
    lead: 'Mera Brij has zero tolerance for child sexual abuse and exploitation (CSAE), including child sexual abuse material (CSAM). This page states our standards and how to report a concern.',
    sections: [
      { h: 'Our standards', ul: [
        'The app is for adults aged 18 and over. There are no child accounts and nothing in the app is designed for children.',
        'We prohibit any content or behaviour that sexualises, abuses, endangers or exploits a child.',
        'We do not allow anyone to use the app to find, contact or groom children.',
        'We do not collect children’s information on purpose.',
      ] },
      { h: 'How the app is built', ul: [
        'The app has no public posting, no open chat and no direct messaging between users.',
        'Your journeys, photos, recordings and sankalps are private to your account. They are not shown to other users.',
        'Anything created with the app’s song feature is kept in a private space only its owner can open.',
        'If a community or messaging feature is ever added, it will have moderation and reporting in place before it is released, and this page will be updated first.',
      ] },
      { h: 'How to report a concern', ul: [
        'Email us at the address below with what you saw and, if you can, the account or mobile number involved. Do not send us the material itself.',
        'We treat these reports as urgent, review them, and act on them.',
      ] },
      { h: 'What we do when we find a problem', ul: [
        'We remove or block the content and suspend the account.',
        'We keep the information needed for an investigation and report to the authorities as the law requires, including under the Protection of Children from Sexual Offences (POCSO) Act, 2012 and the Information Technology Act, 2000.',
        'We cooperate with law enforcement.',
      ] },
      { h: 'Report to the authorities', ul: [
        'Online child sexual abuse material can be reported at cybercrime.gov.in.',
        'A child in need of help can reach Childline by calling 1098.',
        'In an emergency, call the police on 112.',
      ] },
      { h: 'Contact for child safety', p: ['Our designated contact for child safety questions and reports is the address below.'] },
    ],
  },
  'delete-account': {
    nav: 'Delete your account',
    title: 'How to delete your account',
    lead: 'You can remove your data from your phone yourself, and you can ask us to delete your account and the data saved to it. Here is each way, and what it removes.',
    sections: [
      { h: '1. Delete the data on your phone (in the app)', ul: [
        'Open the app and go to Privacy in your settings.',
        'Under “Your data on this phone”, tap “Delete all my data on this phone” and confirm.',
        'This permanently removes your journeys, sankalps, photos, recordings and choices from this phone. It cannot be undone.',
        'It is not available while a journey is still open. Finish or discard the journey first.',
        'You can tap “Share a copy of my data” first to keep a copy.',
      ] },
      { h: '2. Delete your account and the data saved to it (in the app)', ul: [
        'Open the app and go to Privacy in your settings, while signed in.',
        'Under “Account”, tap “Delete account” and confirm.',
        'This permanently deletes your account and the data saved to it from our servers. It cannot be undone, and you would need a new account to use the app again with that number.',
        'It is not available while a journey is still open. Finish or discard the journey first.',
      ] },
      { h: 'Prefer to ask us instead?', p: ['If you cannot use the app, email us from the address below. Write “Delete my account” and give the mobile number you log in with. We will check that the request is from the owner of that number before deleting anything, then delete your account and the data saved to it.'] },
      { h: 'What is deleted', ul: [
        'Your account and mobile number.',
        'The journeys, route points and sankalps saved to your account.',
        'Any bhajan recordings and songs you uploaded to your private space.',
      ] },
      { h: 'What is not deleted', ul: [
        'Data on your phone is not removed by an account request. Use step 1 for that, or uninstall the app.',
        'The basic activity signal (a random app ID, app version and similar) is not linked to your account, so it cannot be found and removed by account.',
        'Anything we must keep to follow the law.',
      ] },
      { h: 'If you only want to stop', ul: [
        'Log out of the app. This stops notifications on that phone.',
        'Turn off location, notifications and any optional choice in Privacy.',
        'Uninstalling the app removes the data on your phone but does not delete your account.',
      ] },
    ],
  },
};

const hi: Record<Slug, Doc> = {
  privacy: {
    nav: 'गोपनीयता नीति',
    title: 'गोपनीयता नीति',
    lead: 'मेरा ब्रज आपकी भक्ति को निजी रखने के लिए बना है। यह पृष्ठ बताता है कि ऐप आपके फ़ोन में क्या रखता है, हमारे सर्वर को क्या भेजता है, और आपके पास क्या विकल्प हैं।',
    sections: [
      { h: 'यह किस पर लागू है', p: ['यह नीति मेरा ब्रज मोबाइल ऐप और इस वेबसाइट पर लागू है। ऐप 18 वर्ष और उससे अधिक आयु के वयस्कों के लिए है।'] },
      { h: 'आप हमें क्या देते हैं', ul: [
        'आपका मोबाइल नंबर, खाता बनाने और लॉगिन के लिए। एक बार का कोड केवल WhatsApp पर, उसी नंबर पर भेजा जाता है।',
        'आपका नाम, यदि आप दर्ज करें। यह केवल आपके फ़ोन में रहता है।',
        'ऐप में आप जो बनाते हैं: यात्राएँ (यात्रा), संकल्प, नाम जप लक्ष्य, पासपोर्ट यात्राएँ, फ़ोटो, प्रोफ़ाइल चित्र और आपकी भजन रिकॉर्डिंग।',
      ] },
      { h: 'आपके फ़ोन में क्या रहता है', p: ['आपकी यात्राएँ, संकल्प, फ़ोटो, प्रोफ़ाइल चित्र, सुनने का इतिहास, पासपोर्ट यात्राएँ और पसंद आपके फ़ोन में रखी जाती हैं। आपका नाम और यात्राओं में जोड़े गए फ़ोटो अपलोड नहीं होते। प्रोफ़ाइल चित्र अपवाद है: साइन इन होने पर वह आपके खाते में भी सहेजा जाता है (नीचे देखें)।'] },
      { h: 'आपके खाते में क्या सहेजा जाता है', ul: [
        'साइन इन होने पर ऐप आपकी यात्राएँ (यात्रा के दौरान दर्ज मार्ग-बिंदुओं सहित) और संकल्प हमारे सर्वर पर आपके अपने खाते में सहेजता है, ताकि वे सुरक्षित रहें। इसके लिए अलग स्विच नहीं है।',
        'साइन इन होने पर आपका प्रोफ़ाइल चित्र आपके खाते में सहेजा जाता है, ताकि नए फ़ोन पर वापस मिल सके। नया चित्र चुनने पर वह बदल जाता है, और चित्र हटाने पर सहेजी हुई प्रति हट जाती है।',
        'यदि आप कोई सेवा प्रविष्टि संभालते हैं, तो उसमें जोड़ी गई छवियाँ और दस्तावेज़ हमारे सर्वर पर अपलोड होते हैं। प्रविष्टि की छवियाँ प्रविष्टि के साथ सार्वजनिक रूप से दिखती हैं।',
        'आपका डेटा हमारे डेटाबेस प्रदाता Supabase पर रखा जाता है। आपके खाते के रिकॉर्ड केवल आप पढ़ सकते हैं।',
      ] },
      { h: 'स्थान (लोकेशन)', ul: [
        'यात्रा के दौरान ऐप दूरी मापने और आपका मार्ग बनाने के लिए आपकी स्थिति दर्ज करता है। इसके लिए आपकी अनुमति चाहिए और यह केवल रिकॉर्डिंग के समय चलता है।',
        '“आस-पास के स्थान और दूरी” वैकल्पिक है और आपके चालू करने तक बंद रहता है। चालू होने पर ऐप आपकी तय की गई दूरी गिनने और यह बताने के लिए कि आप किस नगर में हैं, हर समय स्थान का उपयोग करता है। यह प्रतिदिन की दूरी, नगर, और एक आख़िरी स्थिति रखता है जो हर बार बदल जाती है। कोई मार्ग नहीं रखा जाता। यह दूरी, नगर और आख़िरी स्थिति आपके फ़ोन में रहती है, अपलोड नहीं होती।',
        'आपके पास के पवित्र स्थान दिखाने के लिए, स्थान चालू होने पर और केवल उस स्क्रीन के उपयोग के समय, ऐप आपकी वर्तमान स्थिति पास के स्थानों के अनुरोध के साथ हमारे सर्वर को भेजता है।',
        'आप ऐप में या फ़ोन की सेटिंग में कभी भी स्थान बंद कर सकते हैं।',
      ] },
      { h: 'बुनियादी गतिविधि संकेत', p: ['ऐप खुला होने पर हमारे सर्वर को एक छोटा संकेत भेजता है: आपके फ़ोन में बनी एक यादृच्छिक ऐप आईडी, प्लेटफ़ॉर्म, ऐप संस्करण, फ़ोन के ऑपरेटिंग सिस्टम का संस्करण, ऐप सक्रिय है या नहीं, और यदि आपने सूचनाएँ चालू की हैं तो आपका पुश टोकन। इसमें आपका नाम, फ़ोन नंबर, स्थान या आपका लिखा कुछ भी नहीं होता, और यह आपके खाते से जुड़ा नहीं होता।'] },
      { h: 'वैकल्पिक विकल्प (आपके चालू करने तक बंद)', ul: [
        'गुमनाम उपयोग आँकड़े, ताकि पता चले कि कौन-सी सुविधाएँ उपयोगी हैं।',
        'मेरा ब्रज की ओर से समाचार और प्रस्ताव।',
        'अनुस्मारक और अपडेट की सूचनाएँ।',
        'आपकी भजन रिकॉर्डिंग से गीत बनाना। आपकी रिकॉर्डिंग सामान्यतः आपके फ़ोन पर ही संसाधित होती है। केवल यदि आप क्लाउड विकल्प से गीत बनाना चुनें, तब रिकॉर्डिंग और आपके जोड़े बोल एक निजी स्थान पर अपलोड होते हैं जिसे केवल आप खोल सकते हैं, और सुरक्षित सर्वर पर संसाधित होते हैं; एक AI संगीत मॉडल आपके बोल गाता है। आप इसे कभी भी हटा सकते हैं।',
      ] },
      { h: 'ऐप चलाने में सहायक सेवाएँ', ul: [
        'Supabase, डेटाबेस, साइन-इन और भंडारण के लिए।',
        'WhatsApp (Meta), लॉगिन का एक बार का कोड पहुँचाने के लिए।',
        'Expo पुश सूचना सेवाएँ, यदि आप सूचनाएँ चालू करें।',
      ] },
      { h: 'हम क्या नहीं करते', ul: [
        'हम आपकी जानकारी बेचते नहीं।',
        'हम विज्ञापन नहीं दिखाते और ऐप में कोई विज्ञापन सॉफ़्टवेयर नहीं है।',
        'हम आपकी प्रोफ़ाइल बनाकर उसे अन्य ऐप से नहीं मिलाते और वेब पर आपका पीछा नहीं करते।',
        'ऐप से भेजे गए संदेशों में आपका मार्ग, स्थान, नाम या फ़ोन नंबर नहीं होता।',
      ] },
      { h: 'आपके विकल्प और अधिकार', ul: [
        'ऐप की गोपनीयता स्क्रीन से अपने डेटा की प्रति साझा करें।',
        'उसी स्क्रीन से फ़ोन का अपना सारा डेटा हटाएँ।',
        'वैकल्पिक विकल्प कभी भी चालू या बंद करें। बंद करना तुरंत लागू होता है।',
        'अपना खाता और उसमें सहेजा डेटा हटाने को कहें। देखें “अपना खाता कैसे हटाएँ”।',
        'नीचे दिए संपर्क से सुधार करवाने या जानने के लिए कहें कि हमारे पास क्या है।',
      ] },
      { h: 'डेटा कितने समय रहता है', p: ['फ़ोन का डेटा तब तक रहता है जब तक आप उसे हटाएँ या ऐप हटा दें। खाते में सहेजा डेटा तब तक रहता है जब तक आप खाता हटाने को न कहें। बुनियादी गतिविधि संकेत आपके खाते से जुड़े नहीं होते, इसलिए खाता हटने पर उन्हें आपसे मिलाया नहीं जा सकता।'] },
      { h: 'सुरक्षा', p: ['डेटा एन्क्रिप्टेड कनेक्शन से भेजा जाता है और हर व्यक्ति के रिकॉर्ड अलग रखे जाते हैं ताकि दूसरे उन्हें न पढ़ सकें। कोई भी प्रणाली पूरी तरह सुरक्षित नहीं होती, और आपके फ़ोन का डेटा आपके फ़ोन के अपने लॉक और सुरक्षा से सुरक्षित रहता है।'] },
      { h: 'बच्चे', p: ['मेरा ब्रज 18 वर्ष और उससे अधिक आयु के वयस्कों के लिए है। हम जानबूझकर 18 से कम आयु के किसी से जानकारी नहीं लेते। यदि आपको लगे कि किसी बच्चे ने ऐप का उपयोग किया है तो हमसे संपर्क करें, हम वह खाता हटा देंगे। हमारे बाल सुरक्षा मानक देखें।'] },
      { h: 'बदलाव', p: ['यदि हम आपकी जानकारी संभालने का तरीका बदलें तो इस पृष्ठ और उसकी तिथि को अपडेट करेंगे। बड़े बदलाव ऐप में भी दिखाए जाएँगे।'] },
    ],
  },
  terms: {
    nav: 'नियम और शर्तें',
    title: 'नियम और शर्तें',
    lead: 'ये शर्तें तब लागू होती हैं जब आप मेरा ब्रज ऐप और इस वेबसाइट का उपयोग करते हैं। खाता बनाकर या ऐप का उपयोग करके आप इनसे सहमत होते हैं।',
    sections: [
      { h: 'ऐप का उपयोग', ul: [
        'आपकी आयु 18 वर्ष या अधिक होनी चाहिए।',
        'अपना ही मोबाइल नंबर दें। आपके खाते के अंतर्गत जो होता है उसकी ज़िम्मेदारी आपकी है।',
        'ऐप का उपयोग कानूनसम्मत ढंग से और पवित्र स्थलों तथा ब्रज के लोगों के सम्मान के साथ करें।',
      ] },
      { h: 'आपको क्या नहीं करना है', ul: [
        'ऐप या हमारे सर्वर को तोड़ने, अधिभारित करने, उसकी नक़ल करने या उसका रिवर्स-इंजीनियरिंग करने का प्रयास न करें।',
        'दूसरों को हानि पहुँचाने, परेशान करने या धोखा देने के लिए ऐप का उपयोग न करें।',
        'कुछ भी गैरकानूनी, या जिसे अपलोड करने का आपको अधिकार नहीं, अपलोड न करें।',
        'किसी भी प्रकार से बच्चों के शोषण या उन्हें ख़तरे में डालने के लिए ऐप का उपयोग न करें।',
      ] },
      { h: 'आपकी सामग्री', p: ['आपकी यात्राएँ, संकल्प, फ़ोटो और रिकॉर्डिंग आपकी हैं। आप हमें उन्हें केवल आपके लिए ऐप चलाने हेतु रखने और संसाधित करने की अनुमति देते हैं, जैसा गोपनीयता नीति में बताया है। हम उन्हें प्रकाशित नहीं करते।'] },
      { h: 'स्थानों और अनुष्ठानों की जानकारी', p: ['स्थानों के विवरण, कथाएँ और मार्ग सामान्य मार्गदर्शन के लिए हैं, सटीकता का वादा नहीं। समय, पहुँच और परिस्थितियाँ बदलती हैं। स्थानीय रूप से जाँच लें। किसी भी पदयात्रा या परिक्रमा में गर्मी, यातायात, भीड़ और अपने स्वास्थ्य सहित अपनी सुरक्षा का ध्यान रखें। आपके फ़ोन से मापी गई दूरी अनुमानित होती है।'] },
      { h: 'मेरा सेवा', p: ['मेरा सेवा आपको सत्यापित सेवा अवसर खोजने में मदद करता है। यह भुगतान या दान की सेवा नहीं है, और ऐप दान या भुगतान नहीं लेता।'] },
      { h: 'जो सुविधाएँ अभी आ रही हैं', p: ['कुछ सुविधाएँ चरणबद्ध रूप से आ रही हैं और बदल सकती हैं, सीमित हो सकती हैं या हटाई जा सकती हैं। वेबसाइट दिखाती है कि कौन-सी सुविधाएँ उपलब्ध हैं और कौन-सी आ रही हैं।'] },
      { h: 'हमारी सामग्री', p: ['ऐप, उसका डिज़ाइन, चित्रकला और पाठ मेरा ब्रज या उसके लाइसेंसदाताओं का है। आप उनका उपयोग ऐप चलाने के लिए कर सकते हैं, पर अनुमति के बिना उनकी नक़ल या पुन: उपयोग नहीं कर सकते।'] },
      { h: 'उपयोग समाप्त करना', p: ['आप कभी भी ऐप का उपयोग बंद कर सकते हैं और अपना खाता हटाने को कह सकते हैं। जो खाता इन शर्तों को तोड़े या दूसरों को जोखिम में डाले, उसे हम निलंबित या समाप्त कर सकते हैं।'] },
      { h: 'हमारी ज़िम्मेदारी', p: ['ऐप जैसा है वैसा उपलब्ध कराया जाता है। कानून जितनी अनुमति देता है, उतने में, ऐप पर भरोसा करने, सेवा में रुकावट, या हमारे नियंत्रण से बाहर की घटनाओं से हुई हानि के लिए हम ज़िम्मेदार नहीं हैं। यहाँ कुछ भी कानून से मिले आपके किसी अधिकार को सीमित नहीं करता।'] },
      { h: 'कानून', p: ['ये शर्तें भारत के कानूनों के अधीन हैं।'] },
      { h: 'बदलाव', p: ['हम इन शर्तों को अपडेट कर सकते हैं। शीर्ष पर दी तिथि नवीनतम संस्करण दिखाती है। बदलाव के बाद ऐप का उपयोग जारी रखने का अर्थ है कि आप उसे स्वीकार करते हैं।'] },
    ],
  },
  'child-safety': {
    nav: 'बाल सुरक्षा मानक',
    title: 'बाल सुरक्षा मानक',
    lead: 'मेरा ब्रज बाल यौन शोषण और उत्पीड़न (CSAE), जिसमें बाल यौन शोषण सामग्री (CSAM) भी शामिल है, के प्रति शून्य सहनशीलता रखता है। यह पृष्ठ हमारे मानक और चिंता की सूचना देने का तरीका बताता है।',
    sections: [
      { h: 'हमारे मानक', ul: [
        'ऐप 18 वर्ष और उससे अधिक आयु के वयस्कों के लिए है। कोई बाल खाता नहीं है और ऐप में कुछ भी बच्चों के लिए नहीं बना है।',
        'हम ऐसी किसी भी सामग्री या व्यवहार को प्रतिबंधित करते हैं जो किसी बच्चे का यौन चित्रण, शोषण, उत्पीड़न करे या उसे ख़तरे में डाले।',
        'हम किसी को ऐप का उपयोग बच्चों को खोजने, उनसे संपर्क करने या उन्हें बहकाने के लिए नहीं करने देते।',
        'हम जानबूझकर बच्चों की जानकारी नहीं लेते।',
      ] },
      { h: 'ऐप कैसा बना है', ul: [
        'ऐप में सार्वजनिक पोस्ट, खुली चैट या उपयोगकर्ताओं के बीच सीधे संदेश नहीं हैं।',
        'आपकी यात्राएँ, फ़ोटो, रिकॉर्डिंग और संकल्प आपके खाते तक निजी हैं। वे अन्य उपयोगकर्ताओं को नहीं दिखते।',
        'ऐप की गीत सुविधा से बना कुछ भी एक निजी स्थान में रहता है जिसे केवल उसका स्वामी खोल सकता है।',
        'यदि भविष्य में कोई समुदाय या संदेश सुविधा जोड़ी गई, तो उसके जारी होने से पहले मॉडरेशन और रिपोर्टिंग तैयार होगी, और पहले यह पृष्ठ अपडेट होगा।',
      ] },
      { h: 'चिंता की सूचना कैसे दें', ul: [
        'नीचे दिए पते पर ईमेल करें, बताएँ कि आपने क्या देखा और, यदि संभव हो, संबंधित खाता या मोबाइल नंबर। हमें सामग्री स्वयं न भेजें।',
        'हम ऐसी सूचनाओं को तत्काल मानते हैं, उनकी समीक्षा करते हैं और कार्रवाई करते हैं।',
      ] },
      { h: 'समस्या मिलने पर हम क्या करते हैं', ul: [
        'हम सामग्री हटाते या रोकते हैं और खाता निलंबित करते हैं।',
        'जाँच के लिए आवश्यक जानकारी सुरक्षित रखते हैं और कानून के अनुसार अधिकारियों को सूचित करते हैं, जिसमें लैंगिक अपराधों से बालकों का संरक्षण (POCSO) अधिनियम, 2012 और सूचना प्रौद्योगिकी अधिनियम, 2000 शामिल हैं।',
        'हम कानून प्रवर्तन के साथ सहयोग करते हैं।',
      ] },
      { h: 'अधिकारियों को सूचित करें', ul: [
        'ऑनलाइन बाल यौन शोषण सामग्री की सूचना cybercrime.gov.in पर दी जा सकती है।',
        'सहायता चाहने वाला बच्चा चाइल्डलाइन को 1098 पर कॉल कर सकता है।',
        'आपातकाल में पुलिस को 112 पर कॉल करें।',
      ] },
      { h: 'बाल सुरक्षा के लिए संपर्क', p: ['बाल सुरक्षा के प्रश्नों और सूचनाओं के लिए हमारा निर्धारित संपर्क नीचे दिया गया पता है।'] },
    ],
  },
  'delete-account': {
    nav: 'अपना खाता हटाएँ',
    title: 'अपना खाता कैसे हटाएँ',
    lead: 'आप अपने फ़ोन से अपना डेटा स्वयं हटा सकते हैं, और हमसे अपना खाता तथा उसमें सहेजा डेटा हटाने को कह सकते हैं। यहाँ हर तरीका और वह क्या हटाता है, दिया है।',
    sections: [
      { h: '1. अपने फ़ोन का डेटा हटाएँ (ऐप में)', ul: [
        'ऐप खोलें और सेटिंग में गोपनीयता पर जाएँ।',
        '“इस फ़ोन में आपका डेटा” के अंतर्गत “इस फ़ोन का मेरा सारा डेटा हटाएँ” पर टैप करके पुष्टि करें।',
        'यह आपकी यात्राएँ, संकल्प, फ़ोटो, रिकॉर्डिंग और पसंद इस फ़ोन से स्थायी रूप से हटा देता है। इसे वापस नहीं किया जा सकता।',
        'कोई यात्रा खुली हो तो यह उपलब्ध नहीं है। पहले यात्रा पूरी करें या रद्द करें।',
        'पहले “मेरे डेटा की प्रति साझा करें” पर टैप करके प्रति रख सकते हैं।',
      ] },
      { h: '2. अपना खाता और उसमें सहेजा डेटा हटाएँ (ऐप में)', ul: [
        'लॉग इन रहते हुए ऐप खोलें और सेटिंग में गोपनीयता पर जाएँ।',
        '“खाता” के अंतर्गत “खाता हटाएँ” पर टैप करके पुष्टि करें।',
        'यह आपका खाता और उसमें सहेजा डेटा हमारे सर्वर से स्थायी रूप से हटा देता है। इसे वापस नहीं किया जा सकता, और उस नंबर से ऐप फिर इस्तेमाल करने के लिए नया खाता बनाना होगा।',
        'कोई यात्रा खुली हो तो यह उपलब्ध नहीं है। पहले यात्रा पूरी करें या रद्द करें।',
      ] },
      { h: 'ऐप इस्तेमाल नहीं कर पा रहे?', p: ['ऐप इस्तेमाल न कर पाएँ तो नीचे दिए पते पर हमें ईमेल करें। “मेरा खाता हटाएँ” लिखें और वह मोबाइल नंबर बताएँ जिससे आप लॉगिन करते हैं। कुछ भी हटाने से पहले हम जाँचेंगे कि अनुरोध उस नंबर के स्वामी का है, फिर आपका खाता और उसमें सहेजा डेटा हटा देंगे।'] },
      { h: 'क्या हटाया जाता है', ul: [
        'आपका खाता और मोबाइल नंबर।',
        'आपके खाते में सहेजी यात्राएँ, मार्ग-बिंदु और संकल्प।',
        'आपके निजी स्थान में अपलोड की गई भजन रिकॉर्डिंग और गीत।',
      ] },
      { h: 'क्या नहीं हटाया जाता', ul: [
        'फ़ोन का डेटा खाता-अनुरोध से नहीं हटता। उसके लिए चरण 1 अपनाएँ, या ऐप हटा दें।',
        'बुनियादी गतिविधि संकेत (यादृच्छिक ऐप आईडी, ऐप संस्करण आदि) आपके खाते से जुड़ा नहीं है, इसलिए खाते के आधार पर उसे खोजकर हटाया नहीं जा सकता।',
        'जो कुछ कानून का पालन करने के लिए हमें रखना पड़े।',
      ] },
      { h: 'यदि आप केवल रुकना चाहते हैं', ul: [
        'ऐप से लॉग आउट करें। इससे उस फ़ोन पर सूचनाएँ रुक जाती हैं।',
        'गोपनीयता में स्थान, सूचनाएँ और कोई भी वैकल्पिक विकल्प बंद करें।',
        'ऐप हटाने से आपके फ़ोन का डेटा हट जाता है पर आपका खाता नहीं हटता।',
      ] },
    ],
  },
};

export const legal: Record<Locale, Record<Slug, Doc>> = { en, hi };

export const ui = {
  en: { updated: 'Last updated', contact: 'Contact', home: 'Home', pending: 'Our contact address will be published here before launch.', mail: 'Email us', other: 'हिन्दी', credits: 'Photo credits', legal: 'Legal', rights: '© 2026 Mera Brij. All rights reserved.', skip: 'Skip to content', note: 'This page describes the app as it works today.' },
  hi: { updated: 'अंतिम अद्यतन', contact: 'संपर्क', home: 'मुखपृष्ठ', pending: 'हमारा संपर्क पता लॉन्च से पहले यहाँ प्रकाशित किया जाएगा।', mail: 'हमें ईमेल करें', other: 'English', credits: 'फ़ोटो श्रेय', legal: 'कानूनी', rights: '© 2026 मेरा ब्रज। सर्वाधिकार सुरक्षित।', skip: 'मुख्य सामग्री पर जाएँ', note: 'यह पृष्ठ ऐप की आज की स्थिति बताता है।' },
} as const;

export const hrefFor = (locale: Locale, slug: Slug) => (locale === 'hi' ? `/hi/${slug}/` : `/${slug}/`);
