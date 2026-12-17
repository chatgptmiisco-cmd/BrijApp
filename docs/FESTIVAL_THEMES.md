# Festival themes

Status: implemented, unit-tested (contrast, window logic), typechecked. NOT seen on a phone; the colours are not reviewed by a designer.

## What the user sees
Settings > Theme now has, besides "Match my phone":
- **Festival themes** (automatic): the festival theme during a festival, otherwise the phone's light/dark theme. The date is rechecked whenever the app returns to the foreground, so it starts and ends on time without a restart.
- A "Festival themes" section where any festival theme can be picked by hand at any time: Diwali, Holi, Raksha Bandhan, Janmashtami, Navratri, Dussehra, Ganesh Chaturthi, Makar Sankranti, Maha Shivratri, Ram Navami.

A hand-picked theme always wins over the automatic one. Diwali and Maha Shivratri are dark themes. Every festival theme passes the same WCAG AA contrast tests as the four base themes.

## Where things live
- Palettes: `packages/design-tokens/src/palettes.ts` (`FESTIVAL_THEME_IDS`, swatches in the same order as the base themes).
- Semantic colours: `themes.ts` (`lightTheme`, `darkTheme`); screens use only semantic roles, so a new theme needs no screen changes.
- Calendar: `festivals.ts`. `BUILT_IN_FESTIVAL_WINDOWS` is a list of `{theme, start, end}` (inclusive local dates). `sanitiseWindows()` drops malformed entries, `activeFestival()` / `nextFestival()` read the list.
- Names and descriptions: `settings.theme.<id>` and `<id>Description` in en/hi/gu/hinglish.

## Adding a festival
1. Add the id to `FESTIVAL_THEME_IDS` and a palette to `festivalPalettes` (palettes.ts).
2. Add it to the `festival` map in themes.ts (light or dark).
3. Add two i18n keys in all four languages.
4. Add its window(s) to the calendar. `npm test` checks contrast.

## For the admin console later
The app already takes the window list as data: `resolveTheme(choice, scheme, day, windows)`. The admin can publish `{theme, start, end}` rows (validated by `sanitiseWindows`); the app then passes them in place of the built-in list. NOT built yet: fetching and caching the remote list, and admin-defined brand-new palettes (today a new palette needs an app release because the names and colours ship in the app).

## Limits
- Built-in windows cover 2027 only (lunar dates move yearly). After that the automatic mode shows the normal theme until windows are updated, by release or admin.
- 2027 dates cross-checked against several published calendars; Holi, Janmashtami and Dussehra differ by a day between sources, so windows are generous. Confirm with the temple panchang.
- Festival-specific artwork (rangoli, diyas, home banners) is not included; this is colours only.
