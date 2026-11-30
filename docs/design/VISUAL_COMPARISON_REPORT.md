# Visual comparison report

Date: 2026-11-30.

**Status: NOT DONE. No visual verification has been performed.**

The brief asks for a side-by-side comparison of each implemented screen against its reference using actual screenshots. That was not possible: the environment used to build this app has no Android device, emulator or simulator, no `adb` screenshot access to the owner's phone, and no way to launch the app visually. Nothing in `implementation-screenshots/` has been captured, and no claim of closeness to the references is made.

| Screen | Reference | Screenshot | Comparison | Notes |
| --- | --- | --- | --- | --- |
| Home | refs 55, 56 | none | not done | Serif headings and a greeting row were added; painted tile artwork, gold CTA and hero blend still differ |
| Shravan library | ref 52 | none | not done | Different by design: no playlist, favourites, shuffle, repeat or recorded durations |
| Shravan story/player | ref 53 | none | not done | No seek, speed, sleep timer or download (read-aloud engine) |
| Passport | refs 54, 57 | none | not done | No locked sequence, no fabricated stats |
| Parivar | ref 58 | none | not done | No member counts |
| Seva | ref 59 | none | not done | No progress or completed items |
| Explore | ref 60 | none | not done | Not re-laid out in this round |

## How the owner can produce the evidence
Build the development client, run `npx expo start --dev-client --clear`, open each screen and take phone screenshots (power + volume-down), or run `adb exec-out screencap -p > file.png`. Save them in `docs/design/implementation-screenshots/` named after the screen and compare with the references at the same width (about 412 dp). Send them back and the deviations can be corrected one screen at a time.

## Known deviations that do not need a screenshot to state
- The reference heroes and thumbnails are painted or photographic; the app has only one painting and vector illustrations until artwork is generated or licensed.
- The reference fonts are close to Cormorant Garamond headings with a sans body; the same pairing is now in the app, but sizes and weights are untuned.
