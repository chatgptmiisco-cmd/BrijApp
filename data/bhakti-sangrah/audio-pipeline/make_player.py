"""Builds audio-poc/index.html (+ manifest.json) from manifest-generated.json and the originals. Run after build_poc.py."""
import json, os, re, subprocess, hashlib, sys
sys.stdout.reconfigure(encoding="utf-8")
import imageio_ffmpeg
FF = imageio_ffmpeg.get_ffmpeg_exe()
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "audio-poc")
def dur(p):
    r = subprocess.run([FF, "-hide_banner", "-i", p], capture_output=True, text=True).stderr
    d = re.search(r"Duration: (\d+):(\d+):([\d.]+)", r); return round(int(d[1]) * 3600 + int(d[2]) * 60 + float(d[3]), 1)
def sha(p): return hashlib.sha256(open(p, "rb").read()).hexdigest()
NO = dict(audioGenerated=False, licenceVerified=False, textVerified=False, pronunciationReviewed=False, qualityReviewed=False, playbackTestedDevice=False, approvedForProduction=False, rejected=False)
ORIG = [
 ("gayatri-mantra", "gayatri-mantra_cc0_rameshvar_2021.wav", "Gayatri Mantra, 'pronunciation respectful of text, tones and tenses' (Commons, 2021)", "Rameshvar (uploader, own work)", "CC0 1.0", "https://commons.wikimedia.org/wiki/File:Gayatri_Mantra_as_it_is_2021_02_13_05_48_+.wav", "Licence clean (CC0; sha1 matches Commons). Best Gayatri candidate so far; still needs a Sanskrit reviewer.", True),
 ("gayatri-mantra", "gayatri-mantra_cc0_wilfredor.ogg", "Gayatri mantra (Commons 'Gayatri mantra.ogg')", "Wilfredo Rodriguez (uploader, 'own work'); speaker not stated", "CC0 1.0", "https://commons.wikimedia.org/wiki/File:Gayatri_mantra.ogg", "Licence clean. Speaker and pronunciation unknown. Candidate.", True),
 ("om-namah-shivaya", "om-namah-shivaya_ccbysa4_shivsahil.wav", "Om Namah Shivaya (Commons)", "शिव साहिल", "CC BY-SA 4.0", "https://commons.wikimedia.org/wiki/File:Om_Namah_Shivaya_audio.wav", "LOCAL COMPARISON ONLY. Share-alike: needs legal review before any use.", False),
 ("hare-krishna-mahamantra", "hare-krishna_pd_ravanari.mp3", "Hare Krishna kirtan, 7:22 (archive.org)", "Ravanari", "Public-domain dedication (archive.org licenseurl)", "https://archive.org/details/Sankrit-Bhajan-Kirtan", "Uploader appears to be the performer; written confirmation still needed. Candidate.", True),
 ("mahamrityunjaya-mantra", "mahamrityunjaya_fal_rameshvar.ogg", "Mahamrityunjaya (Commons 'Mrityunjaya.ogg')", "Rameshvar", "Free Art Licence 1.3 (copyleft)", "https://commons.wikimedia.org/wiki/File:Mrityunjaya.ogg", "LOCAL COMPARISON ONLY. Copyleft: needs legal review. Uploader says pronunciation 'respectful of text, tones'.", False),
 ("om-namah-shivaya", "om_cc0_titodutta.ogg", "Om pronunciation (Commons 'Om.ogg')", "Tito Dutta", "CC0 1.0", "https://commons.wikimedia.org/wiki/File:Om.ogg", "1.3 s 'Om' only, not the full mantra. Shown for reference.", True),
]
import glob
items = []
for mf in sorted(glob.glob(os.path.join(OUT, "manifest-*.json"))):
    items += json.load(open(mf, encoding="utf-8"))["items"]
for comp, f, title, who, lic, url, note, ok in ORIG:
    p = os.path.join(OUT, "originals", f)
    items.append(dict(id=f"{comp}/original/{f}", compositionId=comp, kind="original", engine="Human recording", voiceType="human", variant=title, path=f"originals/{f}",
      bytes=os.path.getsize(p), sha256=sha(p), format=os.path.splitext(f)[1][1:].upper(), params={"performer": who, "sourceUrl": url}, durationSec=dur(p), lufs=None, truePeakDb=None,
      licence=lic, status=dict(NO, licenceVerified=ok), note=note))
json.dump(dict(items=items), open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
TITLES = {"gayatri-mantra": "Gayatri Mantra — गायत्री मंत्र", "om-namah-shivaya": "Om Namah Shivaya — ॐ नमः शिवाय", "radhe-radhe-naam-jaap": "Radhe Radhe Naam Jaap — राधे राधे नाम जप",
          "hare-krishna-mahamantra": "Hare Krishna Mahamantra — हरे कृष्ण महामंत्र", "mahamrityunjaya-mantra": "Mahamrityunjaya Mantra — महामृत्युंजय मंत्र"}
texts = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "texts.json"), encoding="utf-8"))
html = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "player_template.html"), encoding="utf-8").read()
html = html.replace("__MANIFEST__", json.dumps(items, ensure_ascii=False)).replace("__TITLES__", json.dumps(TITLES, ensure_ascii=False)).replace("__TEXTS__", json.dumps({k: v for k, v in texts.items() if not k.startswith("_")}, ensure_ascii=False))
open(os.path.join(OUT, "index.html"), "w", encoding="utf-8").write(html); print("player built", len(items), "items")
