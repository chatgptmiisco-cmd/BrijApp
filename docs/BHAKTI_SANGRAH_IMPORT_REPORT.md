# Bhakti Sangrah — Supabase integration report (2026-12-10)

Project: BrijApp (`dptvnpbwbmyjwydqevyh`), confirmed equal to the app's `EXPO_PUBLIC_SUPABASE_URL`. Operations were limited to Bhakti Sangrah. No credentials were exposed.

## Data
| Item | Count |
|---|---|
| Compositions | 146 |
| With original prayer text (Wikisource, URL + revision recorded) | 30 (25 from Wikisource + 5 pipeline texts) |
| With meanings | 0 (not collected; nothing invented) |
| Unique compositions with audio files | 5 |
| Audio files uploaded and recorded | 93 (35.7 MB), all private drafts |
| Published compositions / audio | 0 / 0 |
| Missing | 116 prayer texts, all meanings, artwork, pronunciation/quality/licence sign-off |

Only 5 compositions have audio. The 93 files are variants (voice-only, musical, jaap loop; male/female/human-processed). eSpeak output and rejected files were excluded from the import.

## Supabase (applied)
- Migration `20261212000000_bhakti_sangrah` applied (additive: 6 tables, 2 functions, 2 triggers, 5 policies, 3 buckets) and recorded with `migration repair`. The 4 unrelated pending migrations were NOT pushed.
- Imported: 146 compositions, 16 categories, 24 deities, 93 audio rows, 1 preview-key hash.
- Idempotency: the three import files were run twice; counts unchanged (146 / 93 / 1).
- Storage: `bhakti-audio-drafts` (private) holds 93 objects; the public and artwork buckets are empty.
- Integrity: 0 rows without file, 0 files without row, 0 duplicate (composition, sha256), 0 orphans, 0 non-draft audio.
- Access checks (publishable key): without the preview key, compositions and audio return `[]`, the draft public URL and direct fetch return 400, and signing a URL returns 404. With the preview key, 146 compositions are visible and a signed URL fetched the real MP3 (262,731 bytes, audio/mpeg). Publishing is blocked at database level unless text is verified and the audio has passed review.

## App
Gallery, detail and basic play/pause use expo-audio and read Supabase only: `apps/mobile/src/features/bhakti/` (`bhakti-api.ts`, `bhakti-logic.ts`, `BhaktiGalleryScreen.tsx`, `BhaktiDetailScreen.tsx`), routes `apps/mobile/src/app/bhakti/`, entry row in `HomeScreen.tsx`, strings in the four i18n files. Drafts need the dev-only `EXPO_PUBLIC_BHAKTI_PREVIEW_KEY`.
Checks: `tsc --noEmit` clean, eslint clean on touched folders, 337/337 unit tests pass. NOT RUN: emulator or device rendering and playback, per instructions. Data binding is verified through the REST calls above, not on a screen.

## Cleanup (nothing deleted; moved to `data/bhakti-sangrah/_archive/`)
- Removed from the app: `BhaktiAudioPoc.tsx`, `repetition-counter.ts` (+test) and the Diagnostics mount (Automatic Jaap experiment).
- Archived: `dev_throttle_server.py`; docs PHASE1, PHASE1B, PHASE1C.
- Kept: audio pipeline scripts (`run_tiny_tts.py`, `run_kokoro.py`, `run_indic_parler.py`, `assemble.py`, etc.), `audio-poc/` recordings and licence evidence, the catalogue and text data. These are source evidence and reusable work.
- Not changed: no npm dependencies had been added for this feature. `docs/bhakti-sangrah/` proposals were left in place (uncertain: not reviewed in this pass). `docs/CONTENT_ASSET_REGISTER.md` and `DEVELOPMENT_PROGRESS.md` still mention the archived docs by name.
- Daily Naam Jaap, voice recording, Jaap counting and Mera Bhajan were not touched.

## Pending
More prayer texts, meanings and Gujarati/Hindi title review; artwork; pronunciation and licence review before anything is published; device testing; production deployment.

---
# Content collection round (2026-12-11)

| Metric | Before | After |
|---|---|---|
| Compositions | 146 | 146 |
| With original prayer text (all unverified drafts) | 30 | 63 |
| With transliteration (IAST, generated mechanically from the text) | 0 | 63 |
| Meanings en / hi / gu (original, unreviewed) | 0 | 33 / 33 / 33 |
| Unique compositions with an actual audio file | 5 | 9 |
| Audio rows = files in private bucket | 93 | 97 |
| Compositions with artwork | 0 | 99 (16 shared deity images) |
| Storage (3 Bhakti buckets) | 35.7 MB | 45.8 MB |
| Published | 0 | 0 |

New audio (CC0 / public-domain dedication, private drafts, not reviewed): om-chanting, guru-brahma-guru-vishnu, shiv-tandav-stotram, santoshi-mata-aarti. The other 5 compositions with audio are the earlier drafts (many variants each).
Artwork: 13 public-domain paintings (Ravi Varma etc.) and 3 CC BY-SA photos/prints (shrinathji, yamuna, tulsi); credit stored in `bhakti_deities.artwork_credit` (migration `20261213000000`, additive) and shown on the detail screen. Weak matches: yamuna (sculpture photo), tulsi (plant photo), parvati (family print shared with shiva/ganesha). No artwork for banke_bihari, jagannath, khatu_shyam, vishnu, gayatri, surya, shani (no clearly licensed image found).

Texts were included only when the source page allowed reuse or the page made no claim; sources that forbid reuse or AI/scripted ingestion (sanskritdocuments.org, shlokam.org, bharatdiscovery.org, bhaktibharat.com, drikpanchang.com) were not used. 83 compositions remain without text; the specific reason for each is in `data/bhakti-sangrah/content-blockers.json`. Notable: Hanuman Chalisa, Om Jai Jagdish Hare, Aarti Kunj Bihari, Shiv Chalisa and the other chalisas/aartis have no openly reusable source found; long Vedic suktas could not be retrieved in full. Pending for all text: scholar verification, native-speaker review of meanings, and Gujarati checks.
Audio still pending (no licensed recording): hanuman-chalisa, om-jai-jagdish-hare, aarti-kunj-bihari-ki, vakratunda-mahakaya, saraswati-vandana, asato-ma-sadgamaya, sarve-bhavantu-sukhinah, shanti-path, shri-krishna-sharanam-mama, radha-kripa-kataksha-stotra, shri-ram-jai-ram-jai-jai-ram, madhurashtakam.
Checks: tsc, eslint and 337 unit tests pass; anonymous reads of bhakti tables return nothing; artwork bucket is public (200), draft audio bucket is private; 0 audio rows without a file. Scripts: `supabase-import/build_content.py`, `upload_cli.py`.
Cleanup: stale Phase-doc references fixed in CONTENT_ASSET_REGISTER.md and DEVELOPMENT_PROGRESS.md; `docs/bhakti-sangrah/AGENTS_AMENDMENT_PROPOSAL.md` (R2/offline proposal) archived; the contributor release draft and recording workflow kept as rights tooling.

---
# Content collection round 2 (2026-12-11, from old printed editions and open transcriptions)

| Metric (of 146) | After round 1 | After round 2 |
|---|---|---|
| Prayer texts (unverified drafts) | 63 | 88 |
| Transliteration (IAST, machine-generated from the text) | 63 | 88 |
| Meanings Hindi / English / Gujarati (original, unreviewed) | 33 / 33 / 33 | 88 / 88 / 88 |
| Unique compositions with an actual audio file | 9 | 9 |
| Audio rows = files in private bucket | 97 | 97 |
| Compositions with artwork (22 deity images) | 99 | 124 |
| Published | 0 | 0 |
Storage 46.6 MB (97 draft audio, 22 artwork). Integrity: 0 rows without a file; anonymous reads return nothing; content import run twice with identical counts.

New texts (25) and their evidence (full per-item records in `texts-batch/result-r2-*.json`; DB column `text_source_refs` holds URL, edition, rights basis, verification):
- From a 1913 Digital Library of India scan (Sanatandharmbhajanmala, Bombay): om-jai-jagdish-hare (a short 1913 variant, printed without "Om"/"Swami"; first stanza reads "धावें", likely "ध्यावें", kept as printed), om-jai-shiv-omkara, durga-aarti. AI-proofread against the page scan, not human-verified.
- Hanuman Chalisa: from an undated Gujarati-script DLI chapbook (Ahmedabad, possibly 1918), read from page images; a distinct recension; several letters flagged for human check (see item notes). Work by Tulsidas (d.1623).
- From the 1925 Ramcharitmanas (hi.wikisource scan, AI-proofread): gauri-stuti, ram-aarti (Ramayan ji), shri-ramchandra-kripalu (Vinay Patrika 45); sundarkand-path is the complete kanda (~317 stanzas) with only spot proofreading.
- From Sanskrit Wikisource (CC BY-SA transcriptions of ancient texts; no accent marks): rudram-namakam (all 11 anuvakas), narayana-suktam, medha-suktam, devi-suktam (Rigveda 10.125), om-namo-bhagavate-vasudevaya, om-namo-narayanaya, tvameva-mata, vishnu-stuti-shuklambaradharam, shiv-gayatri (Rudra Gayatri), kartikeya-mantra (Shanmukha Gayatri: a choice for a generic id), surya-mantra (Aditya Gayatri), saraswati-mantra (Rigveda 1.3.10-12), ram-gayatri, hanuman-gayatri.
- From a 1905 Gita edition and the 1912 Brihat Stotra Ratnakara (proofread against scan): gita-dhyanam, vasudevasutam-devam, tulsi-pranam-mantra (the closing verse of the Pundarika Tulasi Stotra; confirm it is the verse intended).
- Catalogue note: `lingashtakam` and `brahma-murari-surarchita-lingam` hold the same text (duplicate entries).

Still without text (58): the exact reason for each is in `content-blockers.json`. Main groups: chalisas and most aartis (no dated pre-1930 print found in ~31 old collections searched; many are 20th-century), disputed-authorship Hanuman works (Bajrang Baan, Hanuman Ashtak), generic naam/dhun/braj-ras placeholder entries with no single documented text, mahishasura-mardini-stotram (age/authorship unestablished), kali/lakshmi mantras (no old documented text), radhashtakam (ambiguous title: tell us the author or first line), damodarashtakam (the old print has only 7 of the usual 8 verses; not imported as incomplete), govardhanashtakam, radha-kripa-kataksha (only 1959+ editions).
Audio: no new recording passed the rights checks; 9 unique compositions have audio. The archive.org "Hari Om Sharan" CC0-marked bulk upload (would cover ~4-7 aarti/kirtan compositions) was NOT taken because the rights chain is unverified and the performer name matches a commercial singer; the Santoshi aarti accepted earlier has the same doubt and is annotated in the database (`rights_note`).
Artwork: all 22 deities now have a shared image except banke_bihari and the generic 'other' (no clearly licensed, correctly identified image found). Khatu Shyam is an idol photo (subject per uploader's description); Surya and Jagannath use CC BY-SA / CC BY images with credit shown.

---
# Final handover (2026-12-11)

**Counts (Supabase, 147 unique compositions after de-duplication; nothing published):** complete prayer texts 88; short naam-jaap units 13 (88+13 = 101 with text); transliterations 101 (IAST, machine-generated); meanings Hindi/English/Gujarati 101/101/101 (original, unreviewed); unique compositions with audio 9; audio files 97 (private drafts); artwork 125 compositions via 22 shared deity images; storage 46.6 MB (97 audio, 22 images). No audio row without a file, no orphan or duplicate rows, anonymous reads return nothing.
Catalogue changes: `lingashtakam` ← `brahma-murari-surarchita-lingam` and `radhe-radhe-naam-jaap` ← `radha-naam-jaap` merged (other titles kept as search aliases in `tags`; removed rows archived in `data/bhakti-sangrah/_archive/merged-compositions.json`); ambiguous `radhashtakam` replaced by three attributed compositions (Rupa Goswami from the 1903 Kavyamala Stava-mala print; Raghunatha Dasa and Krishnadas Kaviraj from CC0 1948/49 prints in Bengali script, shown as a mechanical Devanagari conversion; all AI-proofread against scans); new `tulasi-stotra-closing-verse` (Pundarika verse); `tulsi-pranam-mantra` now holds the owner-supplied verse with its source marked unverified; `kartikeya-mantra` retitled Shanmukha Gayatri (Kartikeya). New text this round: Hanuman Ashtak and Bajrang Baan (undated Gujarati chapbook, attribution disputed, wording differs from the usual text: needs human check).
Entry kinds (tag `kind:`): naam units show a "short repetition unit" note; generic collections (3 Braj ras entries) and the silent meditation show an explanatory note instead of "text missing".

**A. Collected and stored:** the above. Source evidence for every text is in `text_source_refs`/`text_review_status` and `data/bhakti-sangrah/texts-batch/result-*.json`; per-composition status in `data/bhakti-sangrah/content-status.json`.
**B. Genuinely unavailable from suitable sources (46 compositions without text; reasons in `content-blockers.json`):** chalisas (Shiv, Parvati, Vishnu, Ganesh, Gayatri, Shani, Kali, Sita, Radha, Krishna) and most aartis (no dated pre-1930 print found; many are 20th-century); damodarashtakam (old prints have only 7 of 8 verses; not imported); mahishasura-mardini-stotram, govardhanashtakam, radha-/krishna-kripa-kataksha, mere-to-giridhar-gopal, hanuman-aarti, raghupati-raghav-raja-ram, morning/evening-prayers; kali/lakshmi mantras; krishna-govind-hare-murari and jaya-radha-madhava (specific songs, lyrics not legally sourceable); 3 generic Braj ras entries and the silent meditation have no text by design.
**C. Needs original recordings or explicit permission:** 138 compositions have no audio; consolidated list in `data/bhakti-sangrah/audio-pending-for-owner.md`. No contributor or rights-holder has been contacted.
**D. Needs final human review:** all texts (scholar), all meanings (scholar / native speaker), Gujarati and Bengali-derived readings, transliterations, every recording (pronunciation, quality, rights incl. the Santoshi Mata aarti doubt), artwork subject/licence sign-off (Khatu Shyam is an idol photo).
**E. Pending testing and deployment:** emulator/device checks of the gallery and playback, production publication (nothing is published), and the other items you listed as out of scope.
Cleanup confirmed: the archived POC player and repetition counter are not in the app; no new dependencies or migrations beyond `20261213000000`; the one remaining `tsc` error is in the Braj Atlas feature (`features/atlas/PlaceDetail.tsx`), not in this work.
