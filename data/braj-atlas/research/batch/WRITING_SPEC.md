# Profile writing spec (batch)

You receive a pack (JSON list). Each entry is one canonical place with its source claims. For each entry, write an original profile, sized to the evidence, in **English, Hindi and Gujarati**. Output one JSON object per line (JSONL) to the path in your task.

**Skip** these 10 IDs; their pilot profiles are complete: BRJ-00522, BRJ-01855, BRJ-01629, BRJ-00639, BRJ-00623, BRJ-01660, BRJ-00609, BRJ-01303, BRJ-00915, BRJ-01666, BRJ-00239, BRJ-00614.

## Hard rules

1. **Use only the claims in the pack** and the entry's `existing_basic_en`. Never add facts from your own knowledge: no dates, deities, scriptures, chapter or verse numbers, festivals or saints that the claims do not state. If something is missing, leave it out.
2. **Cite claim IDs** in square brackets after each sentence that uses them, e.g. `[growse_4:212]` or `[vmp_1:88; growse_5:14]`. Every factual sentence needs at least one.
3. **Attribute by evidence class:**

   | Class or source | Write it as |
   |---|---|
   | tradition, scripture_as_cited | "Tradition holds…", "The Gaudiya parikrama guide relates…", "The guide cites the Srimad-Bhagavatam (10.47.61)…" (only as printed in the claim) |
   | GROWSE | historical_record, archaeological, administrative: "In 1883 Growse recorded…" or "Growse (1883) noted…". **Never present Growse as current**; use the past tense for what he saw. |
   | VMP (copyrighted) | Your own words only. Do not reproduce long phrasing from claim text either; restate. |
   | conflict_note on a claim | Mention the conflict briefly, or leave that claim out. |

4. **Spot-level precision:**
   - Claims with `"spot_not_located": true` describe a spot *inside* the settlement (target_type `settlement`). Write "In the village…" or "Within Nandgaon, tradition places…". **Never imply the devotee is at the exact spot.**
   - For `traditional_forest_point`, say the forest extent is not established.
5. **Proportionate length.** Do not exceed the entry's `max_level`:

   | Level | What to write |
   |---|---|
   | `basic` | `short` only (1–2 sentences) |
   | `spiritual` | `short` + `spiritual` (40–120 words) |
   | `historical` | `short` + `historical` (40–120 words) |
   | `spiritual+historical` | `short` + `spiritual` + `historical` |
   | `detailed` | all three; spiritual and historical up to 200 words each |
   | `audio` | all three + `narration`: an original 60–120 second script (130–230 words). It should sound like a respectful local Braj guide speaking to a devotee: where they are, why it matters, the tradition, what history is known, and connected nearby places from the claims. **For manual playback**: never "you have arrived at the exact spot"; for settlements say "you are in X". |

   Thin evidence gets short text. Never pad.
6. **Hindi and Gujarati:**
   - Translate faithfully, keeping the hedges ("परंपरा के अनुसार", "ग्राउस ने 1883 में लिखा", "પરંપરા પ્રમાણે", "ગ્રાઉસે 1883માં નોંધ્યું"). Keep the claim IDs.
   - Use natural devotional register.
   - Give names in Hindi and Gujarati as **transliterations** of the known name (keep the source spelling in `names.source_spellings`). Mark them `"translit_review": true`.
7. Respect and accuracy over eloquence. Use no superlatives that the claims don't support.

## Output record

```json
{"target_id":"BRJ-00919","target_type":"candidate","level_written":"detailed",
 "names":{"en":"Govind Dev Temple","hi":"गोविंद देव मंदिर","gu":"ગોવિંદ દેવ મંદિર","source_spellings":["Gobind Deva","Govindadeva"],"translit_review":true},
 "short":{"en":"...","hi":"...","gu":"..."},
 "spiritual":{"en":"...","hi":"...","gu":"..."},
 "historical":{"en":"...","hi":"...","gu":"..."},
 "narration":null,
 "claims_used":["growse_4:101","vmp_4:55"],
 "conflicts_noted":["..."],
 "review":{"language":"machine translation - awaiting language review","expert":"tradition statements - awaiting tradition-holder review","gps_trigger":"disabled; manual playback only"}}
```

Use `null` for sections you do not write. After the file is written, check that every line parses as JSON, then reply with: the counts per `level_written`, 2 sample short descriptions, and any entries you skipped and why.

---

## Version 2 additions (2026-12-10, second round)

1. **Glossary.** Use the Hindi and Gujarati forms in `data/braj-atlas/research/glossary/braj_glossary.json` for every term listed there: divine names, saints, sampradayas, vans, kunds, parikrama vocabulary and festivals. Hindi uses anusvara forms (कुंड, मंदिर). Gujarati uses its own established forms (ગોકુળ, નંદગામ, શ્રીજી, ઠાકોરજી), not mechanical conversions of the Hindi.
2. **Short narration.** For `spiritual`, `spiritual+historical` or `detailed` entries with **at least 2 tradition or scripture claims**, you may add a **short narration** of 40–80 words: where the place is (by its source description), the tradition, and one fact. It must be original, devotional and natural. **Never add generic filler sentences** to lengthen it. Put it in `narration` and set `"narration_kind":"short"`. Full narrations (`audio` level) keep 130–230 words and `"narration_kind":"full"`.
3. **Documented places without coordinates** (`target_type: documented_place_no_coordinates`):
   - Describe the place only as its sources do, e.g. "The Gaudiya parikrama guide places X north-west of Krisna-kunda at Nandagaon…".
   - Never say "you are here" or "you have reached".
   - Narration may say "If you visit Nandagaon, ask locally for…" only when the source gives the location.
4. **Enrichment** (`enrichment_of_existing_profile: true`): an earlier profile exists. Write the full profile again from **all** the pack's claims, keeping the same rules. It replaces the old one after an audit.
5. **No secular padding.** For forts, sarais, mosques, churches and civic buildings, write a factual `short` or `historical` section only. Do not give them a spiritual section unless a claim supports one.
6. **Output.** Always include `"narration_kind"` (`"full"`, `"short"` or `null`) and keep `review.gps_trigger = "disabled; manual playback only"`.

---

## Version 3 additions (2026-12-11, third round)

1. **No narration.** Do not write any narration, short or full. Set `"narration": null` and `"narration_kind": null` on every record. (The owner has stopped creating narration scripts; existing ones are preserved.) Cap `level_written` at `detailed`; where the pack says `audio`, write `detailed`.
2. **Gazetteer claims.** Claims whose `src` starts with `gaz_` come from public-domain colonial gazetteers (Drake-Brockman 1905 Eastern Rajputana, Drake-Brockman 1911 Muttra, the 1884 Gurgaon gazetteer, Powlett 1878 Ulwur). Treat them like Growse: historical observations of their time, never current. Write "The 1905 Bharatpur gazetteer recorded…", "The 1911 Mathura gazetteer noted…", "The 1884 Gurgaon gazetteer recorded…", "Powlett's 1878 Ulwur gazetteer…". The pack gives `district` and `state` on the claim; use them for Rajasthan and Haryana places. Claims with a `conflict_note` (OCR doubts) must be hedged or left out.
3. **Documented places without coordinates.** Same rules as Version 2: describe only as the source does, never "you are here".
4. **Glossary** forms for HI/GU as before; mark names `translit_review: true`; keep the printed spelling in `names.source_spellings`.
5. Output to the path in your task; check every line parses; report counts per level and any skipped entries.

---

## Version 4 additions (2026-12-11, fourth round)

1. Same as Version 3 (no narration; `narration: null`, `narration_kind: null`).
2. New claim sources: `asi_cunningham_v*` (Cunningham, ASI reports; public domain), `wilson_sects_1846` (public domain), `vallabha_sketch_1918` (paraphrase only), `pushtimarg_baithak_charitra` and `pushtimarg_baethakji_web` (in copyright: **facts only, paraphrase, no quotation, no phrasing copied**), plus `gaz_*` gazetteers. Name the source in the sentence ("Cunningham's 1882-83 survey report notes ...", "A Pushtimarg baithak guide lists ..."). Pushtimarg legends are told as "the Pushtimarg tradition holds ...", never as fact; the baithak number may be stated.
3. Where claims disagree (tradition differences, dates, spellings) say so in `conflicts_noted`; do not harmonise.
4. For `enrichment_of_existing_profile: true` entries write the complete profile again from all claims in the pack.
