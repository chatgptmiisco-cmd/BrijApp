# Mera Bhajan: provider comparison, hosting and costs

Written 2026-12-09. Every row is tagged **DOC** (stated on an official page, read 2026-12-09, through a summarising
fetcher, not raw files), **RAN** (verified by running it here), or **NOT VERIFIED**. Nothing about audio quality is
verified except what is listed under RAN, and **no human has listened to any output yet**.

## Development machine (inspected)
Intel i7-8665U (4 cores), 15 GB RAM, Intel UHD 620, **no NVIDIA GPU**, no system FFmpeg. So: AI music models cannot run
here (CPU speed for ACE-Step is not documented and a 2B diffusion model on this CPU is not practical to test). The
Mode A hybrid pipeline runs on this CPU.

## Matrix

| | **Hybrid arrangement (ours)** | **ACE-Step 1.5** | **HeartMuLa / MuLaCover** | **ElevenLabs Music** |
|---|---|---|---|---|
| Version | bhajan-worker 0.1.0 | DiT 2B/4B (`acestep-v15-base/sft/turbo`, XL variants) + 5Hz LM 0.6B/1.7B/4B (DOC) | HeartMuLa-oss-3B, MuLaCover (DOC) | Music v2/v2.5 (DOC) |
| Tasks | analysis + procedural arrangement | text2music, cover, repaint, lego, extract, complete (DOC); lego/extract/complete need base or SFT, not turbo (DOC; SFT-for-complete conflicting) | text2music; cover via MuLaCover (DOC) | generate, upload, inpaint, composition plan (DOC) |
| Mode A (keep singer's own voice) | **Yes, by construction: voice is only cleaned and placed on a timeline (RAN)** | "complete" claims backing for a vocal-only recording (DOC) but does NOT document whether the vocal is kept or regenerated, nor stems (NOT VERIFIED) | No (generates its own vocals) | No documented support (NOT VERIFIED) |
| Mode B (AI singing) | No | **cover**: structure/style transfer, lyrics + caption, `audio_cover_strength` 0-1 (DOC). Melody copying not documented; README rates LM "copy melody" Weak/Medium (DOC) | MuLaCover takes reference audio/MIDI + lyrics (DOC) | Lyrics + reference up to ~30 s as *style* guidance; not a melody-following tool (DOC) |
| Hindi | n/a (voice is the singer's) | "50+ languages", Hindi named in the musician's guide (DOC); quality and Braj NOT VERIFIED | Not named anywhere (NOT VERIFIED) | Not confirmed (NOT VERIFIED) |
| Indian instruments | Procedural tanpura, harmonium, bansuri, tabla, manjira: simple synthesis, **not real samples** (RAN, unheard) | Track vocabulary has keyboard/percussion/woodwinds/strings; **no harmonium/tabla/bansuri/tanpura** named (DOC); prompt behaviour NOT VERIFIED | NOT VERIFIED | NOT VERIFIED |
| GPU / RAM | CPU, ~310-540 MB RSS, 22-45 s for 40 s of audio (RAN) | 24 GB VRAM recommended for XL-base + 4B LM; 2B turbo from ~6-8 GB with offload; CPU supported but speed unknown (DOC) | ~RTF 1.0, VRAM unpublished, ~16 GB fp32 weights by arithmetic (DOC/inference) | none (hosted) |
| Hosted API | local only | No hosted provider; self-host `acestep-api` REST on port 8001 (DOC) | heartmula.com demo; no public API found (NOT VERIFIED) | Yes, **paid plans only; free plan has no API** (DOC) |
| Install | `pip install -r requirements.txt` (RAN) | `uv sync`; Python 3.11/3.12; torch pin not documented (DOC) | Python 3.10, PyTorch 2.10/CUDA 13 + YourMT3 + ChordNets (DOC) | API key |
| Latency | ~0.5-1.1x real time on CPU (RAN) | "<10 s per song on RTX 3090" self-reported, turbo 8 steps (DOC); SFT 32-50 steps slower (inference) | RTF ~1.0 (DOC) | NOT VERIFIED |
| Cost | ₹0 | see below | n/a | $0.15/min (DOC) ≈ ₹12.75/min at ₹85/USD, plus upload costs as much as generation (DOC) |
| **License** | ours | **Code MIT; weights MIT; output usable commercially (DOC)** | Code Apache-2.0; **MuLaCover weights CC BY-NC 4.0 + MODEL_LICENSE: not commercial without written permission (DOC)** | Paid plans: Starter/Creator/Pro "individual use only"; app embedding not addressed; get written confirmation (DOC) |
| Privacy | Recording never leaves our worker | Self-hosted: we control it | Hosted demo: unknown | Retention and training policy NOT stated on pages read |
| Limits | Free-tempo singing gets no drums; instruments sound synthetic; tonic can be wrong | Output varies by seed; vocal synthesis "to improve"; one LoRA at a time (DOC) | not usable commercially | Duration docs conflict (5 vs 10 min) |

Also checked: **Stable Audio 2.5** audio-to-audio (~$0.20/generation, instrumental-focused, style conditioning, licence not
checked) and **Whisper large-v3** (Apache-2.0; Hindi WER 26.8 on read speech, singing NOT VERIFIED), **HeartTranscriptor**
(Apache-2.0, Hindi NOT VERIFIED), **Demucs** (MIT code, repo archived; weights licence not stated).

## Recommendation

- **Mode A primary: our hybrid pipeline** (already runs, free, original voice guaranteed). **Experiment, not fallback:**
  ACE-Step `complete` on a base/SFT checkpoint, only usable if a test shows it leaves the vocal untouched or the
  accompaniment can be cleanly separated, and Indian instrument prompts are followed. Reject any output containing a
  second singer.
- **Mode B primary: ACE-Step 1.5 `cover` (SFT or base checkpoint)**, self-hosted, scale-to-zero. Only candidate that is
  open, commercially licensed, sings Hindi per its docs, and takes a recording. **Fallback: ElevenLabs Music**, but only
  as a style-reference engine (never advertised as "keeps your tune"), and only after written confirmation of app
  embedding rights, retention and the Scale-tier requirement. **Rejected:** MuLaCover (non-commercial weights).
- Never promise original-tune preservation for Mode B until measured (the app already hides that option).

## Hosting and cost (prices read 2026-12-09, ₹85/USD, assumes ~90 s GPU per 60 s song incl. cold start, ~200 s per 180 s song)

| Service | GPU | $/s | 60 s song | 180 s song | Notes |
|---|---|---|---|---|---|
| **Modal** (recommended) | L4 | 0.000206 | ₹1.6 | ₹3.5 | per-second, no idle charge; **free credit is $1 without a payment method (≈ 50 songs); $30/month only after adding one**; cold start is billed |
| Modal | A10 | 0.000275 | ₹2.1 | ₹4.7 | 24 GB for the 4B LM |
| RunPod serverless | 24 GB | 0.000208 | ₹1.6 | ₹3.5 | needs Docker image + prepaid balance; minimum deposit NOT VERIFIED |
| Replicate | L40S | 0.000975 | ₹7.5 | ₹16.6 | custom models bill idle time |
| ElevenLabs API | n/a | n/a | ~₹12.75 | ~₹38 | $0.15/min, plus upload cost |

Free proof of concept: Kaggle/Colab free T4 (16 GB, notebook only, not an endpoint; free limits NOT VERIFIED) or Modal's free credit.
**Proposed proof-of-concept spending limit: ₹0 (free credit), hard cap ₹500.** Monthly projections at ~₹2 per 60 s song
(GPU only, excluding storage/bandwidth): 100 songs ≈ ₹200, 1,000 ≈ ₹2,000, 10,000 ≈ ₹20,000, 100,000 ≈ ₹2,00,000. These are
ESTIMATES from list prices and an assumed run time, not measurements.

## Hosting decision (2026-12-09)
Supabase stays the only backend; Modal runs Mode A (CPU) and Mode B (L4 GPU) as two scale-to-zero apps. See ARCHITECTURE.md 2.4.

## What I need from you to run Mode B for real
1. Create a free Modal account (https://modal.com), install `pip install modal`, run `modal token new` on this machine.
   No paid plan is needed for the $30 free monthly credit (card requirement NOT VERIFIED).
2. Tell me when done; I will run `modal deploy services/bhajan-worker/deploy/modal_acestep.py`, set `ACESTEP_URL`, and run
   Mode B on a real, authorised recording (30-60 s) with its confirmed lyrics. Expected test spend under ₹100.
3. Provide one authorised real vocal recording + lyrics (I do not have any; the demo voice is synthetic).
