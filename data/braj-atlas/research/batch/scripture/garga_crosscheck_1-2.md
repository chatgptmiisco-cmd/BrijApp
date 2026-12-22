# Garga Samhita, Khandas 1-2: Wikisource numbering compared with the 1892 edition (OCR)

- **Edition used for `garga_k1-2.jsonl`:** the Sanskrit Wikisource transcription (`raw/garga_samhita/garga_samhita_sa_wikisource.json`). The Wikisource header names no printed source edition. The text is under CC BY-SA 4.0.
- **Compared with:** the Shri Venkateshvara Press edition, Bombay, samvat 1949 (1892-93), public domain. I used the Internet Archive OCR, `raw/garga_samhita/garga_samhita_1892_venkateshvara_djvu.txt`.
- **Method:** I found each chapter colophon in the OCR and read the last verse number printed before it. I compared that number and the colophon title with the Wikisource page.
- **Limits of the method:**
  - The OCR is noisy. Digits are sometimes misread (for example "२४" for ३४), and some colophons are unreadable or missing.
  - The scan has pages out of order, and at least one page appears twice: the Vrindavana Khanda ch. 21 colophon occurs at OCR lines 5957 and 6003.
  - A matching final verse number shows that the numbering agrees in total. It does not prove the verses agree one for one.

## Goloka Khanda (1): numbering agrees

Wikisource and 1892 both have 20 chapters. The 1892 khanda ends with the line "iti ... golokakhaṇḍaḥ samāptaḥ" at OCR line 3598.

| Ch | Colophon title (WS / 1892) | Last verse in WS | Last verse in 1892 (OCR line) | Result |
|---|---|---|---|---|
| 1 | kṛṣṇamāhātmyavarṇana / same | 34 | 34 (1013) | agrees |
| 2 | golokadhāmavarṇana / same | 57 | 57 (1239) | agrees |
| 4 | WS: bhagavadbrahmasaṃvāde ...; 1892: "...udyogapraśna..." (partly illegible) | 68 | 68 (1510) | agrees |
| 6 | kaṃsabalavarṇana / same | 64 | 64 (1770) | agrees |
| 7 | WS: kaṃsadigvijayavarṇana; 1892: digvijayavarṇana | 55 | 55 (1908) | agrees |
| 8 | śrīrādhikājanmavarṇana / same | 30 | 30 (2054) | agrees |
| 9 | vasudevavivāhavarṇana / same | 21 | 21 (2109) | agrees |
| 10 | balabhadrajanmavarṇana / same | 45 | 45 (2250) | agrees |
| 12 | śrīnandamahotsavavarṇana / same | 51 | 51 (2574) | agrees |
| 13 | pūtanāmokṣa / same | 34 | 34, OCR misread as "२४" (2716) | agrees |
| 15 | WS: nandapatnyāḥ viśvarūpa...; 1892: viśvarūpadarśanaṃ nandapatnyāḥ śrīkṛṣṇanāmakaraṇaṃ | 73 | 73 (3089) | agrees |
| 16 | śrīrādhikāvivāhavarṇana / same | 56 | colophon found (3272); verse number not read | chapter number agrees |
| 18 | brahmāṇḍadarśana / same | 20 | colophon found (3415); verse number not read | chapter number agrees |
| 19 | yamalārjunabhaṅga / same | 33 | 33 (3474) | agrees |
| 20 | WS: bhagavajjanmavarṇana...; 1892: "...brahmāṇḍagolokadarśanaṃ ... stotrakaraṇaṃ" (partly illegible) | 40 | 40 (3592) | agrees |

Where the OCR could be read, Goloka Khanda chapter and verse numbering is the same in both texts. The Wikisource gaps of a missing printed number (1.13 has no v.33; 1.14 has no v.64) were not checked verse by verse against the OCR.

## Vrindavana Khanda (2): chapter numbering does NOT agree

Wikisource has 26 chapter pages. The 1892 edition has 27 chapters, closing at OCR line 6684 with "...viraja-nadī-samudrotpatti-varṇanaṃ nāma saptaviṃśo'dhyāyaḥ ॥ 27 ॥", followed by "śrīvṛndāvanakhaṇḍaṃ samāptam".

| WS ch | WS content | Last verse in WS | 1892 ch | Last verse in 1892 | Result |
|---|---|---|---|---|---|
| 1 | coming to Vrindavana; glory of Vraja over Prayaga | 55 | 1 | 55 | agrees in number. The 1892 colophon is read as "nandasannandasaṃvāde kālindyāgamanavarṇanaṃ nāma prathamo" (title as OCR'd), against the WS colophon "vṛndāvana āgamano...". |
| 2 | girirājotpatti | 51 | 2 | 51 | agrees |
| 3 | kālindyāgamana | 37 | 3 | 37 | agrees |
| 4 | vatsāsuramokṣa | 30 | 4 | 30 | agrees |
| 5 | bakāsuramokṣa | 44 | 5 | 44 (the colophon's own number is misread as "७६") | agrees |
| 6 | aghāsuramokṣa, then Yashoda's fear and the gifts (WS vv. 1-28) | 28 | 6 + 10 | ch. 6 is c. 15-16; ch. 10 is c. 12-13 | **differs.** 1892 prints the Yashoda/gifts passage as a separate ch. 10, whose colophon is read as "bakāsuramokṣo nāma daśamo'dhyāyaḥ". |
| 7 | vatsavatsapālaharaṇa | 34 | 7 | 34 | agrees |
| 8 | **holds the Dhenuka text** (older transcription; colophon "dhenukāsuramokṣo nāmāṣṭamo'dhyāyaḥ"; 40 verses) | 40 | 8 | 52 | **differs.** 1892 ch. 8 is "śrīkṛṣṇadarśanavarṇana": Krishna becomes the calves and boys, and Brahma sees them as Krishna. This chapter is **missing from Wikisource**. |
| 9 | brahmastuti | 59 | 9 | 59 | agrees |
| 10 | gocāraṇa | 28 | 11 | 28 | text agrees; WS chapter = 1892 chapter - 1 |
| 11 | dhenukāsuramokṣa | 40 | 12 | 40 | text agrees; offset -1 |
| 12 | kāliyadamana, dāvāgnipāna | 33 | 13 | 33 | text agrees; offset -1 |
| 13 | śeṣopākhyāna | 35 | 14 | 35 | text agrees; offset -1 |
| 14 | kāliyopākhyāna | 32 | 15 | 33 | offset -1; 1892 has one verse more (not resolved: possibly an OCR artefact or a verse split differently) |
| 15 | rādhākṛṣṇapremodyoga | 39 | 16 | 39 | offset -1; agrees |
| 16 | tulasīpūjana | 39 (WS prints no v.27) | 17 | 38 | offset -1. The counts match because WS skips the number 27. |
| 17 | rādhākṛṣṇasaṃgama | 41 | 18 | 41 | offset -1; agrees |
| 18 | śrīkṛṣṇacandradarśana | 37 | 19 | 37 | offset -1; agrees |
| 19 | rāsakrīḍā | 41 | 20 | 41 (OCR "४9") | offset -1; agrees |
| 20 | rāsa: Bahula, Tala, Kumud and Madhuvana | 41 | 21 ("govardhana-bahula-tāla-kumud-madhuvana-vihāra") | 41 | offset -1; agrees |
| 21 | rāsa: Kamavana, Kokilavana, Nandishvara | 41 | 22 ("kāmavana-kokilavana-vihāra") | not read | offset -1 |
| 22 | rāsakrīḍā | 39 | 23 | 38 | offset -1; differs by one verse (not resolved). The WS page heading itself carries the marker "२.२२(२.१९)". |
| 23 | śaṅkhacūḍavadha | 47 | 24 | 47 | offset -1; agrees |
| 24 | āsuryupākhyāna | 50 | 25 | 50 | offset -1; agrees |
| 25 | śiva-āsuri stavana | 38 | 26 | 38 | offset -1; agrees |
| 26 | Viraja river and the oceans; end of the khanda | 46 | 27 | 45 | offset -1; differs by one verse (not resolved) |

### Consequences for users of `garga_k1-2.jsonl`

1. Every `ref` in the JSONL uses **Wikisource** chapter and verse numbers. For Vrindavana Khanda chapters 10-26, the 1892 printed chapter number is the Wikisource number + 1.
2. Two Vrindavana Khanda chapters are not in Wikisource as their own chapters:
   - 1892 ch. 8 (Brahma's vision) is missing entirely.
   - 1892 ch. 10 (Yashoda's fear and the gifts) is run into WS ch. 6.
3. The WS ch. 8 record describes the page as it is: it holds the Dhenuka text, which duplicates WS ch. 11. The records for VK 6 and VK 8 carry notes saying this.
4. One extra Wikisource page is not linked from the khanda index: `गर्गसंहिता/खण्डः २ (वृन्दावन खण्ड)/अध्याय १०`, pageid 15258, revid 97546. It is another transcription of the Śeṣa story (WS ch. 13 = 1892 ch. 14), and its colophon calls it the tenth chapter. Like the WS ch. 8 page, it is numbered differently from both series. No records were made from it.
5. Verse ranges for Vrindavana Khanda chapters 14, 22 and 26 may be off by one against the 1892 print. Verse-level alignment there needs the page images, not the OCR.

Status: AI comparison of an uncorrected OCR - awaiting Sanskrit expert review.
