# Continuing data backlog (not cancelled; recorded at the close of the data/database phase, 2026-12-11)

Owner/priority key: **O** = needs an owner request or permission; **R** = further research possible with public sources; **H** = needs human review or field work. Files named are in `data/braj-atlas/`.

## A. Unresolved identities and location decisions
| Item | Detail | Where | Type |
|---|---|---|---|
| Open duplicate/identity decisions | C0015 Suraj Kund (BRJ-00674/01086); C0019 Jugal Kishore (BRJ-01626/01630); C0022 Kisori-kunda (BRJ-01812/01820); C0032 Belvan (BRJ-00240); new: BRJ-01826 Wikidata "Radha Ramana" 8 m from Radha Vallabh | `exports/unresolved_review_queue.csv` | H |
| Proximity duplicate pairs | 166 pairs (unnamed features next to named records, same-name pairs) | `out/internal/duplicate_review_queue.csv` | H |
| Rangji, ISKCON identity confidence | both **medium** (name equivalence by evidence, not trust confirmation) | `research/kb/identity_resolutions.json` | O (trust) |
| Same-name canonical rows | Govind Dev (BRJ-00919/01595), Jugal Kishore, Rangji (BRJ-00917/01550), Radha Damodar (BRJ-00590/01825), Baldeo (BRJ-00933/00934), Radha Kund (3 rows), Chaurasi Khamba mosque vs temple (BRJ-01791/01875): identity choice pending | media review notes | H |
| 2 suppressed coordinates | BRJ-01804, BRJ-01799: need a source for a true position | `changes.jsonl` C0040/C0041 | R/H |
| DOC-0383 name-matched point | confirm that Govind Kund, Chhatikara is the UPBTVP BDP_Vdvn_231 record | `kb/documented_places_geo.jsonl` | H |
| 270 gazetteer "maybe" matches | possible existing places for gazetteer rows | `research/kb/gazetteer_maybe_review.csv` | H |
| 43 gazetteer "known" rows naming 2-3 targets | not linked automatically | claims_new `new_places_*.csv` | H |
| 24 DOC records whose name equals a canonical place | possible overlaps kept separate | `RECONCILIATION.md` | H |
| 60 `unresolved` DOC records | kept in KB only, not classified | `kb/documented_places.jsonl` | R |
| 375 documented places with no geography; 165 settlement contexts unresolved; 6 ambiguous (Akbarpur, Jamal-pur, Khanpura, Lalpur, Chainpur, Umrao); 6 regional | needs fuller gazetteer/LGD/Wikidata or a map pass | `kb/settlement_resolutions.csv` | R/O |
| 14 profile targets that no longer resolve; 4 name-only; 18 held back | | `profiles_all.jsonl` (`location_status`) | H |
| 117 scripture later-tradition names without a canonical match; 9 ambiguous | | `batch/scripture/scripture_place_links.csv` | H |

## B. Inaccessible or permission-held datasets (requests in `DATA_REQUESTS.md`)
UPBTVP: permission to reuse the Braj Development Plan data (internal-only until answered), the **list of the 36 padav sthals** (none named in any public source; the 44 route stops are route points), GIS files · Braj Foundation surveys · INTACH GIS (site blocked by an expired certificate; not bypassed) · LGD village exports (CAPTCHA; not bypassed) · temple trusts (darshan timings, contacts; Radha Vallabh, Radha Raman, Govind Dev, Jugal Kishore, Dwarkadhish have no official timings) · parikrama organisers (route geometry, camps) · Wisdomlib (Cloudflare; not bypassed).

## C. Unread portions of identified sources
* Bharatpur/Eastern Rajputana 1905: fairs table (illegible OCR), village tables, pre-1805 history. Ulwur 1878: pp. 1-50 history and Meo chapters, Laxmangarh/Bansur villages, Bahror, Kotkasim, Mundawar, Thana Ghazi.
* Mathura 1911: Brindaban entry pp. 240-252 (keyword-filtered), chapters IV-V. Atkinson 1884: Parts I-III. Gurgaon 1884: chapters I-III, V scanned only, Chapter IV and statistics unread; 1910 edition not found.
* Aligarh 1909 / Agra 1905 / Etah 1911 / Bulandshahr 1922: fairs appendices, Agra city and tahsil text, Anupshahr and Khurja, non-Braj entries. **Not opened**: Atkinson Aligarh 1879 (`dli.ernet.523334`), Bulandshahr 1875 (`dli.ernet.523459`).
* Cunningham Vol. XX Bayana body and later sections, Vol. III remainder, **Vol. I not processed**; Carlleyle reports not found; Whiteway Settlement Report 1879; Growse *Illustrations of buildings near Muttra and Agra* 1873; Curzon Museum handbooks; Mahaban assessment report 1922; Mewat pir-shrine book.
* Pushtimarg: baithaks outside Braj (Vallabha 23-84 etc.) and the *Vaishnavan Varta* (84/252) — large Braj Bhasha scans without OCR; *84 Baithakji* image PDF needs OCR and a rights check. Pushtimarg claims are facts-only paraphrase of in-copyright books.
* Dutt Bhagavata translation beyond Book X ch. 6; Garga Khanda 5 ch. 23 and Vrindavana Khanda ch. 8 missing in the Wikisource transcription.

## D. Coverage gaps (research, not done)
Rajasthan and Haryana remain thinner than Uttar Pradesh (gazetteers added several Karauli, Alwar, Bharatpur, Dholpur and Gurgaon places but no systematic survey). Audit of every pilgrimage town for missing temples, kunds, ghats, vans, baithaks, ashrams, samadhis was done only through the sources listed above, not exhaustively. Dharamshalas, gaushalas, bhandaras only from OSM/UPBTVP. Padav sthals: 12 map icons vs 36 stated, none located. Parikrama routes: only Govardhan has real geometry; no routes for Vrindavan, Barsana-Nandgaon, Mathura, Gokul or the 84 Kos.

## E. Photographs
100 photos (`IMG2-0001…0100`) rest on Commons metadata only; no pixel review; people-possible flags on 14. No photo found for Govind Dev, Rangji, Jugal Kishore, Nandgaon, Baldeo, Dwarkadhish, Shahji, Mansi Ganga, Mahaban/Raya, Chir Ghat, Akrur Ghat, Gopinath, Keetham, Raman Reti, Gokul sites, Thakurani Ghat. Public use needs owner sign-off.

## F. Review that no one has done (all text is machine or AI output)
Hindi and Gujarati language review; transliterated names (`translit_review`); Sanskrit expert review of 336 scripture records (Devanagari in the Bhagavata is a mechanical conversion of GRETIL IAST); Gaudiya and Pushtimarg tradition review; local historian review; field verification of any coordinate (0 done); licensing sign-off (GRETIL CC BY-NC-SA, Wikisource CC BY-SA, ODbL share-alike) before any commercial release.

## G. Deferred by instruction
Audio generation, narration, GPS-triggered audio, device/emulator tests, app/UI integration, production migration, deployment, release.


## Added by the app-integration phase (2026-12-11)

- 2,059 settlement reference records with nothing documented are kept in the database only (not shown as destinations); 148 settlements that carry a profile, documented child, claim or scripture link are listed as "Villages & towns".
- 60 `unresolved` documented records stay out of the app until identity is decided.
- 7 forest points have only a village-level position: listed, not drawn.
- Scripture links resolve to only 14 bundled places (46 links); most records name settlements or places not yet in the atlas.
- Direct Gujarati glyph coverage for map labels needs a self-hosted font set (provider returns 404 for that range).
