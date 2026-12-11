# Bhakti Sangrah — human recording and review workflow (DRAFT)

Status: draft for owner review. No contributor has been contacted. Nothing here is legal advice; the release form needs a lawyer's review (see CONTRIBUTOR_RELEASE_DRAFT.md).

## 1. Stages (one composition, one recording)
1. **Brief** — we send the contributor: the composition ID, the exact text and version to recite (from `data/bhakti-sangrah/catalogue.json` + verified text), the variant wanted (voice-only / slow / jaap single clip), and the release form.
2. **Release signed first** — recording is not accepted without a signed release (performer, and every other rights holder: poet/composer if modern, accompanist, recordist).
3. **Recording** — per section 2.
4. **Intake check (automated)** — `intake_check.py` (to be written in Phase 2): format, sample rate, duration, clipping, noise floor, silence, filename. Reject with a reason.
5. **Quality review** — one listener: voice clear, no noise bursts, no wrong takes, steady pace.
6. **Pronunciation and text review** — a named Sanskrit/Hindi/Braj reviewer listens with the verified text in hand, marks each word. Any wrong, missing, added or repeated word = rejected, re-record. Vedic mantras: the reviewer states whether svara is correct or whether it is "devotional recitation, not Vedic svara".
7. **Mastering** — section 4, reproducible `ffmpeg` recipe; originals kept untouched.
8. **Playback test** — Android and iPhone (and Naam Jaap tap test for single clips).
9. **Final approval** — two different named people: a content approver and a rights approver. Rights approver checks that the signed release, licence fields and attribution text are recorded.
10. **Publication** — controlled script uploads to R2 and sets `status=published` in Supabase; the database constraint refuses publishing without the verification fields.

Each stage writes its own status flag (audio acquired, licence verified, text verified, pronunciation reviewed, quality reviewed, playback tested, approved, rejected) with reviewer name and date in `audio-inventory`-style records. A file existing never implies approval.

## 2. Contributor recording instructions (plain language, to send)
- Use a quiet room with soft things around (bedroom with curtains, bed, sofa). No fans, AC, fridge, traffic, clocks. Phone on silent / airplane mode.
- Phone microphone is fine. Hold the phone ~20 cm (one hand span) from the mouth, slightly to the side so breath does not hit it. Or put it on a stand/books. Do not move it while recording.
- Voice Recorder app, **highest quality**: WAV/PCM if available; otherwise M4A (AAC) at the best setting. Mono is fine. No filters, no "enhance", no auto-gain if the app has the option.
- Say your name, the composition name and today's date first (we cut this out). Then recite the text we sent, exactly as written. If you make a mistake, pause for 3 seconds and repeat that line; do not stop.
- Take 3 complete takes. For naam jaap and short mantras also record **20 single repetitions with a clear 2-second gap**: we cut the best one into the tap clip.
- Recite in your natural, calm devotional voice. Do not shout or whisper. Same distance, same volume.
- If you add instruments (tanpura, harmonium, manjira): record them separately if you can, or tell us who owns each part.
- Send the original, unedited file. Name it as in section 3.

## 3. Submission format and naming
- WAV 44.1/48 kHz 16-bit mono preferred; M4A/FLAC accepted; no MP3 re-encodes.
- `compositionId__variant__performer-slug__YYYYMMDD__takeNN.wav`, e.g. `gayatri-mantra__voice-only__sharma-ji__20270105__take02.wav`.
- Variants: `voice-only`, `slow`, `musical`, `jaap-single`, `full`, `male`, `female`, `traditional`.
- Delivery through a shared folder we create after approval; each file listed in a submission sheet with release reference.

## 4. Local mastering (free tools, reproducible)
Goal: keep the natural voice; fix room and phone problems only. Pipeline (ffmpeg, already used in `build_poc.py` / `master_human.py`):
1. Trim leading/trailing silence (`silenceremove`), keep ~100 ms head, ~300 ms tail (single clips: ~30 ms).
2. Gentle noise reduction (`afftdn=nr=10:nf=-40`, never aggressive; judge by ear) and high-pass 70 Hz.
3. Click/breath cleanup by hand in a free editor (Audacity) where needed; never remove all breaths.
4. Light EQ (`equalizer` mud cut ~250 Hz −2 dB, presence +1.5 dB ~3 kHz), compression ratio ≤ 2.5.
5. Loudness normalise to −16 LUFS, true peak ≤ −1.5 dB (`loudnorm`), subtle reverb (≤ 15 % wet) for voice-only if the room is dry.
6. Accompaniment (only if legally cleared) mixed 14–18 dB under the voice; the voice stays central.
7. Seamless loops for continuous versions: cut at zero crossings, 20–30 ms crossfade, check by listening to the join.
8. Export: MP3 or AAC 64 kbps mono for chant (96 kbps for music mixes), keep masters as WAV in private storage.
Tested on a real CC0 human recording: see `audio-poc/mastering-demo/` (before/after) and the report.

## 5. Text and translation review workflow
Per composition a record with five separate statuses: **source verified → text verified → translation reviewed → pronunciation reviewed → approved for production**. A text is "verified" only when two things are recorded: (a) the printed edition/URL used, with page or verse reference, (b) a named reviewer who read the Devanagari against it. Differences between traditions are stored as named variants, never silently merged. Translations must be our own or from public-domain / permissively licensed sources; modern copyrighted translations are never copied.

## 6. Contacting contributors
Only after the owner approves a named list. Suggested first targets (not contacted): Braj temples/ashrams for naam and aarti; a Sanskrit pathshala for Vedic chants; local devotional singers for bhajans. Offer attribution, a free-for-all distribution promise, and no payment unless the owner decides otherwise.
