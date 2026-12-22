# Institutional data requests (drafts — NOT yet sent)

Nothing below has been sent, and **no dataset from these organisations has been acquired**. Each request should be sent by the project owner from an official address. Placeholders in [brackets] must be filled in by the owner.

## 1. The Braj Foundation — info@brajfoundation.org / +91-11-2656-6800
Subject: Request for heritage survey data for the Mera Braj pilgrim application

> We are building *Mera Braj*, a non-commercial pilgrim guide for the Braj region [owner: describe organisation and status]. Your public website describes the restoration of Braj kunds and groves. We respectfully request, subject to whatever conditions you wish to set:
> 1. The kund / water-body inventory, with names (Hindi and English), locations (GPS coordinates or GIS files) and current status.
> 2. The sacred-grove (van / upvan) inventory and any boundary files.
> 3. Original GIS files (shapefile / KML / GeoJSON) and survey metadata (date, method, datum, accuracy).
> 4. Restoration records and cultural-history notes for restored sites, and photographs with usage permission.
> We will credit the Foundation by name, keep your data separate from other sources, never alter it without recording the change, and publish only what you permit. Please tell us the licence or permission terms you can offer.

## 2. INTACH — Architectural Heritage Division / Cultural Mapping
> We understand INTACH undertook a cultural-heritage mapping project across nine towns of the Braj corridor for the World Bank. We request: the GIS datasets, heritage inventories and survey reports for those towns, and your written terms for redistribution within a pilgrim application with attribution.

## 3. UP Braj Teerth Vikas Parishad — ceo.upbtvp@gmail.com / +91 565 2470190
> We have used the Braj Development Plan Vol. IV heritage inventory (listing IDs BDP_*). Please (a) confirm the permitted reuse terms, (b) supply the original GIS/Excel inventory, including the 36 Padav Sthal list, the 12 van / 24 upvan list and the 84 Kos route alignment, and (c) confirm the correct coordinates for 126 Vrindavan listings (BDP_Vdvn_094–220), which appear malformed in the PDF (minutes/seconds ≥ 60). A list of the affected IDs is in `data/braj-atlas/out/upbtvp_bdp_issues.json`.

## 4. LGD (Ministry of Panchayati Raj) — human step
The LGD download form is CAPTCHA-protected, so it cannot be automated. A person should download "All Villages of a District" (CSV) for the relevant districts and place the files in `data/braj-atlas/raw/lgd/`; the importer is the next implementation step.

---
## Phase 2 additions (drafts — NOT yet sent; the owner sends them)

### A. UPBTVP — coordinate defect in the Braj Development Plan, Vol. IV inventory
- 127 inventory rows (126 Vrindavan, 1 Barsana) print degree-minute-second values whose minutes/seconds are ≥ 60 (e.g. `27°58'69.06"N`). Rendering the PDF pages proves the values are printed that way in the document itself; they are not an extraction artefact.
- A decimal reading (27.586906) coincides within ≤ 200 m with an independently mapped same-name place for **8** rows (`out/coordinate_corrections.json`). The other **118** are a *proposed, unconfirmed* reading and are NOT used as coordinates; **1** is unresolved.
- Ask: the source GIS/spreadsheet for these rows, or confirmation of the intended coordinates. List: `out/internal/coordinate_issues.csv` (status column).
- Also ask: reuse terms for the plan's inventory (records stay internal until answered); the working link `Braj84KosParikramapdf.pdf` returns 404.

### B. The Braj Foundation — underlying survey
Two public claims, recorded with URL and retrieval date, with no assumption about why they differ:
- Homepage (https://brajfoundation.org/, retrieved 2026-12-09): "surveyed 2000 acres of heritage sites, 750 water bodies and 137 groves".
- What-we-do (https://brajfoundation.org/what-we-do/, retrieved 2026-12-09): "scientifically surveyed over 650 ancient water bodies".
Ask: the survey dataset (names, GPS, survey date, definition of "water body" and of the counted set), under terms the owner agrees; whether 750 and "over 650" refer to different scopes or dates.

### C. Census 2011 / LGD
Census 2011 village directory data was imported with Census location codes and the 2011 reference year. It is not the current LGD. The LGD download needs a human CAPTCHA step and was not attempted. Ask (owner): export LGD villages for Mathura, Deeg, Bharatpur, Palwal, Nuh, Hathras, Agra, Aligarh, Alwar, Karauli, Kasganj as of current date, preserving LGD codes.

### D. Traditional lists
No source gives a named list of the 24 upavans, the 36 padav sthals, or places explicitly labelled "Leela Sthal". Ask UPBTVP / the Mathura district administration / a scholarly source for these lists and the variant traditions, keeping each tradition separate.

---
## Phase 3 additions — what we need from each organisation (drafts; the owner sends them)

Common to every request: state who we are and what the app does; say that nothing is published until the organisation agrees; ask for the **licence/terms in writing**, the **data format and version/date**, and a **named contact for corrections**. We do not ask for anything we could collect ourselves from public sources.

### UPBTVP (UP Braj Teerth Vikas Parishad)
1. Reuse terms for the Braj Development Plan inventories (names, categories, coordinates, photographs).
2. Source GIS/spreadsheet for the Vol. IV inventory, esp. the **118** Vrindavan/Barsana rows whose printed coordinates are malformed (list: `out/internal/coordinate_issues.csv`).
3. The **named list of the 36 Padav Sthals** (28 in UP) with coordinates and status; the DAI deck slide "Proposed Padav Sthals" (p.62) is an embedded video with no list.
4. The **24 up-vans** and 12 vans as the Parishad defines them, with location and any boundary.
5. The 84 Kos route geometry (361.5 km UP vehicular route; the working link `Braj84KosParikramapdf.pdf` is 404).

### The Braj Foundation
1. The survey behind "750 water bodies / 137 groves / 2,000 acres" (homepage) and "over 650 water bodies surveyed (GPS)" (what-we-do): the dataset or a data-sharing agreement; definitions, survey dates, whether the two numbers differ in scope or date.
2. The list of the **137 groves** (names, location, survival status) and the 3 reported survivors.
3. Terms for attributed reuse of any of it.

### INTACH (Cultural Mapping / Architectural Heritage Division)
1. Whether an inventory of Braj heritage (temples, kunds, ghats, havelis) exists and in what format.
2. Licence and attribution terms; named contact. (Only a generic ICH page was found; no dataset was obtainable.)

### The Braj Dham Seva Trust (thebraj.org)
Independent assessment (see `out/phase3/trust_registry_assessment.md`): the homepage/about text claims "a comprehensive digital registry cataloguing all 112+ sacred sthals, 12 Dvadasa Vans, 24 Upavans, Kunds and Ghats with verified GPS coordinates", but the public pages show **30+ verified sthals**, **14** vans listed under a "12 Dvadasa Vans" heading, "6 kunds", "8 padavs" and "44 pilgrim stops"; 32 pages carry coordinates. We request:
1. The registry itself: record list with IDs, names (Hindi + English), category, coordinates **with method, date and surveyor**, and which entries are the "112+".
2. How "verified" is defined and who verified each entry; the trust registration details (Trusts Act registration number, 12A/80G numbers) so the entity can be identified; a named data steward.
3. The source of the scripture citations used (edition, page) — several chapter/verse/page citations on the site could not be checked.
4. Licence for reuse of coordinates/descriptions, and whether they accept corrections from our comparison with OSM.
We do **not** use its donation or 80G claims, and we do not publish any of its text.

### Parikrama organisers (84 Kos / Govardhan / Vrindavan parikrama committees, Vallabha and Gaudiya institutions)
1. Their ordered stop lists and day-wise itineraries (padav sequence, distances), per tradition (Vallabha/Pushtimarg, Gaudiya, others), with permission to cite them as separate traditions.
2. Known route changes (e.g. due to roads/ Yamuna flooding) and the current walking path where it differs from the traditional one.

### Religious institutions maintaining heritage inventories (temples, ashrams, research centres)
1. Their lists of leela sthalis (Krishna and Radha Rani), with textual basis and location description.
2. Permission to use temple names/locations/timings, and a contact for correction.

### The author of the archaeological paper (V. K. Gupta, brajarchaeology.com) and publishers
1. Permission to cite the ordered itineraries and to use the place lists (names + order) in an attributed form; confirmation that the 84 Kos paper is not under a restrictive licence.
2. The detailed exploration reports for the sites inside the 84 Kos outer circuit (Gupta 2013, pp.16-104) and any coordinate lists.

### Brill / Alan W. Entwistle, *Braj, Centre of Krishna Pilgrimage*
Only the catalogue page was read. If the owner wants its ordered stop lists, a licence (or an institutional library copy for private reading) is required before any extraction.

---

## Update 2026-12-10: spiritual-knowledge acquisition

### UPBTVP: padav sthals (precise gap)

**What we found.**
- The Braj Development Plan text gives **36 padav sthals (28 in UP)**.
- The plan's map on PDF p. 187, "Braj Padav Sthals & Pedestrian Route Map with Distances", marks only **12** with the "Padav Sthal (Accomodation)" symbol:
  - in UP: Kosi Kalan, Barsana, Radha Kund, Jatipura, Cheer Ghat, Vrindavan, Lohaban, Mathura, Gokul and Mahaban;
  - in Rajasthan: Kamyavan and Deeg.
  - None are marked in Haryana.
- The DAI deck (p. 15) names Belvan and Bhandirvan, but the map shows no padav symbol at either.

**We ask for:**
1. The list of all 36: name, village, state, and whether each is existing or proposed.
2. GPS coordinates of each camp site.
3. Facilities and capacity.
4. Which sacred stop each padav serves.
5. Which planning document is authoritative where the deck and the map differ.
6. The digitised pedestrian route (the map prints segment distances totalling 361.5 km, 315 km in UP), with its licence.

### Temple trusts and managing bodies: direct confirmation of darshan timings and history

Our timings currently come only from government tourism pages, and those pages disagree with each other. We ask each body below for:
- current darshan and arati timings (summer and winter);
- festival calendar;
- visitor rules;
- a short authorised history;
- permission to use official photographs.

| Temple or site | Managing body |
|---|---|
| Shri Krishna Janmabhoomi | Shri Krishna Janmasthan Seva Sansthan |
| Shri Banke Bihari | Court-appointed High-Powered Committee and the temple's Gosvamis |
| Prem Mandir | Jagadguru Kripalu Parishat |
| Shri Radha Rani (Ladli Ji), Barsana | Managing body not yet identified |
| Govind Dev, Radha Raman, Radha Vallabh, Radha Damodar, Madan Mohan, Rangji, Shahji, Gokulanand, Radha Gopinath and other Vrindavan temples | Their sevaits |
| ISKCON Vrindavan | ISKCON |
| Dwarkadhish, Mathura | Its management |
| Mukharvind and Daan Ghati temples, Govardhan | Their managements |
| Shrinathji (old site), Jatipura | Its management |
| Dauji (Baldeo) temple | Its management |

### Scholars and experts

| Who | What we ask them to review |
|---|---|
| **Gaudiya scholars** (e.g. Gaudiya Vedanta Publications / BVMLU, Jiva Institute, Vrindavan Research Institute) | (a) Permission to use the extracted facts and page references from *Sri Vraja-mandala Parikrama*. (b) Our tradition statements for Gaudiya sites. (c) An edition of the *Vraja-bhakti-vilasa*: Jiva Grantha Mandira holds only an unedited transliteration. |
| **Pushtimarg scholars** (Vallabha sampradaya institutions, Nathdwara and Gokul) | The baithak list, the Shrinathji/Govardhan history, and the Kesava Deva image tradition, where Growse conflicts with Pushtimarg tradition. |
| **Sanskrit experts** | Our AI-generated summaries and verse references for *Bhagavata Purana* Book X and the *Garga Samhita*. All are labelled "awaiting Sanskrit expert review". |
| **Local Braj historians** | The discovery queue: historical names in Growse (1883) and the guide that we could not match to a modern place, especially Growse's village names and the guide's pastime spots. |
| **Language reviewers (Hindi, Gujarati)** | The glossary (`research/glossary/braj_glossary.json`), 1,071 machine-transliterated names, and all Hindi/Gujarati profile text. |

### Still open from earlier requests

- UPBTVP terms of use and the 118 coordinate corrections.
- Braj Foundation survey data.
- INTACH listings.
- Braj Dham Seva Trust registry.
- V. K. Gupta's permission.
- Brill/Entwistle licence.
- A complete public-domain scan of Dutt's *Bhagavata*, Book X chapters 7–90 (HathiTrust record 012507010; it needs checking in a normal browser).

## Padav/route data (update 2026-12-10)

A second public-source pass (UPBTVP, Mathura district, thebraj.org, Braj Foundation, brajarchaeology.com, Bharatkosh, press) found no document that names the 36 government-designated padav sthals, gives the official day-wise route, or lists camps and facilities. We still need, from the UP Braj Teerth Vikas Parishad (Mathura office) and the district administrations of Mathura, Bharatpur/Deeg (Rajasthan) and Palwal (Haryana): (1) the official numbered list of all 36 padav sthals with Hindi names, village, tehsil, district, state; (2) the day-wise route of the 2022 yatra (17-23 April 2022, 401 km, 32 padavs, 43 villages) and the intended 84 kos circuit; (3) the camps and facilities at each padav (shelter, water, toilets, medical), kept separate from the padav designation; (4) point or polygon coordinates for each padav and the route as a GIS layer (KML/shapefile) with licence terms; (5) the list of the 12 vans and 24 upvans that UPBTVP uses, and a statement of which tradition it follows (Gaudiya, Pushtimarg or other). Also needed: the Parishad's terms of use for upbtvp.in text and images; a text-extractable copy of the brajarchaeology.com PDF "Braj 84-Kos Parikrama: History, Tradition and Archaeology" with written permission; and, from Braj Foundation, whatever padav or van survey it holds. INTACH's page (architecturalheritage.intach.org/?p=309) could not be read because its TLS certificate has expired; INTACH should be asked for the listing directly.
