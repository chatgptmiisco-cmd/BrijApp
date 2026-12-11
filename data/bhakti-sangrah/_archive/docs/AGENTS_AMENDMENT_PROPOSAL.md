# Proposed narrow amendment to AGENTS.md (NOT APPLIED; owner decides)

Not applied because `AGENTS.md` is the canonical rules file and the owner asked only for a proposal. Suggested text, inserted under "Scope":

> ## Bhakti Sangrah (owner-approved addition, YYYY-MM-DD)
> - In addition to the six original modules, a free devotional audio library, **Bhakti Sangrah**, may be built: catalogue, audio player, offline downloads and a Naam Jap "library sound" source. It stays free for all users; no subscription, ads profiling or per-listen charge.
> - Audio is published only when its record shows verified rights, verified text, human pronunciation review and approval. Generated audio is never published automatically. A catalogue entry is not playable until a verified audio asset exists.
> - Catalogue metadata lives in Supabase (additive migrations, human-approved); audio files live in object storage (Cloudflare R2, pending owner approval of the account and cost). No audio is bundled in the app binary.
> - Content is managed through version-controlled data and controlled publishing scripts. The admin portal remains out of scope.
> - The existing Daily Naam Jap behaviour (tap counting, own-voice recording, restart-on-tap) and Mera Bhajan (Mode A and B) must not change. Listening to a composition never increments a Jap count.
> - Hindi, English, Hinglish and Gujarati ship together; prayer text stays in its original script and translations are labelled separately.
> - All other rules (no fabricated content, no unapproved vendors or paid services, evidence, `NOT RUN` marking) continue to apply.
