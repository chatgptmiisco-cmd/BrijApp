# UI reference analysis

Date: 2026-11-30. Source: the nine proposed screens the owner attached (listed below by content; the files are the session's attached images 52-60).

**How the numbers were obtained.** Colours were SAMPLED with Python Pillow from the reference pixels (7x7 averages at the stated spots) and are reliable to within a few RGB points, except where a spot landed on a gradient or artwork. Layout measurements (heights, radii, spacing) are ESTIMATES made by eye from the images, converted at roughly 887 px = 412 dp (about 0.46 dp per px). They are marked "~". No screenshot of the real app was available to compare against (see VISUAL_COMPARISON_REPORT.md).

All nine references are 1:2 to 1:2.2 portrait phone mock-ups (887x1774, 852x1847, 896x1755, 841x1870). They are AI-style design mock-ups: every hero and thumbnail is painted or photographic artwork that is not in the project.

## Measured palette (Vrindavan look)

| Role | Measured | Current Vrindavan token | Note |
| --- | --- | --- | --- |
| Page background | #FDF6EF (home, shravan, passport) | #FBF7EE | Reference is slightly pinker/warmer. Close enough; not changed. |
| Card surface | #FDF7F0 / #FEF7F1 | surface #E9DAC3 is darker (used for chips) | Reference cards are almost the page colour with a faint border. |
| Primary maroon (buttons) | #8C1F30 (passport "Add a place visit") | #8D303D | Reference is more saturated. Candidate change, see below. |
| Hero maroon | #5A141B to #73131E (gradient), #621F25 (parivar) | brand gradient | Deep maroon, darker at the left where text sits. |
| Rose tile | #F4E4E0 (seva, explore chips #F2E3E0) | primarySoft | Matches. |
| Beige tile | #F7EDE2 (parivar), #FCEBD5 (sankalp tile) | accentSoft | Matches. |
| Soft green (completed) | #EBEDDE | none | Only the Seva reference uses it (completed items, which the app does not have). |
| Selected-nav background | #FAE3E2 | primarySoft | Matches. |

Decision: the five themes are the owner's palette sheet and carry contrast tests, so no token was changed. If the owner wants the more saturated maroon, change Vrindavan primary from #8D303D to about #8C1F30 and re-run the contrast tests; text on it stays above 4.5:1.

## Typography seen

Headings are an elegant high-contrast serif (Cormorant-like), in dark maroon-brown, in titles ("Brij Shravan", "Mera Brij"), section titles ("Your Brij", "Continue listening") and the greeting ("Radhe Radhe", italic). Body and controls are a clean sans (Inter/Manrope-like). Numbers and chips are sans. Applied: serif display face for headings (Cormorant Garamond, Noto Serif Devanagari, Noto Serif Gujarati, SIL OFL), sans kept for body, buttons and figures. See DESIGN_SYSTEM.md.

## Per-screen analysis

Common frame in all nine: horizontal margin ~16 dp, header ~56 dp with a round (~44 dp) back or logo button and a round settings button, hero radius ~24 dp, card radius ~16-20 dp, thumbnails ~12 dp radius, primary button height ~52 dp full width, chips ~36 dp high pills, bottom bar ~72 dp with a raised round central button.

### 1. Home (two variants: 55 flat, 56 framed)
- Hierarchy: header (feather logo + serif wordmark, bell, settings) / hero (maroon card, Radha-Krishna painting on the right fading into maroon, serif italic "Radhe Radhe", gold divider, tagline, gold "Start Parikrama" button) / greeting row (sun icon, "Good Morning", sentence, faint temple silhouette) / Daily Naam Jap card (progress ring, bar, lotus art) / "Your Brij" 2x2 illustrated tiles + a wide Seva row.
- Required assets: Radha-Krishna hero painting (exists), temple silhouette, lotus, flute and peacock feather, tulsi mala, cows, path scenery for tiles.
- Current vs target: current has header, painting hero, state-driven Start/Continue, real journey/Sankalp cards, module tiles. Added now: serif headings and a time-of-day greeting row. Still different: painted tile artwork, gold CTA, hero blending fidelity, bell (not shown: there is no notification inbox).
- Uncertain: the exact blend mask of the painting into maroon; needs on-device iteration.

### 2. Shravan library (52)
- Hierarchy: header + subtitle / big player-style card on a painting (genre pill, serif title, subtitle, progress, shuffle/prev/play/next/repeat) / pills Playlist, Favourites, Listening history / Continue listening (thumbnail with play, progress, "7:10 of 14:22") / More from Brij list with durations and a three-dot menu.
- Differences and conflicts with the product specification: playlist, favourites, shuffle, repeat and recorded durations are NOT in the approved scope or not supported by the audio engine (stories are read aloud by the phone voice, no seek, no recorded length). Implemented instead: featured story card, region chips, search, compact rows, mini player, history. "Continue listening" is not offered because text-to-speech cannot resume from a position.

### 3. Shravan story / player (53)
- Hierarchy: large painting cover with "Audio Story" pill / white card with region, serif title, one line, progress with times, controls (repeat, previous, play, next, speed 1.0x), action row (Download, Share, Sleep timer, Add to playlist) / tabs About, Transcript, Related / place thumbnail with region, duration, category / "More from Govardhan".
- Differences: seek, speed, sleep timer, playlists and download are unsupported (no recorded audio). Implemented: cover art, title, region, language chips, listen/stop, elapsed time (not a fake total), transcript on request. Related stories and a Share action are possible later.

### 4. Passport place list (54) and 5. Passport dashboard (57)
- Hierarchy (dashboard): header / cover banner (passport book, painting) / stats strip (places visited "5 of 18", journeys, completion %) / "My Yatra progress" step track (visited, current, locked) / "Places by Region" photo cards with progress bars / quote banner / full-width "+ Add a place visit". (List): cover banner, progress bar, region chips, place rows with Visited / Not visited pills and Story / Audio chips.
- Differences: the "locked regions in sequence" track conflicts with the business rule that no sequence is required, so it is not implemented. Counts, percentages and the journey count must come from real records, not the mock numbers. Implemented: cover with real counts, region collections with progress, place list with filters through collections, stamps, add visit. Not yet: stats strip with journeys and completion %, quote banner, region chips on a single list, Story/Audio chips per place.

### 6. Parivar (58)
- Hierarchy: header + subtitle / painting hero / three tiles (My Community, Events, My Seva) / "My Parivar" rows with member counts and Joined/Join / "Community Updates" event row.
- Differences: member counts are fabricated in the mock-up and are NOT shown. "Community Updates" is shown as upcoming events. A My Seva tile inside Parivar duplicates the Seva module; not added.

### 7. Seva (59)
- Hierarchy: header with feather logo / painting hero ("Seva hi Brij Bhakti hai") / four category tiles (Safai, Vriksh, Tirth, Brij Seva) / My Seva with Active (2) / Completed (5) tabs, progress bars and a completed card.
- Differences: progress percentages, "completed" items and counts are fabricated and are NOT shown; the app has only "interested" choices on this phone. Categories do not exist in the data (campaign type is volunteer or goods). Implemented: hero, four tiles (Volunteer, Goods, Organisations, My Seva), opportunity cards.

### 8. Explore (60)
- Hierarchy: painted header with serif title / search with a filter button / six category icons (Places, Stories, Routes, Groups, Events, Seva) / featured route banner with a Govardhan photograph ("21 km") / "Sacred Places Near You" rows with distance and one-line description, heart button.
- Differences: the route length and distances must not be shown as facts (no surveyed routes; no coordinates), the heart/favourite is out of scope. Not yet implemented in this round (Explore keeps its previous layout).

### Screens in the brief without a reference image
Yatra setup/recording, journey history/details, Sankalp and Naam Jap, Profile and Settings: no new target was attached for these in this set; earlier proposals exist and were not re-applied here.

## Uncertainties that need device verification
Hero blend masks; serif sizes in Hindi and Gujarati at large text; contrast of white text over the painting; tile artwork crop; bottom-bar proportions on small phones.
