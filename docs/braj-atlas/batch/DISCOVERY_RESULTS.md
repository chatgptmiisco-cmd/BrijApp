# Comprehensive heritage discovery: results (2026-12-10)

Internal. Nothing published. Production Supabase untouched. Emulator and devices not used. All HI/GU text is machine translation or transliteration awaiting review; all scripture summaries are "AI interpretation - awaiting Sanskrit expert review".

## Counts (from files on disk)

| Measure | Value |
|---|---|
| Source claims (Growse 1883 + Gaudiya guide, facts only) | 3,261 |
| Unmatched source names classified | 1,509 (no forced matches) |
| Resolved to existing canonical places or settlements | via 478 claim links to 168 targets |
| Documented places without coordinates (DOC-) | 1,103 (782 sacred types: temple 192, kund/sarovar 146, leela sthal 118, ghat 108, forest 83, hill 40, samadhi 39, ashram 31, pilgrimage stop 25; also 261 historical settlement names, 60 unresolved kept in the KB only) |
| New places with exact coordinates | 0 (none invented) |
| Evidence profiles after merge (location-confirmed) | 1,422 of 1,439 written; 17 held back and not counted |
| Citation audit | 3,350 citations, 0 missing, 0 drifted |
| Evidence profile levels (all places, counted once) | pilot 10, narration 110, spiritual+historical 53, spiritual 120, historical 104, short-only 1,035 |
| Narration scripts | 27 full, 70 short. **Audio assets generated: 0** |
| DOC profiles | 1,103 of 1,103: basic 920, spiritual 105, historical 62, spiritual+historical 16; 48 short narrations |
| Scripture records | 336: Bhagavata Skandha 10 ch. 1-47 = 97; Garga Samhita Khandas 1-10 = 239; 1,240 explicit place mentions; 180 later-tradition identifications (54 unique canonical match, 9 ambiguous, 117 none) |

## Definitions
See the "Coverage" section of `PROGRESS_REPORT.md`. Each place is counted once at its highest level. The 1,876 canonical places are group A; 1,360 of them are spiritual/heritage categories eligible for a basic profile and 516 are facilities by design. The earlier 1,464 figure was a union that included settlement and van points outside the 1,876.

## Sample newly discovered places (unedited EN short text)
- **DOC-0152 Narada-kunda** (Kamyavana, kund): "In Kamyavan, Narada-kunda is described as the place of worship of Narada... [vmp_2:11]."
- **DOC-0883 Setubandha-sarovara** (Kamyavana, kund): "Tradition holds that at the gopis' request Krishna, in the mood of Rama, had monkeys build a stone bridge... [vmp_2:15]."
- **DOC-0704 Nandisvara Hill** (Nandagrama, hill): "The Gaudiya parikrama guide relates that Mahadeva (Shiva) dwells in Braj in the form of Nandishwar Hill at Nandgaon [vmp_1:4]."
- **DOC-0175 Jiva Gosvami's cave** (Nanda-ghata, bhajan kutir): "...places the spot still called Jiva Goswami's cave... [vmp_3:42; vmp_3:43]."
- **DOC-0002 Akrura-ghata** (Akrura-gaon, ghat): "...four miles north of Mathura and one mile south of Vrindavan... [vmp_3:231]."
- **DOC-0516 Khelan Ban** (Mahaban, grove): "In 1883 Growse described Khelan Ban as a small grove between Mahaban town and the Raman Reti... [growse_4:401]."
- **DOC-0241 Mekh-ban** (Mat, grove): "Growse (1883) described Mekh-ban as a large straggling wood between Bhadravan and Bhandirvan [growse_1:185]."

## App integration
- Bundle: 3,063 places, including DOC places with `lat/lon = null`, `unloc: true`. They appear in search, group chips (new "Leela sthals" chip) and detail screens; they are excluded from the map layer and from "nearby".
- Production guard re-verified with `EXPO_PUBLIC_APP_ENV=production expo export`: no BRJ or DOC IDs in the output.
- Checks: tsc clean outside `features/bhajan` (another session), atlas tests 5/5, eslint clean.

## Gaps
- Not on a device: MapLibre labels, the new Leela chip and unlocated detail view are untested visually.
- 117 of 180 later-tradition identifications have no canonical match yet (review queue `scripture_place_links.csv`).
- Garga Khanda 5 ch. 23 and Vrindavana Khanda ch. 8 are missing from the Wikisource text; Bhagavata text is GRETIL (CC BY-NC-SA), so excerpts need a clearance before commercial use.
- Dutt's translation only to Book X ch. 6.
- No darshan timings: none from direct temple authorities.
- Padav sthals: 12 icons on the government map, 36 stated; none located. See `PENDING_WORK.md`.
