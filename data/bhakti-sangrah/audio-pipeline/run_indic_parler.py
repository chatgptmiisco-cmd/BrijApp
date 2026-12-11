"""PREPARED, NOT RUN: Indic Parler-TTS (ai4bharat/indic-parler-tts, Apache-2.0, gated on Hugging Face).
Needs YOU to: (1) create/sign in to a Hugging Face account, (2) open https://huggingface.co/ai4bharat/indic-parler-tts and accept the access terms,
(3) run `huggingface-cli login` yourself (the token stays on your machine), (4) free ~4 GB of disk, (5) pip install git+https://github.com/huggingface/parler-tts.git
Then: python run_indic_parler.py   -> writes WAVs to ../audio-poc/_indic-parler-raw/ ; run build_poc-style mastering afterwards.
Written from the model card API from memory; verify against the card after accepting. Uses the model's own named speakers, no voice cloning."""
import json, os, sys, torch, soundfile as sf
from parler_tts import ParlerTTSForConditionalGeneration
from transformers import AutoTokenizer
H = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(H, "..", "audio-poc", "_indic-parler-raw"); os.makedirs(OUT, exist_ok=True)
sys.stdout.reconfigure(encoding="utf-8")
texts = json.load(open(os.path.join(H, "texts.json"), encoding="utf-8"))
M = "ai4bharat/indic-parler-tts"
model = ParlerTTSForConditionalGeneration.from_pretrained(M).to("cpu")
tok = AutoTokenizer.from_pretrained(M); dtok = AutoTokenizer.from_pretrained(model.config.text_encoder._name_or_path)
# Speaker names must be taken from the model card's list (Hindi male/female speakers); these two are PLACEHOLDERS to confirm.
DESC = {"male": "A male speaker with a calm, deep, slow and devotional voice delivers a prayer in a very clear, close-sounding recording with no background noise.",
        "female": "A female speaker with a calm, warm, slow and devotional voice delivers a prayer in a very clear, close-sounding recording with no background noise."}
for comp, t in texts.items():
    if comp.startswith("_"): continue
    prompt = " ".join(t["phrases"])
    for v, d in DESC.items():
        di = dtok(d, return_tensors="pt"); pi = tok(prompt, return_tensors="pt")
        with torch.no_grad(): g = model.generate(input_ids=di.input_ids, attention_mask=di.attention_mask, prompt_input_ids=pi.input_ids, prompt_attention_mask=pi.attention_mask)
        sf.write(os.path.join(OUT, f"{comp}__{v}.wav"), g.cpu().numpy().squeeze(), model.config.sampling_rate); print("wrote", comp, v)
