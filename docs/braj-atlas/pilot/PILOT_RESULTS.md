# Spiritual-content pilot: results (10 places)

Date: 2026-12-10. Internal; nothing has been published. No production Supabase change, no emulator use.

## What was produced

| File | Content |
|---|---|
| `docs/braj-atlas/pilot/PILOT_PROFILES_EN.md` | 10 full profiles. Each has names in English, Hindi and Gujarati; canonical record; category; deity; short description; spiritual significance; history; visitor information; licensed media; nearby places; an original Braj Shravan script (70–110 s); and uncertainties. |
| `PILOT_PROFILES_HI.md`, `PILOT_PROFILES_GU.md` | Hindi and Gujarati versions. Machine translations, **awaiting language review**. |
| `data/braj-atlas/research/pilot/claims.json` | **76 claims** across the 10 places plus 3 cross-place claims. Each has an evidence class, a source and a page or URL. Records how each place maps to its canonical candidate, linked and rejected records, and point precision. Every sentence in the profiles cites one of these. |
| `data/braj-atlas/research/pilot/official_visitor_info.json` | Timings, festivals and names from government and institutional sites, each with URL, source type and retrieval date. |
| `out/phase3/review/pilot_commons_media.csv` | 45 geotagged Wikimedia Commons files within 300 m of 8 pilot places, with licence, author and file page. |
| `out/phase3/review/heritage_designation_verification.csv` | The 47 Wikidata protected-monument claims checked against ASI and state lists. |
| `out/phase3/review/same_place_link_proposals.csv`, `leela_link_proposals.csv` | Evidence-reviewed decisions (Task 8). |

## Historical and religious source acquisition

| Source | Result | How it is used |
|---|---|---|
| **F. S. Growse, *Mathurá: A District Memoir*, 3rd ed., 1883** (Internet Archive b29352095, Wellcome copy) | **Acquired.** Item metadata: Public Domain Mark 1.0. OCR text and per-page XML saved; 546 leaves turned into page-referenced text (`text/growse_mathura_1883_leaves.txt`). | Public domain, so it can be quoted. Used for 9 of 10 places, with printed page numbers. All of it is treated as 1883 observation, not current fact. The OCR has errors, so spellings were checked against context. |
| ***Sri Vraja-mandala Parikrama*** (BVMLU PDF, Gaudiya Vedanta Publications) | Already acquired; searched by page | Copyrighted. Only facts, attributions and page numbers are used; no prose. It is the main source for Gaudiya traditions, and the profiles report its scripture citations as citations ("the guide quotes … attributed to the Varaha Purana"). |
| nandgramdham.org (Narayana Bhatta page) | Read | Institutional tradition claims, attributed as such. |
| Government: UPBTVP darshan page, UP Tourism, mathura.nic.in, Incredible India | Read | Visitor information. The sites disagree with each other on some timings, and both versions are kept. |
| JKP (jkp.org.in) | Read | Prem Mandir: management and naming. It publishes no timings. |
| ASI central-monument list (PDF); Rajasthan Archaeology list (2021 archived copy); ASI copy of the UP state list (2018 archived copy) | Read | Used to verify heritage designations. |
| *Vraja-bhakti-vilasa* | **Not acquired.** No public edition or manuscript image was found. | Known only through Growse p.89 (1553, 13 sections, 108 leaves, 133 bans) and nandgramdham; the two **conflict** on its base text. |
| *Bhagavata Purana*, *Garga Samhita* | **Not acquired as editions.** Original Sanskrit texts are public domain, but every modern translation we would use is copyrighted. | Cited only where a source we hold cites them. **No chapter or verse numbers were added.** |
| Official temple-trust websites | **None found that publish visitor information** for any of the 10. Banke Bihari's management changed in 2025; a site run by its servitors (bihariji.org) was treated as unofficial. | Gap; needs a data request. |
| District gazetteer (1911 Mathura District Gazetteer, Nevill) | Not yet searched | Next candidate: it is public domain and would add 20th-century updates to Growse. |

## Media licensing (pilot)

| Place | Openly licensed photos found (Commons, ≤300 m) |
|---|---|
| Prem Mandir | 12: CC BY-SA 3.0 (KuwarOnline ×8), CC BY-SA 4.0, CC BY 3.0 |
| Radha Rani, Barsana | 9: CC BY 3.0, CC BY 2.0 ×3, CC BY-SA 4.0 ×5 (Holi) |
| Nidhivan | 7 within 300 m, 3 of Nidhivan itself (main gate, grove, Banke Bihari prakatya-sthala): CC BY-SA 3.0 |
| Kusum Sarovar | 6: **1 CC0**, CC BY 3.0, CC BY-SA 4.0 |
| Radha Kund | 4: CC BY 3.0 ×3, CC BY-SA 4.0 |
| Banke Bihari | 3 (main gate and lane): CC BY-SA 3.0 |
| Govardhan | 2: CC BY 3.0, CC BY-SA 4.0 |
| Bhandirvan | 2: CC BY-SA 4.0 |
| Janmabhoomi, Ter Kadamba | **None found** |

All except the CC0 file need attribution, and the BY-SA files need share-alike for any derivative. No file was downloaded. Each file's page should be checked by a person before use, for example for personality rights at festivals.

## Task 8: data consistency

- **1,901 vs 1,908:** the enrichment report counts the 1,901 Phase 2 candidates. The app bundle adds **7 forest representative points** (`VAN-*`): Madhuvana, Talavana, Kumudavana, Bahulavana, Kamyavana, Vrindavana and Mahavana. These are settlement-level points for 7 of the 12 vans, not forest boundaries. 1,901 + 7 = 1,908.
- **19 same-place pairs** (`same_place_link_proposals.csv`), reviewed using evidence:
  - **15 recommended links**, for example Madan Mohan, Radha Raman, Prem Mandir, Manasi Ganga, Keshi Ghat, Vishram Ghat, Kankali Tila and Deeg Fort.
  - **2 rejected:** Kusum Van is a separate grove next to Kusum Sarovar.
  - **2 left for a person:** Jugal Kishore (two UPBTVP entries 40 m apart) and Suraj Kund (several exist in Braj).
  - Nothing was merged.
- **16 leela link proposals:**
  - **10 accepted:** e.g. Seva Kunj → BRJ-00916, Nidhivan → BRJ-00915, Radha Vallabh → BRJ-01790, Radha Kund → BRJ-00609.
  - **4 rejected:** Govinda-ghata, Kankana Kund (15 km away), Radha Bagh (33 km away), and a generic "Radha Krishna Temple".
  - **2 for a person:** Kishori Kund and Belvan.
  - Accepted links keep their original evidence class, mostly name-implied. Nothing was applied to the dataset.
- **47 Wikidata heritage designations:**
  - **46 confirmed.** The 30 central monuments are on ASI's own list (with serial numbers recorded). The 15 Rajasthan state monuments are on the Rajasthan department's archived list. The 2 UP state monuments (Chhatris of Govardhan, Raskhan's samadhi) are confirmed only on ASI's archived copy of the UP list.
  - **1 unsupported:** Kaccha Bag, Deeg, is not on ASI's list.
  - Several Wikidata labels differ from the official names, for example "Ancient Palace, Bharatpur" is listed as Prachin Prasad at **Kaman**. One point, "Chavar" mound, is about 45 km out.
  - Wikidata designations will now be shown as **"verified against ASI list, serial …"** only where a check exists.
- **Other defects found during the pilot:**
  - "Rangeeli Mahal Barsana" and "Vrindavan Chandrodaya Mandir" have Wikidata coordinates 11–15 m from Prem Mandir, which is wrong.
  - A Russian-script duplicate of Banke Bihari exists (BRJ-00346).
  - Two "Banke Bihari" records are different temples 23 km and 47 km away.
  - One "Radha Kund" record (BRJ-00598) is 2.3 km from the real one.

## Outstanding uncertainties (pilot)

1. **Janmabhoomi:**
   - Growse's 1883 birthplace cell by Potara-kund differs from today's complex.
   - Growse says the Kesava Deva image went to Nathdwara, which conflicts with the Pushtimarg Shrinathji tradition.
   - The present complex's own history is undocumented, because the trust site couldn't be reached.
2. **Timings:** the government sources disagree (Janmabhoomi, Prem Mandir). Nidhivan, Radha Kund, Bhandirvan and Ter Kadamba have **no authoritative timings**. Banke Bihari's timings were in litigation.
3. **Barsana:** the temple date is 1675 per UP Tourism, against Growse's account of building in stages.
4. **Prem Mandir:** the deity is not documented from an authoritative source.
5. ***Vraja-bhakti-vilasa*:** its base text differs between sources (Paramahansa Sanhita in Growse, Varaha Purana in nandgramdham), and so do the 12-van lists.
6. **Single-source places:** Ter Kadamba and Bhandirvan rest mainly on one devotional guide plus institutional mentions, with nothing official.
7. **Gujarati month names:** Braj dates in Growse (e.g. "Chait badi 9") use the purnimanta month count, while Gujarati uses amanta. The Gujarati translation's "ચૈત્ર વદ 9" may need to be "ફાગણ વદ 9". Flagged for the language reviewer.
8. **Precision:** a single point cannot locate Govardhan, a ridge. Forest points are not forest extents. Village-level leela locations must never trigger "you have reached the leela sthal".

## How to scale this to all documented sacred places

The pilot used existing tools and three working files, not a new platform. The process per place:

1. **Choose the canonical record.**
   - Start from the master record.
   - Pull its sample-record bundle (`p3_review.samples` already does this).
   - Decide on links and rejections using distance and category. Two Banke Biharis 47 km apart are not one temple.
2. **Gather evidence**, in this order:
   - (a) Growse, searched by its spellings (Gobardhan, Larli, Nidh-ban) through the page-referenced text;
   - (b) the Gaudiya guide, through its index and page offset (printed page = PDF page − 23);
   - (c) government visitor pages;
   - (d) institutional sites;
   - (e) Wikidata and OSM, as community data.

   Steps (a) and (b) are local and instant. Steps (c) and (d) are web research, done by a research agent with a strict "official sources only, URL and date for every value" brief.
3. **Extract claims.** Write one claim per fact into `claims.json`, with class, source and page. Mark conflicts and keep both sides.
4. **Write the profile in English from the claims only.** Then check it line by line against the claims. In this pilot that check removed six unsourced phrases, such as a festival name and a description of the trees.
5. **Translate** Hindi and Gujarati (machine translation, review-flagged), and transliterate names.
6. **Write the narration** from the profile, with its GPS trigger level stated: shrine, complex, route or village.
7. **Expert review queue:** tradition claims go to a tradition-holder (Gaudiya and Pushtimarg separately), translations to language reviewers, and conflicts to the editor.

**Throughput estimate.** About 30–40 minutes of agent time per well-documented place, mostly web research. Places with no Growse or guide entry (most of the 1,901) will produce short profiles, or none.

**Next step.** Run the same process for the 45 located candidates already linked to the Gaudiya guide index or the Phase 3 sequences (38 of them are in the guide index). Then extend it to places Growse covers, which needs a Growse-to-candidate matching pass first. Then, with the owner, send the data requests for trust timings and for licensed narrative from temple trusts, the Gaudiya publishers and Gupta.
