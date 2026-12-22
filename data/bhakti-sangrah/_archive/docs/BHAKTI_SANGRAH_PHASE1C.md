# Bhakti Sangrah — Phase 1C status report

Date: 2026-12-10. Evidence is labelled honestly. **Phase 1C is NOT complete**: no advanced-AI devotional audio has been generated yet, because every route needs an owner action (see "Actions needed from you"). Nothing below is production-approved.

## What is actually done (with evidence)

| Item | Status | Evidence |
|---|---|---|
| Baseline eSpeak-NG audio, 5 compositions, male+female, voice-only (slow/recitation/jaap), 35 MP3 | DONE (robotic baseline; NOT acceptable as devotional audio) | `data/bhakti-sangrah/audio-poc/<composition>/espeak-ng-hi/<male|female>/*.mp3` |
| 6 human CC0/CC-BY/CC-BY-SA reference recordings | DONE (licence inventory, rights-chain not independently verified) | `audio-poc/originals/` , `audio-inventory.json` |
| Comparison player (41 items, engine grouping, scoring) | DONE | `audio-poc/index.html`, `manifest.json` (serve with `python -m http.server` in that folder) |
| Reproducible pipeline: texts -> engine -> `assemble.py` (pauses, tanpura/manjira, reverb, loudnorm -16 LUFS, MP3) -> manifest -> player | DONE | `audio-pipeline/*.py` |
| Whisper-small intelligibility check | DONE, **weak signal** | `audio-poc/asr-check.json`: eSpeak similarity 0.01-0.64 (median ~0.45); human originals 0.14-0.75. Not evidence of pronunciation, naturalness or devotional quality; Whisper itself is unreliable on Sanskrit. |
| Playback POC on Android emulator (API 36, emulator-5554) | DONE for items below | see matrix |
| Regression | tsc clean; eslint (bhakti, diagnostics) clean; `npm test` 319/319 pass | run 2026-12-10 |

### Playback matrix (Android EMULATOR only; no physical device or iPhone evidence exists)

| Test | Result |
|---|---|
| Manifest load over adb reverse; stream to completion | PASS (emulator) |
| Audio focus request/abandon, lock-screen media session registered | PASS (event log; emulator) |
| Rapid tap x10 on 1.3 s clip (restart-on-tap, same approach as Daily Naam Jap) | PASS: taps 10, completed 3, cut short 8 (2 fresh starts finished + 8 cut short = 10; no double counting) |
| Automatic 11 | PASS: exactly 11 completed, stopped itself |
| Automatic 21 then Stop at ~9 | PASS: stopped, count held at 9 |
| Pause/seek/speed, download + airplane-mode offline, network failure mid-stream, background/lock screen audible, phone-call interruption, clip transitions | **NOT RUN** |
| Physical Android, iPhone | **NOT RUN** (need your devices) |

Caveat: the POC (Diagnostics only, dev) is separate from Daily Naam Jap; Naam Jap and Mera Bhajan were not modified.

## Technology shortlist (not yet generated/listened to)
1. **Indic Parler-TTS** (Apache-2.0, hi/gu/sa, gated on HF) — best candidate for describable male/female voices. Needs your HF login.
2. **Indic Tiny TTS Hindi** (22.5M, CPU, CC-BY-4.0 chain) — script `run_tiny_tts.py` audited read-only, prepared; awaiting your approval to run (downloaded third-party code).
3. **svara-TTS v1** (Apache-2.0, Sanskrit/Hindi/Gujarati, 3B) — needs llama.cpp binary + SNAC; training-data provenance unverified; time-boxed, not attempted.
4. IndicF5 (MIT, gated, voice-cloning needs reference voice: do not clone identifiable people).
Rejected: MMS/XTTS/Piper (NC or unverifiable).
Parameters and commands: `audio-pipeline/run_indic_parler.py`, `run_tiny_tts.py`, `assemble.py <engineKey>`, `make_player.py`.

## Which compositions suit AI vs human performers
- Reasonable for AI after listening review: Radhe Radhe jaap, Hare Krishna mahamantra, Om Namah Shivaya, short naam-jaap units.
- Require human performers: Gayatri, Mahamrityunjaya, Vedic stotras, aartis and bhajans with melody (synthesised speech does not follow Vedic svara; melody/raga is not produced).

## Listen first
1. Human reference: `audio-poc/originals/gayatri-mantra/…rameshvar_2021.wav` (CC0), `mahamrityunjaya_fal_rameshvar.ogg`.
2. Baseline: `audio-poc/radhe-radhe-naam-jaap/espeak-ng-hi/male/voice-only_slow-chant.mp3` and `hare-krishna-mahamantra/espeak-ng-hi/male/voice-only_slow-chant.mp3` (best ASR scores; still robotic).

## Rights
Output of Apache-2.0/MIT/CC-BY model chains is generally usable but each model's data provenance must be re-checked before publication; copyleft items (CC BY-SA, Free Art) flagged `legal-review-copyleft`. No licensing evidence has been fabricated; Guru Stotram on HOLD.

## Plan for the first 20 recordings
Ranked in `catalogue.json` (`productionTarget20`). Suggested: (a) 6-8 short naam-jaap units from the best AI engine after your listening review; (b) 6-8 CC0/CC-BY human recordings already inventoried, after rights-chain checks; (c) remainder commissioned from volunteer performers using `docs/bhakti-sangrah/HUMAN_RECORDING_WORKFLOW.md` and the contributor release draft — **no outreach has been done**; wait for your go-ahead.

## Environment
C: single drive ~9 GB free after clearing pip/npm caches. 41 GB of old AVDs exist (not touched). Models cache at `C:\bhakti-ml\`.

## Actions needed from you
1. Approve running `audio-pipeline/run_tiny_tts.py` (or run it yourself).
2. Indic Parler-TTS: log in at huggingface.co, accept terms at https://huggingface.co/ai4bharat/indic-parler-tts, create a read token, run `hf auth login` yourself (never paste the token to me); ~4 GB free needed; then `pip install git+https://github.com/huggingface/parler-tts.git` and tell me to continue.
3. Optionally approve deleting stale AVDs to free ~41 GB.
4. Test on a physical Android phone and iPhone (checklist: stream, download, airplane-mode offline, pause/seek, lock-screen, call interruption, rapid-tap, Auto 11/21).

## Remaining blockers
No higher-quality TTS audio yet (1-2); no physical-device or iOS evidence (4); human-performer rights chain unverified; no pronunciation review by a Sanskrit/Hindi reviewer.

---
## Update 2026-12-10 (after owner's response) — actual generation results

### Tiny-TTS executed (approved)
- Security: source `sulabhkatiyar/indic-tiny-tts-hindi` pinned to revision `0ec944736087f6815201c3efc6403e58b24ae091`; code read (no network/subprocess/eval in inference path; vocoder from local `vocoder.safetensors`; the only `torch.load` is `weights_only=True` and unused at inference); run with `python -E`, scrubbed environment (no app/Supabase/SSH variables), working directory `C:\bhakti-ml\run`, `HF_HUB_OFFLINE=1`, not elevated. Reading code does not prove safety; this is risk reduction, not isolation by a sandbox/VM.
- Output: 40 MP3 (5 compositions x male/female x 4 variants), e.g. `data/bhakti-sangrah/audio-poc/radhe-radhe-naam-jaap/indic-tiny-tts-hi/male/voice-only_slow-chant.mp3`; same layout for `om-namah-shivaya`, `gayatri-mantra`, `hare-krishna-mahamantra`, `mahamrityunjaya-mantra`; `.../female/...`.
- Parameters: speed 0.75, seed 0, CPU, 24 kHz -> assemble (loudnorm -16 LUFS, MP3 96 kbps). Generation time: 152 s for all raw phrases. Hardware: this Windows PC, CPU only.
- Licence: weights CC-BY-4.0 (+AI4Bharat Rasa CC-BY-4.0, Vocos MIT) => attribution required; no output-ownership statement by the author (legal review). Limitations: Hindi phonology read of Sanskrit; no svara/melody; **not authentic Vedic chanting**. Quality/pronunciation: **NOT yet listened to or reviewed by anyone** — I cannot hear audio.
- Machine QC (`audio-pipeline/qc_audio.py`): no clipping (peaks -1.8 to -2.9 dB), loudness -16 to -17.5 LUFS, no long silences, durations as expected.

### Route B built: human voice + local processing (works without AI)
`audio-pipeline/human_to_devotional.py` (denoise, trim, EQ, compression, loudness, procedural tanpura/manjira/bell, reverb, seamless-loop crossfade). Run on openly licensed files: `audio-poc/gayatri-mantra/human-cc0-rameshvar/human/{voice-only_processed,musical_processed,jaap-loop-seamless}.mp3` and `audio-poc/om-namah-shivaya/human-ccbysa-shivsahil/human/...` (CC BY-SA: derivative inherits share-alike; legal review). A phone recording by a knowledgeable reciter can go through the same script. No flute/temple ambience yet (no licensed samples; would have to be generated or CC0-sourced).

### Not done / blocked
- **Kokoro-82M Hindi voices (Apache-2.0)**: packages installed in `C:\bhakti-ml\venv-kokoro` and `audio-pipeline/run_kokoro.py` written, but my execution attempt was blocked by the permission classifier (you approved Tiny-TTS only). Not run. 
- **Indic Parler-TTS**: waiting for your Hugging Face login (steps in the chat message).
- svara-TTS: not attempted (needs llama.cpp binary + SNAC).
- Emulator system-image cleanup: **nothing deleted** — see below.

### Disk cleanup finding
Only one system image is installed (`system-images\android-36\google_apis_playstore\x86_64`, 2.28 GB) and it is in use by the running AVD (`Medium_Phone` -> `Medium_Phone_7.avd`). There are no unused system images. The 41.2 GB is AVD data folders (Medium_Phone_2..7, Small_Phone, 12 folders); only `Medium_Phone_7` (9 GB) is registered/active; most others have no .ini and look orphaned, but several carry lock files and another session may use the emulator, so ownership is uncertain -> left untouched. Recovered: 0 GB. If you confirm which AVD folders are disposable I can remove them (about 32 GB candidates).

### Playback matrix additions (Android emulator API 36 only)
| Test | Result |
|---|---|
| Pause holds position (4.5 s -> 4.5 s after 4 s) | PASS |
| Resume continues (4.5 -> 6.4 s) | PASS |
| Seek -10 s (11.4 -> 1.4 s) then play | PASS |
| Speed 0.75x | plausible (2.0 s media in ~3 s wall time); imprecise, not proof |
| Download then airplane mode + server stopped, play the downloaded file | PASS (136,716 bytes; opened "DOWNLOADED FILE"; played to 11.4 s) |
| Background playback (Home pressed while playing) | PASS: media session PLAYING, AudioTrack started, ran to completion |
| Network failure mid-stream | INCONCLUSIVE: 11 s clip was fully buffered before the server stopped; need a longer clip |
| Phone-call interruption | NOT RUN (attempt did not reach playback; retry needed) |
| Clip transitions, physical Android, iPhone | NOT RUN |
| Manual / Automatic Jaap counting | PASS (earlier results above) |

### Counter question (10 taps / 3 completed / 8 cut short)
They are not three mutually exclusive tallies of the same thing. `taps` counts inputs; `completed` counts clips that played to the end; `cut short` counts taps that restarted a clip still sounding. In that run, 8 taps cut a repetition short and 2 taps started a fresh one that finished (10 taps = 8 + 2); the 3 completed = those 2 + 1 completed before the burst began (counters reset only when a clip is opened). No bug in the logic; the label was misleading. Production Daily Naam Jap semantics were not touched.

### Compositions by route
AI (Tiny-TTS-class, after human listening): Radhe Radhe jaap, Om Namah Shivaya jaap unit, Hare Krishna short units. Human reciter needed (or processed open-licensed human audio): Gayatri, Mahamrityunjaya, Vedic stotras, aartis, bhajans with melody.

---
## Update 2 (2026-12-10) — Kokoro run, improved human pipeline, licence evidence, cleanup table

### Kokoro-82M executed (approved)
- Source/licence: `hexgrad/Kokoro-82M` revision `f3ff3571791e39611d31c381e3a41a3af07b4987`, Apache-2.0 per model card; packages `kokoro==0.9.4`, `misaki==0.9.4` (full freeze in `audio-pipeline/requirements-kokoro-venv.txt`), venv `C:\bhakti-ml\venv-kokoro` (not the app's dependencies).
- Code review: inference code uses `torch.load(weights_only=True)`; only network use is `hf_hub_download` of model files; no subprocess/eval/exec. Weights pre-downloaded at the pinned revision, then run **offline** (`HF_HUB_OFFLINE=1`), `python -E`, scrubbed environment (no app/Supabase/SSH variables), not elevated, working folder `C:\bhakti-ml\run`. Extra guard: the script makes Python network connects raise. **No real sandbox was available** (no admin rights to use Windows Sandbox/firewall rules); the above is risk reduction, not isolation.
- Output: voices `hf_alpha` (female) and `hm_omega` (male), speed 0.7, CPU, 517 s total, 5 compositions -> 40 MP3, e.g. `audio-poc/radhe-radhe-naam-jaap/kokoro-hi-hm_omega/male/voice-only_slow-chant.mp3`, `.../kokoro-hi-hf_alpha/female/musical_slow-chant.mp3`. Machine QC passed (no clipping, ~-16 LUFS). Not listened to by anyone. Hindi voices reading Sanskrit text: not Vedic chanting.
- Indic Parler-TTS: script retained, still awaiting your Hugging Face login.

### Human pipeline improvements (`audio-pipeline/human_to_devotional.py`)
Added a procedural harmonium-like reed pad (Sa+Pa), faint room tone (stand-in for temple ambience), single-repetition extraction (first repetition when the recording has pauses >= 0.8 s; `NOREP=1` disables — it cut the 22 s Gayatri clip mid-mantra at 4.46 s, so that output was discarded), seamless-loop crossfade. Still no flute and no real temple ambience (no licensed assets; would need CC0 field recordings or a performer). Outputs: `audio-poc/gayatri-mantra/human-cc0-rameshvar/human/*.mp3`, `audio-poc/om-namah-shivaya/human-ccbysa-shivsahil/human/*.mp3`. These remain unpublished.

### Licence evidence (Commons API, 2026-12-10) — recorded in `audio-inventory.json`
- CC0 Gayatri (Rameshvar): `{{self|cc-zero}}`, author = uploader = `Rameshvar`, uploaded 2021-02-16. This is a self-declaration; nothing shows the uploader is the reciter. Kept unpublished.
- CC BY-SA recording (Om Namah Shivaya): exact version **CC BY-SA 4.0**, `{{self|cc-by-sa-4.0}}`, own work by the uploader (2018-09-15). Obligations: attribution, licence link, indicate changes; our processed/music-mixed derivatives must be CC BY-SA 4.0 (or compatible). Legal review pending.
- Tiny-TTS / Kokoro: model/weights/voice-data/output-rights separated in the inventory; output ownership is not stated by either author (legal review).

### Emulator storage cleanup (nothing deleted; Medium_Phone_7 and the android-36 system image preserved)
Only `Medium_Phone` is registered (`Medium_Phone.ini` -> `Medium_Phone_7.avd`) and it is the only running emulator (PIDs 31468/12480). Android Studio is not running. Lock files are stale (last written 2025) for _3 to _6 and Small_Phone; no process owns them. Whether another Claude session uses them cannot be proven, but none can be running without an emulator process.

| Folder | Size | Registered AVD | Lock | Snapshots | Last used | Assessment |
|---|---|---|---|---|---|---|
| Medium_Phone_7 | 9.00 GB | yes (active) | live | yes | today | KEEP |
| Medium_Phone_6 | 5.71 GB | no | stale (2025-10-02) | yes | 2025-10-03 | likely disposable |
| Medium_Phone_5 | 5.83 GB | no | stale | yes | 2025-09-19 | likely disposable |
| Medium_Phone_4 | 6.35 GB | no | stale | yes | 2025-09-17 | likely disposable |
| Small_Phone | 4.63 GB | no | stale | yes | 2025-09-16 | likely disposable |
| Medium_Phone_3 | 3.75 GB | no | stale | yes | 2025-09-16 | likely disposable |
| Medium_Phone_2 | 3.02 GB | no | none | yes | 2025-09-16 | likely disposable |
| Medium_Phone_2_2 | 2.90 GB | no | none | yes | 2025-08-14 | likely disposable |
| Medium_Phone_2_3/2_4/2_5, Medium_Phone.avd | 0 GB | no | none | no | - | empty |

Candidates total about 32.2 GB. They may hold app data and snapshots from 2025 development; I cannot tell if any is needed. **Awaiting your approval to delete the listed "likely disposable" folders.**

### Playback (Android emulator; additions)
| Test | Result |
|---|---|
| Throttled long-clip streaming (132 s, `dev_throttle_server.py`) | played to completion; media session/AudioTrack behaved |
| Network failure mid-stream | still INCONCLUSIVE: the clip finished from buffered data before the stall point was reached; emulator too slow to repeat precisely |
| Recovery after network restore | NOT RUN |
| Accurate speed measurement | first measurement unreliable (JS timer/latency, emulator load): 1x read 0.69x. Test code rewritten (2.5 s warm-up, 5 s window) and compiles; NOT re-run |
| Phone interruption, clip transitions, Daily Naam Jaap switching | NOT RUN (emulator became too slow/unresponsive: ANR dialog, 3 min bundle) |
| Physical Android / iPhone | NOT RUN (separate acceptance requirement) |

Diagnostic labels rewritten ("played to the end", "cut short by next tap", explanation line) and a burst report added (`Start burst` / `Burst report` -> "N taps = X cut short + Y fresh starts; Z played to the end"). Production Daily Naam Jaap untouched. tsc/eslint clean.

### Initial-20 plan
`data/bhakti-sangrah/acquisition-plan-20.json`: approach per composition (AI-generated: Radhe Radhe, Shri Ram, Shri Krishna Sharanam units; human + music: Hanuman Chalisa, aartis, ashtakams, Saraswati Vandana; traditional performer: Gayatri, Mahamrityunjaya, Shiv Tandav, Shanti Path, Asato Ma; open-licensed candidates exist only for Gayatri, Om, Om Namah Shivaya, Hare Krishna and Mahamrityunjaya, all with unverified rights).
