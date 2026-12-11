# Mera Bhajan Mode A, on the phone: engineering report

Date: 2026-12-10. Scope: "My own voice" only. Mode B was not touched.

The product rule: whether Brij has 100 users or 10 lakh, Mode A costs nothing per song, because the whole song is made
on the user's phone. No Modal, no Supabase storage, no Edge Function, no paid API, no GPU, no allowlist, no quota.

## 1. Status at a glance (honest labels)

| Item | Implemented | Compiled | Tested locally | Tested on a device | Musically evaluated | Production-ready |
|---|---|---|---|---|---|---|
| Shared C++ engine (analysis, arrangement, mix, master) | yes | yes (Android NDK, 3 ABIs) | yes, 83 desktop regression checks | Android **emulator** only (x86_64, 2 GB RAM, Android 16) | **no, owner listening pending** | no |
| Android module (Kotlin: decode, JNI, AAC/M4A encode) | yes | see section 8 | n/a | see section 8 | no | no |
| iOS module (Swift + Obj-C++) | yes | **NOT compiled** (no Mac here) | no | no | no | no |
| App integration (existing screens, local job engine) | yes | type-checks | app tests pass (see section 9) | see section 8 | no | no |
| Real phone (any model) | n/a | n/a | n/a | **not done** | n/a | no |

Nothing here may be called production-ready until it has run on a real Android phone and a real iPhone and the owner has
listened to the songs.

## 2. What was reused from the cloud Mode A, what was ported, what changed

| Cloud (Python) | On the phone (C++) | Note |
|---|---|---|
| pYIN pitch (librosa) | YIN with parabolic interpolation | pYIN needs scipy-class code; YIN is small and fast. On the owner's recording the tonic matches within 0.3 Hz (98.9 vs 98.6 Hz) and tempo 64 vs 66 BPM. |
| Tonic: pitch-class score, octave, real centre | same method, plus a runner-up margin | Confidence is now `share of singing` AND `margin over the runner-up`; if either is low no tanpura is played. |
| Phrases, notes, smoothing, bansuri answers | ported unchanged in behaviour | |
| Tanpura, harmonium (legato phrases), bansuri line | ported | procedural, no samples |
| Tabla / manjira from a detected beat | ported, plus dholak, kartal, mridangam/pakhawaj, temple bell | percussion only when the singing has a measurable beat |
| Spectral denoise (scipy STFT) | own radix-2 FFT, same soft-gate design | |
| Compressor, presence EQ, reverb (FFT convolution) | compressor, peaking EQ, **FDN reverb** | FDN is much cheaper on a phone; the room sound differs slightly from the cloud version |
| Loudness (pyloudnorm), true-peak limiter | BS.1770 loudness (gated), 4x true-peak guard | |
| Pitch correction (librosa phase vocoder) | **not ported** (off by default, not a release blocker) | would need a native phase vocoder |
| Hum removal, de-esser | new | |
| Not suitable for a phone | the whole Python stack (numpy, scipy, librosa, pyloudnorm) | not embedded |

Output is stereo AAC-LC in an `.m4a` (160 kbps). MP3 export is not offered: it adds an encoder dependency and AAC is native
on both platforms and plays in WhatsApp.

## 3. The engine, stage by stage (the app shows these eight real stages)

1. prepare: resample to 44.1 kHz, DC removal. 2. analyse: pitch (YIN), phrases, tempo/beat regularity.
3. melody: tonic (Sa) with confidence. 4. instruments: tanpura, harmonium, bansuri. 5. accompaniment: percussion if there
is a beat, bells. 6. mix: voice at -17 LUFS, instruments about 8 dB under, ducked 4.5 dB while the singer sings, room reverb
(voice centred, wide tail). 7. master: -16 LUFS, limiter with true-peak guard (-1 dBTP). 8. save: AAC/M4A, written to a
temporary name and renamed only when complete.

Progress shown to the user is the engine's own stage and its own fraction; no percentage is invented. Cancel is checked
between and inside stages. Nothing in the library opens a network connection (no socket, HTTP or DNS code is linked).

Enhancement levels (all three differ): Natural = high-pass only. Balanced (default) = hum notch when present, denoise 0.4,
mild de-ess, 2.2:1 compression, +1.5 dB presence. Studio = denoise 0.7, de-ess 0.6, 3:1 compression, +2.5 dB presence.

## 4. Tonic detection

Candidate Sa scoring over the pitch-class histogram (sung often, Pa present, tritone rare, phrase-end weight), octave
nearest the singer's low pitch, and the singer's real centre frequency. When confidence is low the drone is skipped
("never a confidently wrong tanpura") and harmonium/bansuri still follow the singer's own notes.

Regression tests (on the emulator): seven synthetic singers with independently known Sa (C3, D3, E3, F#3, G3, A#3, A2), each
identified correctly and within 40 cents; silence and white noise give no trusted tonic and no drone.
Calibration of the trust rule used these seven singers, noise, a random melody and ONE real recording. That is thin. Real
coverage across voices (female, elderly, soft, noisy) is still to be collected from authorised recordings. The optional key preview is now built for Android (section 9.4); the engine accepts the singer's own Sa (`tonicPc`).

## 5. Instruments and licences

No recorded samples are bundled. Every sound is synthesised in code written for this project (no licence issue, no
attribution, no download size). They are approximations, not recordings: the harmonium and tanpura read as such, the
bansuri is the weakest, the percussion is simple.

Investigation of redistributable recordings (done earlier, restated): only CC0 harmonium (Freesound 330410, 523878) and CC0
tanpura (Freesound 153262) were found usable; downloading them needs a Freesound login the product owner would have to
provide. No safely redistributable bansuri, tabla, dholak, manjira, kartal or mridangam set was found; commercial libraries and
stems from songs were not used. Sitar, sarangi, veena, santoor, violin, guitar, piano and chorus are **not rendered**; the app
shows only the ten instruments the engine plays for "My own voice" (a test fails if the app and engine lists drift).

## 6. Where the code is

- `apps/mobile/modules/expo-bhajan-engine/cpp/` shared engine (dsp, analysis, synth, engine) and `engine_tests.cpp`.
- `.../android/` Gradle module, JNI (`jni.cpp`), `AudioCodec.kt` (MediaExtractor/MediaCodec/MediaMuxer), `ExpoBhajanEngineModule.kt`.
- `.../ios/` podspec, `BhajanEngineBridge.mm`, `ExpoBhajanEngineModule.swift` (AVFoundation). Not compiled.
- App: `features/bhajan/local-generation.ts` (driver), `bhajan-runtime.ts` (`localEngine`), `GenerationPanel.tsx`, migration 17
  (`engine`, `engine_version`, `report_json`, `stage` on `local_bhajan_jobs`).
- The cloud Mode A path (Modal, Edge Function) is left in place and unused by "My own voice"; it is retired only after owner approval.

## 7. Tests

Run the engine tests on a PC with g++ (`cpp/engine_tests.cpp`, see tools/bench-desktop.sh for the build line) or on a connected Android device: `modules/expo-bhajan-engine/tools/run-tests-on-emulator.sh`.
App tests: `npm test` in `apps/mobile` (all passing at this commit, including the local-engine driver and the app-versus-engine
instrument-list check).

## 8. Device results, performance, memory, size, offline, network

Test bed: Android emulator (x86_64, Android 16, 2 GB RAM) on a Windows PC that was itself short of memory (about 360 MB
free of 15.7 GB) and shared with other work. It is NOT a real phone and its speed says little about one. Dev build,
JavaScript served from a Metro server.

| Check | Result | Label |
|---|---|---|
| Engine regression tests (56 checks) | pass | Tested locally (emulator runtime) |
| Native module builds for arm64-v8a, armeabi-v7a, x86_64 | yes | Compiled |
| Import a 15 s recording from the system file picker into the library | works, saved in the local database, survived an emulator restart | Tested on emulator |
| Press "Make my bhajan" (My own voice, Balanced) | the eight real stages ran in order ("Preparing musical instruments" step 4 of 8 ... "Saving your bhajan" step 8 of 8), then "Your bhajan is ready", 0:20 song, original kept | Tested on emulator |
| Generate in airplane mode | completed; a new song file was written (airplane icon and the app's "You are offline" banner were showing) | Tested on emulator |
| Time to finish a 15 s recording | roughly 25 to 30 s wall clock on the overloaded emulator (engine alone about 6 s on the PC); not a phone measurement | Indicative only |
| Memory (app process, during/after a run) | about 270 MB RSS, 700 MB PSS including 500 MB swap on a starved 2 GB emulator; peak during a run was not isolated | Not a valid budget-phone figure |
| Output | stereo AAC M4A, 416,581 bytes for 20 s (about 160 kbps) | Tested on emulator |
| Zero network | the engine library links no socket/HTTP/DNS code; generation completed with airplane mode on. Per-app byte counters were not captured | Partly evidenced |

Not done, so NOT claimed: any real Android phone, any iPhone, a 3-minute recording, peak memory, battery, app-size impact,
background/kill/low-storage recovery on a device, cancel on a device, the 2-4 GB budget-phone minimum (unmeasured, so no
minimum is stated), and any listening judgement (owner listening pending).

Sections 1 to 8 describe the work as first built; sections 9 and 10 supersede them where they differ (instrument and style list, memory, cancel, recovery, key preview).

Defects found and fixed during this run: the screen still said "Your recording is sent privately to the Mera Bhajan studio"
for My own voice (now hidden when My own voice is offered); the first import attempt lost the app to an unrelated emulator
reboot caused by another session using the same emulator.

Files for the owner to listen to (outside the repository): original.m4a, device_modeA_app_emulator.m4a,
device_modeA_airplane_emulator.m4a, device_modeA_v1.wav (CLI run), and the cloud Mode A versions modeA_improved*.mp3,
generated.mp3, in C:\Users\HP\mera-bhajan-listen.

## 9. Long recordings, lifecycle recovery, tonic preview (2026-12-11)

Nothing in this section was run on a phone or on the shared emulator (another session was using it, so it was not touched).
Labels: I = implemented, C = compiled, TL = tested locally, TD = tested on a device, ME = musically evaluated.

### 9.1 Memory and long recordings (desktop figures, NOT phone benchmarks)

Measured with the real engine built by g++ -O2 in WSL on the development PC, one recording repeated to length. The first
column is the app's limit (240 s). The old figure is the same engine before this work.

| Input | Peak memory now | Peak before | Wall time |
|---|---|---|---|
| 30 s | 41 MB | not measured | 9.6 s (disturbed by other PC load) |
| 60 s | 70 MB | not measured | 38.8 s (disturbed) |
| 120 s | 120 MB | not measured | 100 s (disturbed) |
| 180 s | 140 MB | 431 MB | 57 s |
| 240 s | 183 MB | not measured | 75 s |

The PC was busy with other work, so the 30/60/120 s times are inflated and are not trustworthy; 180 s and 240 s ran on a quieter
PC (about 0.3 times real time). Memory is steady across repeats. Model: about 25 MB plus 0.66 MB per second of audio.
Phone speed is unknown: a phone may be several times slower than this PC, so "takes minutes" is expected on budget phones.
What changed: the denoiser no longer keeps a whole-recording spectrogram, percussion layers are rendered one at a time, the
mix happens in place, big buffers are freed early, the input is moved not copied, Kotlin and native exchange audio through
files (not Java arrays), the AAC encoder streams from a PCM file. Temporary files live in the cache folder and are deleted
afterwards and on the next start. Before a run the app checks free storage (at least 40 MB) and estimated memory, and refuses
politely instead of crashing. Allocation failure inside the engine returns "low_memory" (tested with a 600 MB address limit).
Status: I, C (Kotlin + arm64 native build, 2026-12-11), TL (desktop), TD none.

### 9.2 Cancel

A native flag is checked inside every long loop. On a quiet desktop the longest gap between checks was 0.66 s; on a loaded PC
single runs took 1.3 to 2.8 s, so the regression test allows 3 s. Cancel on a phone: not measured.

### 9.3 Lifecycle recovery (simulated, not Android/iOS)

Job state is kept in the local database (migration 18 adds an attempt counter). On app start and when the panel is shown,
unfinished jobs restart from the beginning (a genuine mid-song resume is not possible, so it is a simple restart). A job that
has failed to finish three times is stopped with a "try again" message instead of looping. A finished job whose song file is
missing or under 1 KB is never marked complete. The original recording is never moved, edited or deleted. Simulated tests with
fakes cover: attempt saved before native work starts, kill and restart, crash loop guard, low memory then retry, empty output,
reconcile of missing files, early and late stop, leaving the screen, chosen tonic reaching the engine. Real background kill,
low-memory kill, phone call, app switch, screen lock: TD none. Android may stop a backgrounded process because there is no
foreground service; the restart path is designed for that but is unproven on a phone.

### 9.4 Optional "confirm the key" preview

Automatic by default. Only when the engine is not sure about the singer's key, the finished-song card offers up to three short
clips (about 6 s of the person's own voice over a soft drone) and "Keep it simple" (no drone). No raga words; four languages;
offline. The choice is stored with the bhajan and the song is made again with it. Android only; iOS is not implemented
(capability flag false). I, C (Kotlin/arm64, desktop engine tests), TL; TD none; ME none.

### 9.5 Still not done

Real Android phone and iPhone runs; budget-phone minimum RAM; battery; background survival; iOS compile; listening judgement;
the duplicate-run edge case if the JS context is recreated while native still runs (it would regenerate after the first
ends). Not production-ready.

## 10. First-release scope and release status (2026-12-11)

Owner decision: keep this native engine (no sample-based engine, no Freesound dependency), reduced scope for release 1.
- Instruments offered for "My own voice": harmonium, tanpura, tabla, manjira. Bansuri, dholak, kartal, mridangam, pakhawaj and
  bells stay in the engine code but are not offered or requested (the app, Kotlin and Swift lists were cut to match; a test
  checks they agree).
- Styles offered for "My own voice": Braj, Krishna, Radha, Classical. An older draft with another style is made as plain Braj.
  The cloud AI-voice mode (Mode B) still lists all styles and was not touched.
- Conservative accompaniment already applies: no tanpura when the key is not clear, no percussion when the tempo is free.
- Pitch correction stays off. The key preview stays as built (Android, only when the key is unclear), with no further work.
- Mode A needs no internet, Modal, Supabase job, cloud consent, quota or allowlist. It is offered whenever the engine is in the build.
  The Mera Bhajan screens are not behind the preview-features flag, so they are in production builds.
- RELEASE BLOCKER FOUND AND FIXED: .gitignore ignored every folder named android/ or ios/, which also hid the engine module's own
  android/ and ios/ source. EAS builds from git, so the engine would have been missing from the build. Rules are now anchored to
  the top-level generated folders. The module has never been committed (apps/mobile/modules is untracked): it must be committed
  before an EAS build.
- iOS: the bridge and Swift module gained in-stage cancel, low-memory mapping, a memory pre-check, an encode that no longer
  ignores write errors and verifies the saved file against the expected length, and capability flags. NOT compiled (no Mac); the
  first EAS iOS build is the first compile and may need small fixes. iOS has no key preview.
- Android: Kotlin and native C++ rebuilt for arm64-v8a and armeabi-v7a after these changes: build passed (2026-12-11).
- Real-device checklist for the owner: docs/MERA_BHAJAN_DEVICE_CHECKLIST.md.
