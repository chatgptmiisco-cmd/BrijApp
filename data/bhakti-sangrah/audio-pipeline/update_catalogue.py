"""Merges texts.json (5 POC texts) and the 20-composition acquisition plan into catalogue.json. Idempotent."""
import json, os, sys
sys.stdout.reconfigure(encoding="utf-8")
H = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(H, "..")
cat = json.load(open(os.path.join(D, "catalogue.json"), encoding="utf-8")); texts = json.load(open(os.path.join(H, "texts.json"), encoding="utf-8"))
# id -> (priority rank, approach, reason)
P = {
 "gayatri-mantra": (1, "HUMAN_RECORDING (Vedic reciter) + existing CC0 recordings as stopgap candidates", "Vedic mantra: svara matters; CC0 recording by Rameshvar exists (needs reviewer). Jaap clip from human recording."),
 "mahamrityunjaya-mantra": (2, "HUMAN_RECORDING (Vedic reciter)", "Vedic; only FAL (copyleft) recording found; no clean one."),
 "radhe-radhe-naam-jaap": (3, "HUMAN_RECORDING (Braj devotee/temple) - highest priority for authenticity", "No free recording exists. Short, so cheap to commission; synthesis is not acceptable for the central Braj name."),
 "hare-krishna-mahamantra": (4, "EXISTING_OPEN (PD kirtan, pending creator confirmation) + HUMAN_RECORDING for a clean single-repetition clip", "Long kirtan exists; tap clip needs a clean 1-repetition recording."),
 "om-namah-shivaya": (5, "HUMAN_RECORDING (jaap clip) ; BY-SA recording only after legal review", "Short mantra; easy to record well."),
 "shri-ram-naam-jaap": (6, "HUMAN_RECORDING", "Naam jaap; catalogue id: shri-ram-jai-ram-jai-jai-ram / sita-ram-naam-jaap."),
 "hanuman-chalisa": (7, "HUMAN_RECORDING (singer/reciter, ~8 min) ; TTS not recommended", "Long, rhythmic, devotional; no free recording found."),
 "om-chanting": (8, "EXISTING_OPEN (Om.ogg CC0, 1.3 s) for tap clip + HUMAN_RECORDING for long meditation", "Single Om clip is clean today."),
 "om-jai-jagdish-hare": (9, "HUMAN_RECORDING (singer); text attributed to Shardha Ram Phillauri (d. 1881) so text is likely public domain, any tune needs checking", "Tune rights must be checked."),
 "aarti-kunj-bihari-ki": (10, "HUMAN_RECORDING (Braj temple singer) ; Braj priority", "Core Braj aarti."),
 "vakratunda-mahakaya": (11, "HUMAN_RECORDING or reviewed synthesis for voice-only", "Short shloka."),
 "guru-brahma-guru-vishnu": (12, "EXISTING candidate (Swami Atmananda, on hold) or HUMAN_RECORDING", "Contact uploader/organisation for authority."),
 "saraswati-vandana": (13, "HUMAN_RECORDING", "Traditional verse; singer or reciter."),
 "shiv-tandav-stotram": (14, "HUMAN_RECORDING (skilled reciter; fast metre) ; TTS not acceptable", "Complex metre."),
 "madhurashtakam": (15, "HUMAN_RECORDING (Braj/Pushtimarg singer)", "Braj priority; Vallabhacharya text."),
 "radha-kripa-kataksha-stotra": (16, "HUMAN_RECORDING (Braj singer)", "Long stotra; text variants exist: choose one tradition and record the choice."),
 "shri-krishna-sharanam-mama": (17, "HUMAN_RECORDING; reviewed synthesis possible for the jaap clip only after engine approval", "Short naam mantra."),
 "asato-ma-sadgamaya": (18, "HUMAN_RECORDING or reviewed synthesis (voice-only)", "Short Upanishadic verse."),
 "sarve-bhavantu-sukhinah": (19, "HUMAN_RECORDING or reviewed synthesis (voice-only)", "Short verse; confirm exact source text first."),
 "shanti-path": (20, "HUMAN_RECORDING (Vedic reciter)", "Vedic shanti mantras; svara."),
}
alias = {"shri-ram-naam-jaap": "shri-ram-jai-ram-jai-jai-ram"}
by = {e["id"]: e for e in cat["entries"]}
for k, (rank, ap, why) in P.items():
    e = by.get(alias.get(k, k)); assert e, k
    e["productionTarget20"] = dict(rank=rank, approach=ap, reason=why)
for k, t in texts.items():
    if k.startswith("_"): continue
    e = by[k]; e["text"] = dict(original=" । ".join(t["phrases"]), script="devanagari", transliteration=t["translit"], meaning=None, reviewStatus="cross_checked_against_wikisource_NOT_scholar_verified",
        sourceReferences=t["sources"], knownVariations=t["variations"], status=dict(sourceVerified=False, textVerified=False, translationReviewed=False, pronunciationReviewed=False, approvedForProduction=False))
cat["schema"] = 2; cat["note"] = "Draft catalogue (146 entries). 5 POC texts merged; all verification flags false. 20 entries carry productionTarget20."
json.dump(cat, open(os.path.join(D, "catalogue.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
inv = json.load(open(os.path.join(D, "audio-inventory.json"), encoding="utf-8"))
if not any(a["id"] == "cand-gayatri-rameshvar-cc0" for a in inv["assets"]):
    inv["assets"].insert(1, dict(id="cand-gayatri-rameshvar-cc0", compositionId="gayatri-mantra", title="Gayatri Mantra as it is 2021 (Commons)", performer="Rameshvar", copyrightOwner="Rameshvar (own work)", licence="CC0 1.0",
      licenceUrl="https://creativecommons.org/publicdomain/zero/1.0/", attribution="None required", sourceUrl="https://commons.wikimedia.org/wiki/File:Gayatri_Mantra_as_it_is_2021_02_13_05_48_+.wav",
      downloadUrl="https://upload.wikimedia.org/wikipedia/commons/", sha1="17e2ef5c3d56da357316330ba2cbb061a5c47af2", format="WAV", bytes=1964302, durationSec=22.3, redistribution=True, offlineDownload=True, modification="yes (CC0)",
      verificationDate="2026-12-10", checksumVerified=True, pronunciationReview="NOT DONE", deviceTested="NOT RUN", decision="CANDIDATE", reason="Best Gayatri candidate: CC0, uploader's own work, description says pronunciation respects text and tones. Needs Sanskrit reviewer; 22 s may be one repetition (not yet confirmed by listening)."))
    inv["assets"].append(dict(id="legal-review-copyleft", compositionId="(various)", title="Copyleft recordings found for the POC compositions", licence="CC BY-SA 4.0 (Om Namah Shivaya, Shiv Sahil), Free Art Licence 1.3 (Mahamrityunjaya, Rameshvar), CC BY-SA 3.0 (several Tito Dutta / Ashish itct clips)",
      decision="LEGAL_REVIEW", reason="CC BY-SA: must credit author, link licence, indicate changes, and license ANY adaptation (trimming, looping, mastering, mixing with music) under BY-SA/compatible terms; unmodified streaming/download of the original is simpler. If we mix a BY-SA vocal with music, the mix becomes BY-SA. A free app can live with this, but it is an obligation on every derived file and must be shown in-app. FAL 1.3 is a copyleft licence with similar share-alike effect and is rarely used: lawyer should confirm. Local comparison copies are in audio-poc/originals and are NOT for distribution."))
json.dump(inv, open(os.path.join(D, "audio-inventory.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("ok", sum(1 for e in cat["entries"] if "productionTarget20" in e), "priority entries")
