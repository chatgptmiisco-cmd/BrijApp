# Source register (updated 2026-12-11)

Status: **done** = fully read and extracted; **partial** = some sections read (unread parts listed in the source log named in the Notes column); **blocked** = reachable only through a barrier we do not bypass; **open** = located, not processed; **needs request** = held by an owner. Claims files: `data/braj-atlas/research/batch/claims_new/` (`sources_log*.md` list pages read and unread). Machine-readable registry: `out/internal/exports/source_registry.csv` and `licensing_report.csv` (generated from the database).

| Source | Status | Notes / rights |
|---|---|---|
| OpenStreetMap (Geofabrik PBF + Overpass) | done | ODbL 1.0, share-alike; attribution kept; separable in DB |
| Wikidata, Wikimedia Commons | done (277 QIDs; Commons licences checked per file) | CC0 data; media licences per file |
| Census 2011 village directory | done | names and codes; borrowed coordinates labelled; terms to confirm |
| UPBTVP Braj Development Plan (PDF) | done for text and p. 187 map | permission for reuse pending; internal only |
| Growse, Mathura: A District Memoir, 1883 | done (all) | public domain |
| Gaudiya Vraja Mandala parikrama guide (VMP) | done (all); facts only | copyrighted; no prose copied |
| Gupta, Braj 84 Kos Parikrama | done (itinerary) | rights not stated; facts only |
| Bhagavata Purana Skandha 10 (GRETIL) | done ch. 1-47 (97 records) | **CC BY-NC-SA 4.0 transcription**; underlying text public domain |
| Garga Samhita (Sanskrit Wikisource) | done Khandas 1-10 (239 records) | **CC BY-SA 4.0 transcription**; 1892 edition public domain |
| Dutt, Bhagavata translation | partial (Book X ch. 1-6) | public domain; rest not found |
| Bharatpur / Eastern Rajputana gazetteer 1905 | partial (two passes; fairs table mostly illegible; village tables unread) | `sources_log.md`, `sources_log_gaz_a.md` |
| Powlett, Gazetteer of Ulwur 1878 | partial (two passes; early history, Meo chapters, several tahsils unread) | `sources_log_gaz_a.md` |
| Mathura District Gazetteer 1911 (Drake-Brockman) | mostly read (directory, Banjatra, Mathura city; Brindaban entry only keyword-filtered) | `sources_log_gaz_b.md` |
| Atkinson NW Provinces Gazetteer, Muttra 1884 | partial (gazetteer entries, archaeology, fairs table) | `sources_log_gaz_b.md` |
| Gurgaon gazetteer 1883-84 | partial (two passes; chapters I-III, V scanned only) | the 1910 edition was not found |
| Aligarh 1909, Agra 1905, Etah 1911, Bulandshahr 1922 gazetteers | partial (Braj-linked entries only; fairs appendices unread) | `sources_log_gaz_c.md` |
| Atkinson Aligarh 1879 (dli.ernet.523334), Bulandshahr 1875 (dli.ernet.523459) | **open** (located) | public domain |
| Cunningham, ASI reports Vols. III, XVII, XX | partial (Mathura, Kaman, Mahaban, Lohban; Bayana body unread) | public domain; `sources_log_src_d.md` |
| Cunningham Vol. I; Carlleyle; Whiteway Settlement Report 1879; Growse Illustrations 1873; Curzon Museum handbooks | **open** (located) | public domain; not processed |
| Wilson, Sketch of the Religious Sects of the Hindus, 1846 | done for Braj entries | public domain |
| Vallabha sect sketch, Natesan 1918 | done (5 claims) | paraphrase only; Indian copyright term unconfirmed |
| Pushtimarg *Baithak Charitra* (Nathdwara Mandir Mandal) | partial (Braj baithaks of Vallabha 1-22, Vitthalnath 1-16, Giridhar, Gokulnath 1-8, Harirai 1) | in copyright: facts only, paraphrase; uploader's CC-0 stamp not relied on |
| Pushtimarg baithak web page (Bhagwat Shah) | done | copyright reserved; facts only |
| Pushtimarg *Vaishnavan Varta* (84/252) and *84 Baithakji* image PDF | **open** (large Braj Bhasha scans, no text layer; rights vary) | needs OCR and a rights check |
| UPBTVP site pages (84 kos, braj-online) | done | 44 route stops; no padav names |
| mathura.nic.in, thebraj.org/84-kos, Bharatkosh, bhagwatam.com | done | no list of the 36 padav sthals |
| Wikimedia Commons photographs | done for 19 places (100 photos approved in `media_assets_v2.csv`; 14 rejected with reasons) | identity from Commons metadata, not pixel review |
| INTACH architecturalheritage.intach.org | **blocked** (expired TLS certificate) | not bypassed |
| wisdomlib.org (Bhagavata) | **blocked** (Cloudflare 403) | not bypassed |
| LGD village exports | **blocked** (CAPTCHA) | not bypassed |
| Official temple sites | partial: official timings for 5 temples (Prem Mandir, Rangji, Banke Bihari, Janmasthan, ISKCON); Radha Vallabh, Radha Raman have none | only official pages, with retrieval date |
| Braj Foundation surveys, INTACH GIS, UPBTVP GIS and padav list | **needs request** | see `DATA_REQUESTS.md` |
