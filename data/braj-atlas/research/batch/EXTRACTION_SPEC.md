# Source-first claim extraction: shared spec

You read **one chunk of one source** completely, start to finish, and extract every statement about a place in the Braj region (Mathura district and the 84-kos area, including Bharatpur/Deeg/Kaman and Hodal/Palwal). Output one JSON object per line (JSONL), UTF-8, written to the file path given in your task.

## Sources

| Key | Source | Rights | Prose rule |
|---|---|---|---|
| GROWSE | F. S. Growse, *Mathurá: A District Memoir*, 3rd ed., 1883 | Public Domain Mark | Short quotes allowed, but write `text` as your own paraphrase; put an optional verbatim phrase of ≤25 words in `quote`. |
| VMP | *Sri Vraja-mandala Parikrama*, 2nd ed., Gaudiya Vedanta Publications | **Copyrighted** | **Facts and attributions only. Never copy sentences.** Write `text` in your own words, ≤40 words. Leave `quote` empty. Do not reproduce dialogues, poems or prayers. |

## Claim record

```json
{"src":"GROWSE","loc":"p. 217","leaf_or_pdf":"leaf 271","place_printed":"Bihari Ji (Banke Bihari) temple","place_kind":"temple","settlement":"Brinda-ban","modern_name_guess":"Banke Bihari Temple, Vrindavan","alt_names":["Bihari Ji","Banke Bihari"],"claim_class":"historical_record","text":"Belongs to the Gosains descended from Swami Hari Das; rebuilt shortly before 1883 for Rs 70,000 raised over 13 years.","quote":"","entities":{"deities":["Krishna (Bihari Ji)"],"saints":["Swami Hari Das"],"leelas":[],"festivals":[],"related_places":["Nidh-ban"],"dates":["c. 1870-1883"],"builders_patrons":[]},"conflict_note":""}
```

| Field | Values |
|---|---|
| `loc` | Printed page number. Growse: read it from the page header (the leaf header gives it when known; when it shows "?", use the running header in the text; if no header, write `"leaf N"`). VMP: use the `printed page` in the chunk header. |
| `place_kind` | one of: `temple, kund, ghat, van, upvan, hill, village, town, monument, samadhi, baithak, ashram, river, tree, route, other` |
| `settlement` | The village or town it lies in or near, as printed. |
| `modern_name_guess` | Your best modern English name, or `""` if unsure. It is a hint only. |
| `claim_class` | `historical_record` (what the author observed or reported in his time); `archaeological` (finds, inscriptions, ruins); `tradition` (what a religious tradition or legend holds; leelas go here); `scripture_as_cited` (the source quotes or names a scripture; record the scripture name and any chapter or verse **exactly as printed**, never add one); `local_practice` (festivals, fairs, customs, rituals); `etymology` (name origins as stated); `administrative` (revenue, population, land holders); `sequence` (see below). |
| `text` | **One fact per record.** Keep attributions: "Growse states…", "the guide says…", "tradition holds…". |

**Pilgrimage sequences.** Where the source gives an ordered route or list of stops, emit **one** record with `claim_class:"sequence"`, `place_printed:"<route name>"` and `entities.related_places` as the ordered list.

**Skip:** general history with no specific place, grammar or etymology essays not tied to a place, revenue tables (only note in one record per village if relevant), and anything outside Braj.

**Spellings.** Keep the source's spellings in `place_printed` and `alt_names` (e.g. Gobardhan, Brinda-ban, Larli, Nidh-ban, Kam-ban). Fix obvious OCR errors (e.g. "Eaja" = Raja) silently.

**Be exhaustive.** A small village temple with one fact still gets a record. Do not summarise many places into one record.

**Never invent.** If the text is unclear (OCR damage), skip it or say so in `conflict_note`.

When finished, reply with: records written, distinct places, 5 example records, and any OCR or structure problems.
