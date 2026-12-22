# bhajan-worker

Audio worker for Mera Bhajan. Independent of the mobile app; run from the command line.

```
pip install -r requirements.txt
set PYTHONPATH=.          (PowerShell: $env:PYTHONPATH='.')
python -m bhajan_worker.cli demo --out out                       # SYNTHETIC test voice (not a real singer)
python -m bhajan_worker.cli mode-a out/original-recording.wav --out out --style braj --tonic D
python -m bhajan_worker.cli mode-b real.wav --lyrics lyrics.txt --out out --style braj   # needs ACESTEP_URL
python -m pytest tests
```
FFmpeg is bundled via imageio-ffmpeg (set FFMPEG_BIN to use another). Mode A (`mode_a.py`) is deterministic and runs on
CPU; Mode B (`mode_b.py`) needs an ACE-Step server (`deploy/modal_mode_b.py` runs it on a Modal GPU, untested). See
`docs/MERA_BHAJAN_PROVIDERS.md` for choices, licences and costs. Outputs are checked by `validate.py` for technical
faults only; human listening is still required. Set `ACESTEP_URL` / `ACESTEP_API_KEY` as server environment variables,
never in the mobile app.
