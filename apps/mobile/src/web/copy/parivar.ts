import { type WebCopyBundle } from './types';

/** Browser-only strings for the "parivar" web screens. Keys live under `web.parivar.*`. Every language is required. */
export const parivarCopy: WebCopyBundle = {
  en: {
    web: {
      parivar: {
        kicker: 'Parivar',
        count: '{{count}} communities',
        emptyTitle: 'No communities yet',
        emptyBody: 'Communities will appear here as they are published.',
        eventsAside: 'Coming up',
        noEventsAside: 'No upcoming events.',
        about: 'About',
        noAbout: 'No description has been added yet.',
        allGroups: 'All communities',
        moreIn: 'More in {{city}}',
        eventsCount: '{{count}} upcoming',
        joinHint: 'Joining is a personal bookmark in this browser. Nobody is told.',
        filters: 'Find a community',
      },
    },
    ui: { parivarLocalOnly: 'Saved in this browser only. It is not a real membership or booking, and nobody is told.' },
  },
  hi: {
    web: {
      parivar: {
        kicker: 'परिवार',
        count: '{{count}} समुदाय',
        emptyTitle: 'अभी कोई समुदाय नहीं',
        emptyBody: 'समुदाय प्रकाशित होते ही यहाँ दिखेंगे।',
        eventsAside: 'आने वाले',
        noEventsAside: 'कोई आगामी कार्यक्रम नहीं।',
        about: 'परिचय',
        noAbout: 'अभी कोई विवरण नहीं जोड़ा गया है।',
        allGroups: 'सभी समुदाय',
        moreIn: '{{city}} में और',
        eventsCount: '{{count}} आगामी',
        joinHint: 'जुड़ना इस ब्राउज़र में आपका निजी चिह्न है। किसी को सूचना नहीं जाती।',
        filters: 'समुदाय खोजें',
      },
    },
    ui: { parivarLocalOnly: 'केवल इसी ब्राउज़र में सहेजा गया। यह असली सदस्यता या बुकिंग नहीं है, और किसी को सूचना नहीं जाती।' },
  },
  gu: {
    web: {
      parivar: {
        kicker: 'પરિવાર',
        count: '{{count}} સમુદાય',
        emptyTitle: 'હજી કોઈ સમુદાય નથી',
        emptyBody: 'સમુદાય પ્રકાશિત થતાં જ અહીં દેખાશે.',
        eventsAside: 'આવનારા',
        noEventsAside: 'કોઈ આગામી કાર્યક્રમ નથી.',
        about: 'પરિચય',
        noAbout: 'હજી કોઈ વર્ણન ઉમેરાયું નથી.',
        allGroups: 'બધા સમુદાય',
        moreIn: '{{city}}માં વધુ',
        eventsCount: '{{count}} આગામી',
        joinHint: 'જોડાવું એ આ બ્રાઉઝરમાં તમારું અંગત નિશાન છે. કોઈને જાણ થતી નથી.',
        filters: 'સમુદાય શોધો',
      },
    },
    ui: { parivarLocalOnly: 'ફક્ત આ બ્રાઉઝરમાં સાચવ્યું. તે સાચી સભ્યતા કે બુકિંગ નથી, અને કોઈને જાણ થતી નથી.' },
  },
  hinglish: {
    web: {
      parivar: {
        kicker: 'Parivar',
        count: '{{count}} samudaay',
        emptyTitle: 'Abhi koi samudaay nahin',
        emptyBody: 'Samudaay publish hote hi yahan dikhenge.',
        eventsAside: 'Aane wale',
        noEventsAside: 'Koi aane wala karyakram nahin.',
        about: 'Parichay',
        noAbout: 'Abhi koi vivaran nahin joda gaya hai.',
        allGroups: 'Sabhi samudaay',
        moreIn: '{{city}} mein aur',
        eventsCount: '{{count}} aane wale',
        joinHint: 'Judna is browser mein aapka nijee nishaan hai. Kisi ko soochna nahin jaati.',
        filters: 'Samudaay khojein',
      },
    },
    ui: { parivarLocalOnly: 'Sirf is browser mein save hua. Yeh asli sadasyata ya booking nahin hai, aur kisi ko soochna nahin jaati.' },
  },
};
