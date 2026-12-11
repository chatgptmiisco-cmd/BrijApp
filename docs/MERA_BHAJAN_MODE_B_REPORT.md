# Mera Bhajan: "AI melodious voice" (Mode B). Status report

Date: 2026-12-09. Written for: the product owner, who decides whether to approve GPU spending.
Basis: the code in this repository, the production database and Modal billing rates read on this date, and the
first real Mode A job. Nothing in this report was measured on a GPU. Every figure that is an estimate says so.

## 1. Verdict

| Question | Answer |
|---|---|
| Does it work today? | No. It is switched off and has never run on a GPU. |
| Will it work? | Probably, but unproven. The pieces around the model are built and tested; the model itself has never been run by us. |
| What is unknown? | Whether the model sings Hindi/Braj devotional lyrics well, how closely it follows the person's tune, real cost, real wait time. |
| What blocks it? | (1) Owner approval of GPU spending in Modal, (2) confirmed lyrics, (3) one authorised test recording, (4) one real GPU run. |
| Risk of trying | Low and bounded: one run is estimated at a few rupees; a spending limit can be set in Modal first. |

## 2. What it is

The person records their singing and confirms the lyrics. A GPU model (ACE-Step 1.5, "cover" task) generates a new
sung version using an AI singer, following the recording as a guide and singing the confirmed lyrics. The result is
always labelled AI-generated in the app.

What it is not:
- It is **not your voice**. The source vocal is not kept (`keeps_source_vocal = false`). It is a different singer.
- It is **not text-to-speech**. Text-to-speech is deliberately never used for the song.
- It does **not promise** to keep the person's melody. Melody fidelity is recorded as `unverified` until measured and
  is never promised to the user.
- "Keep my tune" is a separate idea and is **not offered** (`KEEP_TUNE_AVAILABLE = false`).

Mode A ("My own voice") is a different product and does work: it keeps the person's real voice and adds instruments.

## 3. How a request flows

1. The person opens a bhajan, writes or confirms lyrics (saved on the server as the confirmed lyrics version), picks
   "AI melodious voice", style, and AI singing voice (male, female, duet, group kirtan, soft, classical-inspired,
   energetic), and taps Make my bhajan.
2. Consent is checked (`bhajan_ai`), and the account must be on the server allowlist.
3. The app uploads the recording to the private Supabase bucket, then calls the `bhajan-generate` Edge Function.
4. The function checks the kill switches (`bhajan.mode_b` and the allowlist), the daily limit and that lyrics exist,
   creates the job, and tells the Modal Mode B trigger to start it. The trigger only checks a secret and starts a job.
5. A GPU container (one NVIDIA L4) starts ACE-Step, downloads the recording with a restricted key, generates, checks
   the audio, encodes one MP3, uploads it to the private bucket and marks the job complete.
6. The app follows progress (Realtime plus polling), downloads the song and plays it. The person can leave the app
   and return, cancel, or retry.

## 4. What is built, and how far it was verified

| Part | State | Evidence |
|---|---|---|
| App screens, consent, progress, cancel, retry, recovery after restart | Built and tested with fakes; Mode A proved the same path end to end on a phone | 300 app tests; real Mode A job completed |
| Server rules (lyrics required, allowlist, daily limit, one job per request key, bounded retries, stale-worker protection) | Applied to production; tested against a real PostgreSQL | 33 database tests; 60 production checks in a rolled-back run |
| Job runner for `ai_voice` (fetch lyrics, fail with `no_confirmed_lyrics` if none, cost record) | Built, tested with a fake provider | worker tests |
| ACE-Step adapter (request fields, polling, result parsing) | Written from the project's published API documentation | parser tests only; `verified_by_execution = False` |
| Modal GPU app (`mera-bhajan-mode-b`) | Written, **not deployed** | none |
| Model weights, language quality, melody following, speed, memory | **Unknown** | none |

## 5. Settings the code uses

- Model: `acestep-v15-turbo`, 8 inference steps, one song per request (the server default of 2 would double the cost).
- Cover strength 0.8, language `hi` (the app currently sends Hindi for every request), WAV from the model, then one
  MP3 encode by the worker, loudness normalised to about -15 LUFS and limited to -1 dBFS.
- GPU: one L4, timeout 30 minutes, at most 2 containers at once, scales to zero after 60 idle seconds.
- Prompt: "<voice words>, <style caption>. Use the supplied lyrics exactly, with no substitutions." Lyrics are capped at
  4096 characters, caption at 512.
- ACE-Step runs inside the GPU container on localhost. Nothing is exposed publicly, and no third-party AI service
  receives the recording or lyrics.

## 6. Cost (estimates, not measurements)

Modal's published rates read today: L4 GPU $0.74 per hour (about $0.000206 per second, the figure the worker uses);
for comparison Mode A used about 42.6 s of 2 CPU cores and recorded about 13 paise at list price.

| Scenario (assumed, unmeasured) | GPU time | Approx. cost |
|---|---|---|
| Warm container, short song | 1 to 2 min | $0.012 to $0.025 |
| Cold start (model load) plus song | 3 to 6 min | $0.04 to $0.07 |
| Very first run (weights download to the cache volume, once) | 8 to 15 min | $0.10 to $0.19 |

Rupee equivalents depend on the exchange rate (a few rupees per song at today's usual rates). A failed run is also
billed for the time it ran. The daily limit (currently 5 per person, shared with Mode A) bounds a single account.
Modal has no payment method on file; the free credit position still needs checking on the Modal Billing page.
Idle cost is zero because the GPU scales to zero.

### 6a. Finding (2026-12-09): Modal blocks GPU use without a payment method

`modal run deploy/modal_gpu_check.py` (a few-second `nvidia-smi` probe) was refused for both the L4 and the T4:
`InvalidError: Please add a payment method to use L4 GPU functions.` Nothing ran and nothing was billed (`modal billing
summary`: metered $0.01, credits -$0.01, billed $0.00, unchanged). So the free credits cannot be used for GPUs until a
payment method is on file. CPU functions (Mode A) are unaffected. The owner has authorised ₹0 of paid spending, so Mode B
on Modal GPUs stays blocked until the owner decides (see the options given to the owner). Modal's documented protection
for a card on file is a workspace spend limit (a cap on net out-of-pocket charges after credits), set by the workspace
owner on the Usage & Billing page; it cannot be set from the CLI and whether it holds at $0 has not been verified here.

### 6b. Measured: Mode B on CPU with free credit (2026-12-09)

`deploy/modal_acestep_cpu_probe.py` ran the real ACE-Step 1.5 server (commit ca1e85fe) on Modal CPU (8 cores, 32 GiB), with
the language model off and `ACESTEP_DEVICE=cpu`, through our unchanged adapter, on the owner's 14.7 s recording with the
placeholder lyrics "राधे राधे राधे राधे" (no confirmed lyrics exist yet). Turbo model, 8 steps, cover strength 0.8.

| | Run 1 (first, cold cache) | Run 2 (model cached) |
|---|---|---|
| Server ready | 24 s | 27 s |
| Generation (includes lazy model load) | 137.6 s | 106.9 s |
| Whole job incl. container start | 175.8 s | 147.6 s |
| Peak RAM | 18.9 GiB | 18.95 GiB |
| Output | 14.72 s, 48 kHz stereo WAV | identical size (fixed seed) |
| Free credit used | about $0.04 to $0.06 incl. image build | about $0.04 |

Billing after both runs: metered $0.11, credits -$0.09, billed $0.00 (credits are applied with a delay; confirm on the
Modal Usage & Billing page). The adapter works against the real server, so the request and result handling are now verified
by one real execution. NOT verified: musical quality, Hindi/Braj pronunciation, melody following (owner listening needed,
with real lyrics), 30 s and longer clips, quantisation, fewer cores or less RAM. Peak RAM exceeds this PC's 15 GB, so it
cannot be run locally. Extrapolation (unmeasured, assumed roughly linear): about 7x real time, so a 60 s song may take
about 7 minutes and a 3-minute song about 20+ minutes on this configuration.

## 7. Risks and unknowns

1. **Deployment risk.** The image builds from a git clone and `uv sync`; first deployment may need fixes that only show on
   real hardware. Time cost, not a safety issue.
2. **Language quality.** The project names Hindi as supported. Braj dialect, Gujarati and long Devanagari lyrics are
   untested. Mispronunciation or dropped words are possible. The prompt asks for the lyrics exactly; the model may still
   deviate. Only listening can settle this.
3. **Melody.** The model may drift from the singer's tune. Stated plainly in the app as AI-generated, not as the
   person's tune.
4. **Wait time.** A cold GPU start can take minutes, compared with 47 s for Mode A. The app already shows waiting and
   working states and allows leaving the app.
5. **Output checks.** The worker validates that the output decodes and has sensible length and loudness; it cannot judge
   whether the song is musically good or the words are correct.
6. **Cost drift.** Real GPU time may differ from the estimates in section 6.
7. **Voice likeness and content.** The AI singer is not the user, which avoids voice-cloning concerns. Lyrics are the
   user's own text. There is no automatic review of religious content or of lyrics; the product relies on the owner's
   allowlist during testing.

## 8. Privacy and safety controls already in place

Private bucket with per-user folders; signed URLs of at most one hour; consent required before upload and before a job;
server-side allowlist; kill switches (`bhajan.mode_b`, `bhajan.public`); the worker's key lives only in the Modal
secret; logs hold job ids, stage names and error categories, never audio, lyrics or file names; output is always marked
AI-generated; Mode B is off by default and independent of Mode A.

## 9. Plan to find out (needs the owner's approvals)

Approvals needed: (a) add a Modal payment method and set a workspace spending limit yourself (I will not do either);
(b) type or confirm the lyrics of one bhajan; (c) allow one test using the recording you already made.

Steps after approval, all inside that limit:
1. Deploy the Mode B app and run its health check; record the first-run weights download time and cost.
2. Run one real job from the Expo app with your confirmed lyrics, and one repeat to measure a warm start.
3. Record: wait time (queued, cold start, generation), GPU seconds, peak memory if available, cost estimate versus the
   Modal bill, output length and loudness.
4. You listen to the original, the Mode A result and the Mode B result. Only your listening judges quality; no score is
   invented.
5. If it fails or sounds poor, Mode B stays off and the flag stays false. If it is good enough, enable it for your
   account only (`bhajan.mode_b`), never public.

Acceptance for "ready for testers": a real job completes from the app; the lyrics are recognisable when you listen; the
cost per song is known and within the daily limit; a cancelled and a failed job leave no stuck state.

## 10. Decisions for the owner

1. Approve GPU spending and a spending limit? (Recommended: a small limit such as a few dollars for this test.)
2. Which bhajan and which lyrics should be used for the test?
3. If the AI voice does not follow the tune well enough, is that acceptable as "AI-generated, inspired by your bhajan",
   or is following the tune required (which would mean a different approach)?

## 11. Update 2026-12-09 (later): CPU Mode B worker built and deployed, still internal-only

- `deploy/modal_mode_b.py` is now the CPU worker (8 cores, 32 GiB, no GPU, no card). Deployed to Modal, scales to zero.
- Free-credit guards: one container, 30-minute kill, recordings over 75 s refused (`too_long`, also in the `bhajan-generate`
  Edge Function), monthly cap of 60 AI songs (`budget_exhausted`), flag `bhajan.mode_b` off and allowlist-only.
- App: plain wording for `too_long` and an "AI voice takes several minutes" hint. 300 app tests and 58 worker tests pass.
- Improved Mode A (proportional intro/outro, real stereo, tonic detection, phrasing) deployed.
- NOT done: the Supabase secret `MODAL_TRIGGER_URL_AI_VOICE` (production secret change awaiting owner OK), enabling
  `bhajan.mode_b` for the owner account, and any real 45 to 60 s run with confirmed lyrics. No quality claim is made until the
  owner listens.
