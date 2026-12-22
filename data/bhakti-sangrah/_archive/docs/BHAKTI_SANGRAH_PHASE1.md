# Bhakti Sangrah (भक्ति संग्रह / ભક્તિ સંગ્રહ) — Phase 1 report

Date: 2026-12-10. Scope: audit, catalogue, audio sourcing and licensing, design, costs. **No app code was changed. No database change was applied.**
Files: `data/bhakti-sangrah/catalogue.json` (+ `build_catalogue.py`), `data/bhakti-sangrah/audio-inventory.json`, `supabase/proposed/20261212000000_bhakti_sangrah_catalogue.sql` (proposal only).

## 0. Status in one paragraph
Catalogue: 146 draft entries, all 72 titles you listed are present. Audio: **0 items approved for production.** 6 candidates found with a usable licence (plus 1 on hold); none has had a pronunciation review, none was played on a device. Four files were downloaded and their SHA-1 matched the published value (integrity only, not "playback proof"). **Device playback proof was NOT possible** in this session (no phone, no built dev client, no ffmpeg; an AVD "Medium_Phone" exists but the app needs a native build I did not run). The 100-composition catalogue is a list of names, not of playable content.

## 1. Architecture findings (inspected, not assumed)
- Expo SDK 58, React Native 0.88, expo-router (routes thin in `src/app`, logic in `src/features/*`), zustand stores, expo-sqlite local DB, Supabase backend, i18n in four languages (hi/en/hinglish/gu) in `src/i18n/resources`, themes in `packages/design-tokens`.
- **Daily Naam Jap** (`features/sankalp/JapCounter.tsx`, `jap-sound*.ts`, `JapSoundControls.tsx`): one tap = one count; a tap plays the name once from the person's own recording (`expo-audio`, file under `japsounds/<owner>/<name>.m4a`) or phone TTS (`expo-speech`); settings in `local_preferences`. Counting is independent of sound. Per-name players are cached. A tap restarts the clip (`seekTo(0)`), so rapid taps already do not overlap. This is the integration point: add a third source `library` beside `voice` and `phone` (plus the existing sound-off toggle = Silent Jaap). There is **no Automatic Jaap mode today**; it would be new behaviour and must count completed playbacks (`didJustFinish`), never elapsed time.
- **Playback**: `features/shravan/playback-store.ts` is an app-wide service for text-to-speech stories (no audio files). `expo-audio ~58.0.12` supports `shouldPlayInBackground`, `setActiveForLockScreen`, `updateLockScreenMetadata`, `setPlaybackRate`, `didJustFinish`, interruption modes. It has **no queue/shuffle/repeat**: those are app-side. Android needs lock-screen activation or background audio stops after ~3 min (library doc note). No new audio dependency is needed; do not add react-native-track-player unless device tests fail.
- Native modules are loaded through `core/native/optional-modules.ts` (guarded). Reuse it.
- **Backend**: Supabase migrations; `public.routes/route_versions` pattern (public read of published); private `bhajans` bucket with per-user folder policies. No public catalogue bucket exists yet.
- **Admin**: none. `AGENTS.md` says the admin portal is out of scope. Requirement 9 (admin) is therefore a **blocker needing your decision**. Interim: content loaded by reviewed SQL/script with the DB publish gate below. `features/content/ContentManager.tsx` only edits this phone's own library and is not an admin tool.
- **Scope rule**: AGENTS.md lists six modules and bars new features without owner approval. I treat your message as that approval for this feature; please confirm so the docs can be updated. Do-not-touch areas respected: Mera Bhajan untouched; Naam Jap untouched.
- Mera Bhajan, Naam Jap and the preview/production flag (`previewFeaturesEnabled()`) matter: production must show only **published and verified** audio; the existing rule "no preview labels in designs" applies.

## 2. Catalogue
146 entries across 16 categories and 24 deity/tradition keys (Braj/Radha-Krishna 40+). Every entry: `status: draft`, `audioStatus: none`, **no prayer text**. Honest limits:
- Prayer text, transliteration and meaning are `null`. Sanskrit/Hindi text must come from an authoritative edition (e.g. Gita Press) and be reviewed by a scholar; I will not type it from memory.
- `sourceStatus` records confidence: scripture / attributed / traditional / disputed / to_verify. Several attributions are only traditional (e.g. Bajrang Baan, Mahishasura Mardini, Krishnashtakam). **None is verified against a primary edition yet.**
- Hindi and Gujarati titles were written by me and are unreviewed (`translationReview`). Hinglish titles are not filled.
- `jaapSingleClipNeeded` marks entries that are plausible tap-jaap mantras. It is a need, not a fact: a composition becomes jaap-selectable only when a verified single-repetition clip exists.

## 3. Audio sourcing report
Method: Wikimedia Commons API (licence metadata, author, sha1), Internet Archive metadata API (licenseurl, uploader, files, sha1). Search engines found nothing useful. Verified 2026-12-10. Full evidence in `audio-inventory.json`.

| Finding | Result |
| --- | --- |
| Clean-licence candidates | Gayatri mantra (CC0, 21 s), Om (CC0, 1.3 s), Hare Krishna mantra kirtan (PD dedication, creator-uploaded, 7:22), 3 CC BY 4.0 kirtans by Sri Raman Bihari Das Babaji (Radha Ballabha, Jaya Radha Madhava, Maha Mantra Raginis; Braj tradition) |
| On hold | Guru Stotram (Swami Atmananda; dedication by a possibly different uploader) |
| Rejected | Hari Om Sharan aarti files: "CC0" label put by an anonymous uploader on a commercial artist's recordings; the Jaipur Radha Govind aarti ("public domain mark" is not a licence); all NC/ND items |
| Deferred (legal call) | CC BY-SA, Free Art Licence, GFDL items (copyleft; trimming makes an adaptation) |

Reality check: **public or free recordings cover roughly 5-10 of 146 compositions**, mostly as long live kirtans, not clean one-repetition clips. Hanuman Chalisa, Aartis, Ashtakams, Sahasranama, etc. had **no** legally usable recording found. Reaching 100+ playable items requires originals:
1. Commission recordings from a temple/vocalist with a written work-for-hire or licence (best for authenticity, and for Braj voices). Recommended for the Braj collection.
2. Synthesised voice: only after the owner picks a tool whose terms allow production distribution, and Sanskrit/Hindi pronunciation is reviewed per file. Quality for Sanskrit is uneven; this is a cost/authenticity decision for the owner. I have not generated or tested any.

Rules built into the proposed schema: licence URL, redistribution, offline and modification flags, verification date and reviewer are mandatory to publish (`published_needs_verification` constraint).

## 4. Proposed architecture
- **Catalogue**: tables `bhakti_compositions` and `bhakti_audio_variants` (SQL in `supabase/proposed/`, not applied), public-read only when `published`. Client fetches a versioned catalogue JSON/query, caches it in SQLite, so new content needs no app release.
- **Delivery**: static audio in a public CDN-backed bucket, 64 kbps mono AAC/MP3 for chant (about 0.5 MB/min), short clips as small files. Not bundled in the binary. The app streams, or downloads on request to the app document folder with SHA-256 validation, progress, cancel, retry (`expo-file-system`). Cache validated by `sha256` from the catalogue.
- **Player**: one app-wide audio service (extend the Shravan service pattern), queue/shuffle/repeat/sleep timer in app code, `setActiveForLockScreen` for lock screen, one active "audio owner" lock shared with Naam Jap so they never overlap.
- **Naam Jap**: add source `library`; manual taps use the existing restart-on-tap behaviour; Automatic Jaap counts `didJustFinish` events of the single-repetition clip; the tap counter and completed-repetition counter are stored as separate fields; listening to a chalisa never writes to the jap tables.
- **Search**: store a normalised key per entry (hi/gu/en/hinglish) with a small transliteration map (gayatri/gaytri/गायत्री/ગાયત્રી) in SQLite, not a server call.
- **i18n**: UI strings in all four languages from the start (per AGENTS.md); prayer text in its original script, translations separate.

## 5. Cost estimates (ASSUMPTIONS, not quotes: verify current vendor prices)
Assumptions: 300 tracks × ~4 MB at 64 kbps ≈ 1.2 GB stored; each MAU streams 20 listens/month at ~4 MB, 40% of plays served from offline/cache → ~48 MB/MAU/month egress.

| MAU | Egress / month | Supabase Storage (Pro $25 incl. 250 GB egress, ~$0.09/GB over; assumed) | Cloudflare R2 (~$0.015/GB-month stored, $0 egress; assumed) |
| --- | --- | --- | --- |
| 1,000 | ~48 GB | $25 (included) | ~$0.02 |
| 10,000 | ~480 GB | ~$46 | ~$0.02 |
| 100,000 | ~4.8 TB | ~$435 | ~$0.02 plus request fees, within free tier |

Storage at 1,000 tracks (~4 GB) stays negligible either way. Egress is the real cost driver; zero-egress object storage is the safe choice for a free service. Introducing a new vendor requires owner approval (AGENTS.md). No per-listen cost exists once audio is static. Recording/commissioning costs are not estimated here (need quotes).

## 6. Blockers and decisions needed from the owner
1. **Audio supply**: free sources cover about 5-10 compositions. Choose commissioned recordings, a synthesis tool (with terms review), or both.
2. **Rights-chain confirmation** (written) for the Babaji kirtans (Sri Radhey Seva Trust), the Hare Krishna kirtan (Ravanari) and the Guru Stotram (Vedanta mission uploader).
3. **Pronunciation reviewer** (Sanskrit/Hindi/Braj) for every file, and a text editor for prayer text. No one is assigned.
4. **Admin tooling**: no admin portal exists and it is out of scope in AGENTS.md. Confirm interim approach or approve an admin module.
5. **Hosting vendor** for audio (above) and approval to add the migration after review.
6. **Legal** call on copyleft licences (BY-SA/FAL).
7. **Devices**: playback, lock screen, interruptions and low-RAM tests need a physical Android phone (and an iPhone) with a development build. NOT RUN.
8. Confirm the feature name and that AGENTS.md scope may be extended.

## 7. NOT RUN / not claimed
Device playback, lock-screen, interruptions, offline downloads, search, theme checks, build checks (`typecheck/lint/test` were not run since no app code changed), iOS anything, pronunciation review, text verification, translation review.
