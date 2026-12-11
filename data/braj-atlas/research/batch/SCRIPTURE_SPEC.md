# Scripture extraction spec (Bhagavata Purana, Garga Samhita)

Extract every **leela or episode** in your assigned range, especially those tied to Braj places. Output one JSON object per line (JSONL).

```json
{"work":"Garga Samhita","edition":"<identified edition / transcription and its rights status>",
 "ref":{"division":"Giriraja Khanda (3)","chapter":7,"verses":"8-10","colophon":"<chapter title as printed, IAST>"},
 "leela":"<short name, e.g. 'Lifting of Govardhana'>",
 "personalities":["Krishna","Radha","Nanda"],
 "places_in_text":[{"as_printed_iast":"bhāṇḍīra","devanagari":"भाण्डीर","statement":"the marriage will take place at Bhandira on the Yamuna bank"}],
 "summary_en":"<original 1-3 sentence summary in your own words>",
 "sanskrit_excerpt":"<at most 2 lines, Devanagari, exactly as in the text, with verse number>",
 "braj_locations_by_later_tradition":[{"name":"Bhandirvan","basis":"identified with Bhandirvan by later tradition (e.g. the Gaudiya parikrama guide); NOT stated as a modern location by the text"}],
 "interpretation_status":"AI interpretation - awaiting Sanskrit expert review"}
```

## Rules

1. **`places_in_text` is only places explicitly named in the verses.** Keep the original form and give the verse in which each place is named. Never insert a modern place the text does not name.
2. **`braj_locations_by_later_tradition`** may connect an episode to a known Braj site, but must say it is later tradition, and must not present it as scripture. Leave it empty if unsure.
3. **References must be exact** for the edition you read: division, chapter, verse number(s) as printed. If verse numbering is missing or unclear, say so in `ref.verses`. Never guess verse numbers.
4. **Summaries are original and short.** Do not paste translations; you are writing from the Sanskrit. Every record keeps `"interpretation_status": "AI interpretation - awaiting Sanskrit expert review"`.
5. **Rights.** Record the edition and its rights in `edition`.
   - A modern digital transcription may carry terms (e.g. GRETIL's notes, wisdomlib's licence). Read and report them.
   - Public-domain original text may be quoted in short excerpts.
   - Do not copy any modern translation.
6. **Use only text you actually acquired and read.** Never fill gaps from memory: if a chapter is missing or garbled, record that.
