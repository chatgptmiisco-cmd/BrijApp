# Responsive and animation testing

Run on 2026-12-17 with the production build served locally, in Chrome 159 (headless, Windows), by `scripts/shots.mjs` and
`scripts/interact.mjs`. Contact sheets of the screenshots are in `docs/test-sheets` (full-size images: `shots/` after running the script).

## Layouts inspected
| Size | Pages | Result |
| --- | --- | --- |
| Desktop 1440 x 900 | English, Hindi | Every section reviewed in scroll order. No horizontal overflow. No console or network errors. |
| Tablet 820 x 1180 | English, Hindi | Reviewed. Nav switches to the menu button below 1024 px. No overflow. |
| Phone 390 x 844 (touch emulation) | English, Hindi | Reviewed. Discover becomes a swipe row, Features show a phone inside each item. No overflow. |

## Problems found by looking, and fixed
1. Anchor text colour was overridden by a global rule, so the white nav button and hero buttons showed no text (moved the rule into a CSS layer).
2. Hero buttons fell below the first screen at 1440 x 900 (smaller headline, tighter spacing).
3. The hero ended on a hard edge against the next section (added a blend).
4. Nav wordmark wrapped to two lines and the Download button crowded the bar on phones; the tablet nav overlapped (hidden below 1024 px, wordmark no longer wraps).
5. Painting sat behind the headline on phones and tablets (stronger overlay below 1024 px).
6. The final phones were clipped by the footer (added bottom space); the vision quote was too large (reduced); the Seva cow picture looked pasted on (round crop).
7. Paintings in the feature stage showed soft rectangles on tinted panels (multiply blend).

## Interaction checks (`node scripts/interact.mjs`): 11 of 11 pass
Nav transparent at top and solid after scrolling; Discover track slides sideways while pinned (0 to -1143 px); feature phone follows scroll (feature 1, 3, 6);
feature dots jump to a feature; Shravan story chooser; Heritage tabs; Hindi link; phone menu opens; reduced motion (no pin, no smooth scroll, text visible, no float).

## Image overhaul checks
- `node scripts/image-audit.mjs` at 1440@1x, 1440@2x, 820@2x, 390@3x and 2560@1x, English and Hindi: every photograph loads (0 failed requests); every image is served at or above 0.9 device pixels per source pixel except the phone hero at 3x (0.89, the limit of the 5061 px source cropped to a portrait).
- Browser picks AVIF; srcset and `sizes` choose the width per screen. Intrinsic width and height are set on every image (no layout shift).
- Before and after contact sheets: `docs/before` and `docs/after` (desktop, tablet, phone, Hindi). All seven Discover destinations viewed in the horizontal track.
- Interaction suite still 11 of 11.

## Size
Static export is now about 51 MB (45 MB of photographs in two formats and several widths; a visitor downloads one size of each image, a few MB per page view). Before the overhaul: 4.4 MB. JavaScript about 760 KB raw, 240 KB gzipped, across all chunks (Next runtime, GSAP, Lenis). HTML about 40 KB gzipped per page.

## Not done
- No real iPhone, Android or Safari/Firefox test; Chrome only, with emulated phone size and touch.
- No Lighthouse or Core Web Vitals measurement.
- No screen-reader pass, only the automated structure above.
- Hindi wording was written without a native reviewer.
