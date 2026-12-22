# Bhakti Sangrah — Phase 1B report (audio acquisition and generation)

Date: 2026-12-10. Everything below is measured or explicitly marked NOT RUN / NOT TESTED / BLOCKED.

## 0. Bottom line
- I produced **35 real, playable MP3 samples** (5 compositions × male/female, voice-only/musical, plus tap clips and 11× continuous) and a **local comparison player**. I could **not listen to them**: I cannot judge sound by ear. **They come from eSpeak-NG, a formant synthesiser, and I expect them to sound robotic.** Treat them as a baseline and a pipeline test, not as candidates. I recommend you listen and reject them if they are not devotional enough; that is the point of the comparison.
- The **good open model (Indic Parler-TTS, Apache-2.0, supports Hindi, Gujarati and Sanskrit) is gated** on Hugging Face and needs your account to accept terms. A script is ready (`run_indic_parler.py`), **NOT RUN**.
- Every other open Hindi voice I checked is **non-commercial or unverifiable**, so it is excluded.
- **Authentic Braj devotional audio will need human recordings.** The pipeline, release form and review workflow for that are drafted.
- **Device playback: NOT demonstrated.** An Android emulator was running but its system server had crashed ("DeadSystemException", blank screen). The dev POC screen is built, type-checks and its logic is unit-tested; it has not run on any device. Manual test instructions are in section 8.
- Environment warning: your **C: drive is 100% full (≈89 MB free)**. It blocked a model download and can break builds. Free space before the next build.

## 1. Deliverable status
| # | Deliverable | Status | Evidence / where |
|---|---|---|---|
| 1 | Updated 146-entry catalogue | **Completed** (as a draft) | `data/bhakti-sangrah/catalogue.json`: 5 texts merged, 20 priority entries carry an acquisition plan. All verification flags false. |
| 2 | Verified original texts, 5 POC compositions | **Partially completed** | `audio-pipeline/texts.json`: texts cross-checked against Sanskrit Wikisource pages (URLs inside). **Not scholar-verified; not checked against a printed edition.** Hindi/English/Gujarati meanings: NOT started. |
| 3 | Generated devotional audio samples | **Partially completed** | 35 eSpeak-NG MP3s (8.7 MB), `data/bhakti-sangrah/audio-poc/<composition>/espeak-ng-hi/<voice>/`. Quality unreviewed. Indic Parler-TTS: BLOCKED. |
| 4 | Organised files | **Completed** | `audio-poc/manifest.json` (sha256, duration, LUFS, peak, parameters, flags). |
| 5 | Local HTML comparison player | **Completed (not browser-tested by me)** | `audio-poc/index.html`: composition picker, filters (human/AI, male/female, voice-only/music, jaap, continuous), parameters, licence and review flags, replay, 1-5/pronunciation/keep-reject feedback saved locally and exportable. Open it in Chrome. I generated it and checked the embedded JSON, but did not click through it in a browser. |
| 6 | Male and female samples | **Completed** (eSpeak only) | |
| 7 | Voice-only and musical variants | **Completed** (eSpeak + procedural tanpura/manjira) | |
| 8 | Technology comparison | **Completed** (section 2) | most items NOT TESTED because gated/blocked |
| 9 | Quality evaluation | **Partially completed** | objective measurements only (section 3); ASR check NOT RUN (disk full); human review NOT done |
| 10 | Licensing inventory | **Completed** (continues) | `audio-inventory.json` + section 4 |
| 11 | Human recording workflow | **Completed (draft)** | `docs/bhakti-sangrah/HUMAN_RECORDING_WORKFLOW.md` |
| 12 | Contributor instructions | **Completed (draft)** | same file, section 2-3 |
| 13 | Consent/release draft | **Completed (draft, needs a lawyer)** | `CONTRIBUTOR_RELEASE_DRAFT.md` |
| 14 | 20-composition plan | **Completed** | section 5 and `productionTarget20` in the catalogue |
| 15 | R2 cost comparison | **Completed** (assumption-based) | section 6 |
| 16 | Dev-only playback POC | **Partially completed** | `apps/mobile/src/features/bhakti/` mounted in Diagnostics. `tsc` clean, eslint clean, 4 new tests + full suite 319/319 pass. **Not run on any device.** |
| 17 | Android/iOS manual test instructions | **Completed** | section 8 |
| 18 | AGENTS.md amendment | **Completed (proposal, not applied)** | `docs/bhakti-sangrah/AGENTS_AMENDMENT_PROPOSAL.md` |
| 19 | Blockers | **Completed** | section 9 |
| 20 | Phase 2 recommendations | **Completed** | section 10 |

## 2. Technology comparison (verified 2026-12-10 from Hugging Face API metadata and model cards)
| Technology | Licence (model) | Access | Languages | Result |
|---|---|---|---|---|
| **eSpeak-NG** (via espeakng-loader) | Engine GPL-3.0; synthesised speech is not restricted by the engine licence as far as I know (lawyer to confirm) | Free, local | Hindi, Gujarati voices exist; **no Sanskrit dictionary** in the build (Hindi voice reads Devanagari Sanskrit approximately) | **TESTED.** Fast, runs anywhere. Expected robotic (formant). Not Vedic. Baseline only. |
| **Indic Parler-TTS** (ai4bharat) | Apache-2.0 | **Gated (needs HF account + terms)**, 401 without it | hi, gu, sa and 15 more (per HF metadata) | **BLOCKED, script prepared.** Needs ~4 GB disk; CPU speed NOT TESTED. Its training-data licence chain must be read from the model card after access. Likely the best open option. |
| IndicF5 (ai4bharat) | MIT | Gated | Not Sanskrit in HF metadata; hi, gu, etc. | BLOCKED. Zero-shot needs a reference voice: **cloning risk**, only with a consenting speaker. |
| SPRINGLab F5-Hindi | CC-BY-4.0 | Open | hi | NOT TESTED: needs reference audio (same cloning/consent issue); we have no consented reference speaker. |
| Piper Hindi voices (pratham, priyamvada) | Dataset **CC BY-NC-SA 4.0** | Open | hi | **REJECTED** (non-commercial). |
| Piper Hindi "rohan" | IIT Madras IndicTTS licence | Open | hi | **BLOCKED:** licence PDF could not be fetched, so commercial use is unverified. |
| Meta MMS-TTS (hin, guj) | CC-BY-NC-4.0 | Open | | **REJECTED** (non-commercial). Sanskrit model returned 401. |
| Coqui XTTS-v2 | "other" (Coqui Public Model Licence, non-commercial to my knowledge, not re-read) | Open | no Hindi/Sanskrit in its sample set | Not pursued. |
| Kokoro-82M | Apache-2.0 | Open | English only | Not suitable. |
| Community Sanskrit TTS models (several, 0 downloads) | unknown | | sa | Unvetted; not used. |
| Open singing/chant models | none identified and vetted | | | NOT FOUND. |
| Suno | paid; terms not read | needs owner approval | | NOT TESTED, not contacted (you said approval first). |
| FFmpeg (local) | GPL build used as a tool | local | | **TESTED:** trimming, filters, loudnorm, mp3, mixing all work. |
| Procedural tanpura + manjira (my own numpy synthesis) | Original, ours | local | | **TESTED:** a simple drone and metal clicks. Real instrument samples (properly licensed) would be better; none sourced. |

Rule respected: no famous singer's voice was imitated or cloned; no cloning was done at all.

## 3. Quality evaluation of what exists
Objective (measured with ffmpeg on the final MP3s): loudness −19.5…−16.0 LUFS (target −16; the shortest clips land lower because loudnorm needs more audio), true peak max −1.34 dB (no clipping), no file empty, durations as expected (single-repetition clips: Radhe Radhe 1.2 s, Om Namah Shivaya 1.5 s, Gayatri 7.9 s, Hare Krishna 7.9 s, Mahamrityunjaya 9.0 s). Tanpura pitch is tuned to each voice's measured median pitch.
**Not measured / not known:** naturalness, correct words, pronunciation, rhythm, devotional feel, music balance, seamless looping at the joins, repetition errors. Automatic speech recognition was planned (Whisper) but **NOT RUN** because the drive is full; it would test intelligibility only and not replace review. Expect problems with the eSpeak output: monotone "chant" rendered by flat pitch is not Vedic svara. **Do not present any of these as authentic chanting.**
Mastering test on a real human CC0 recording (Gayatri, Rameshvar): raised from −26.1 to −16.6 LUFS with true peak −1.6 dB using noise reduction, EQ and compression (`audio-poc/mastering-demo/`, before/after). Whether the noise reduction sounds good is for your ears. This suggests that quiet phone recordings can be levelled with free tools; it does not prove they can be made "professional".

## 4. Licensing inventory (updated)
See `audio-inventory.json`. New this round: Rameshvar's **CC0 Gayatri** (best Gayatri candidate; sha1 matched Commons); Commons category walk (7 categories, 20 files) found nothing else clean for our compositions; a broader keyword sweep was mostly noise and was rate-limited (HTTP 429), so coverage is partial. Reusable-today list: Gayatri (CC0 ×2), Om (CC0), Hare Krishna kirtan (PD, creator confirmation needed), 3 CC-BY Braj kirtans (confirmation needed). Copyleft items (CC BY-SA, FAL): **legal review**: adapting (trim/loop/master/mix) forces the same licence on the derived file. Rejected: Hari Om Sharan relays, Jaipur aarti PD-mark, NC/ND. Categories: verified reusable = none fully (every item still needs review); requiring contributor permission = Babaji, Ravanari, Swami Atmananda items; legal review = BY-SA/FAL; rejected = above.

## 5. 20-composition acquisition plan
Honest summary: **free/generated audio will not make the 20 authentic.** Recommended mix: 17-18 human recordings (priority: Radhe Radhe, Aarti Kunj Bihari, Madhurashtakam, Radha Kripa Kataksha from a Braj temple/singer; Vedic items from a Vedic reciter; Hanuman Chalisa, Om Jai Jagdish, Shiv Tandav from singers), 1 existing CC0 (Om clip) and Gayatri (CC0, after review), and reviewed synthesis only for short plain-recitation shlokas (Vakratunda, Asato Ma, Sarve Bhavantu) if Indic Parler-TTS passes your ears and a reviewer. Per-item approach and reason: `productionTarget20` in the catalogue (rank 1–20).

## 6. Hosting cost (assumptions, official figures verified 2026-12-10)
Sources: Cloudflare R2 pricing page (modified 2026-12-08), R2 public-bucket page, Supabase pricing page. **Prices change; re-check before committing.**
Cloudflare R2 Standard: **$0.0185/GB-month** for subscriptions on/after 2027-01-01 (current $0.015 until the change); Class A $4.50/M, Class B $0.36/M; free tier 10 GB-month, 1 M Class A, 10 M Class B per month; **egress free**. `r2.dev` is **non-production and rate-limited**: production needs a **custom domain on Cloudflare** (a zone in your Cloudflare account; domain cost extra). Range GETs: the page does not say explicitly; I treat them as Class B. Whether CDN cache hits reduce Class B: **not documented in what I read**, so costs below take no credit for caching.
Supabase (Pro $25/mo): 100 GB storage ($0.0213/GB over), 250 GB egress ($0.09/GB over), 250 GB cached egress ($0.03/GB over). How a download is classified as cached is **not documented in the pages I read**, so I show both bounds.
Assumptions: library 300 tracks × 3.8 MB (64 kbps, 8 min) = ~1.2 GB (1,000 tracks ≈ 4 GB); each MAU starts 20 plays/month, ~4 MB streamed or downloaded per play, 40% of plays come from device cache/offline, so ~48 MB egress per MAU; 4 GET/range requests per play.
| MAU | Egress/month | Class B requests | **R2 (incremental)** | **Supabase Storage (incremental over a Pro plan; uncached / cached egress price)** |
|---|---|---|---|---|
| 1,000 | 48 GB | 0.08 M | **$0** (inside free tier) | $0 extra (inside 250 GB) |
| 10,000 | 480 GB | 0.8 M | **$0** | $20.7 / $6.9 |
| 100,000 | 4.8 TB | 8 M | **$0** (still inside 10 M free Class B) | $409.5 / $136.5 |
| 1,000,000 | 48 TB | 80 M | **≈ $25** (70 M × $0.36/M) | $4,297 / $1,433 |
Not "zero": R2 still needs a Cloudflare account with a payment method, a domain (~$10-15/yr), small storage fees beyond 10 GB (1,000 tracks: still inside free; 10,000 tracks ≈ 40 GB ≈ $0.55/month), Class A writes when publishing (negligible), Supabase catalogue/API traffic, and engineering time. Offline downloads shift bandwidth earlier but not lower in total. If 1 M MAU is real, Cloudflare may require talking to sales above 100 Gbps; unlikely at this audio size.
**Recommendation:** Cloudflare R2 behind a custom domain for audio; Supabase for catalogue and user data. Do **not** provision it yet (your instruction). Needs your approval of the account and domain.

## 7. Daily Naam Jaap integration (design; no change made)
Inspected: tap = count; clip restarts on tap via `seekTo(0)` + `play()`, so taps never overlap; own-voice or phone TTS; sound can be off. Proposed: add a `library` source that reuses the same restart-on-tap; only compositions with a verified `jaap_single` variant selectable; Automatic Jaap counts **`didJustFinish`** only; store taps and completed repetitions separately (the POC logic `repetition-counter.ts` does exactly this and is tested: rapid taps = many taps, few completed); one shared audio owner so the Bhakti player pauses when Jap plays and vice versa; Jap counters are never written from library playback. Not applied.
Longer mantra caveat: with restart-on-tap, a 8-9 s Gayatri tapped every second will never complete; so manual jaap on long mantras should be "tap = start one full repetition, ignore taps while it plays" (an owner decision, since it changes feel).

## 8. Manual test instructions (Android and iPhone), because no device evidence exists
1. Free disk space (C: is full). On the PC: `cd data/bhakti-sangrah/audio-poc && python -m http.server 8099`.
2. Start Metro for a dev build: `cd apps/mobile && npx expo start --dev-client` (your existing Metro on 8081 already serves the project).
3. Android physical phone on the same Wi-Fi: open the dev build; Profile → Diagnostics (dev builds only) → "Bhakti Sangrah audio POC". Enter `http://<PC-IP>:8099/`, **Load sample list**. Emulator: use `http://10.0.2.2:8099/`.
4. Checklist (tick and note device/OS): stream a human original and a generated clip; pause/resume; ±10 s seek; 0.75× speed; **Download** then enable airplane mode and play the downloaded file; start streaming, switch airplane mode on mid-play and watch the event log (network failure); lock the screen and confirm audio continues and lock-screen controls work (Android: past 3 minutes); call yourself or use an alarm during playback and confirm it pauses and what the event log says on return; tap a jaap clip 20× fast and confirm **taps ≠ completed** and no overlap; Auto 11 and Auto 21 and confirm completed equals the target exactly; Auto continuous then Stop; open the existing Daily Naam Jap and confirm its counts and sounds are unchanged.
5. iPhone: needs `npx expo run:ios` on a Mac or an EAS dev build (`eas build --profile development --platform ios`); same checklist, plus silent-switch behaviour.
Record results in `docs/GPS_FIELD_TEST_REPORT.md`-style notes. Until then everything above is NOT RUN.

## 9. Blockers
1. Hugging Face account/terms for Indic Parler-TTS (you), and 4 GB free disk.
2. Disk full (C: 100%).
3. No Sanskrit/Hindi pronunciation reviewer and no text reviewer assigned.
4. No physical device or healthy emulator for playback evidence.
5. No consented reference voice (for cloning models) and no commissioned singers yet; contributor outreach needs your approval.
6. Written confirmations for the Babaji, Ravanari and Swami Atmananda candidates; legal decision on CC BY-SA/FAL; release form needs a lawyer.
7. Cloudflare account/domain approval; Suno terms review (optional).
8. IIT Madras IndicTTS licence for "rohan" could not be retrieved.

## 10. Recommendations for Phase 2
1. Free disk, accept the HF terms, run `run_indic_parler.py`, listen, and decide: if it fails your ear test, stop synthesis for chants and spend effort on human recordings.
2. Approve outreach for 3–5 contributors (one Braj temple/singer, one Vedic reciter) using the release draft; start with Radhe Radhe, Aarti Kunj Bihari, Gayatri, Mahamrityunjaya, Hare Krishna jaap clip.
3. Run the device checklist on one Android phone and one iPhone before building any UI.
4. Only then build the gallery and player (Phase 2) and Naam Jap `library` source (Phase 3), against the proposed schema.
