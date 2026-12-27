import { type WebCopyBundle } from './types';

/** Browser-only strings for the "bhajan" web screens (development and staging builds). Keys live under `web.bhajan.*`. Every language is required. */
export const bhajanCopy: WebCopyBundle = {
  en: { web: { bhajan: { kicker: 'Your voice', start: 'Make a bhajan' } } },
  hi: { web: { bhajan: { kicker: 'आपकी आवाज़', start: 'भजन बनाएँ' } } },
  gu: { web: { bhajan: { kicker: 'તમારો અવાજ', start: 'ભજન બનાવો' } } },
  hinglish: { web: { bhajan: { kicker: 'Aapki awaaz', start: 'Bhajan banayein' } } },
};
