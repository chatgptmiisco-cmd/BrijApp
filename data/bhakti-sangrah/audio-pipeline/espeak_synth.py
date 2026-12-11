"""eSpeak-NG synthesis via ctypes (baseline engine). Engine: GPL-3.0; synthesized output is not covered by the engine licence
(espeak-ng documents no restriction on generated speech) but legal sign-off is still listed as an open item in the report."""
import ctypes, os, wave, numpy as np
import espeakng_loader
_lib = ctypes.CDLL(espeakng_loader.get_library_path())
CB = ctypes.CFUNCTYPE(ctypes.c_int, ctypes.POINTER(ctypes.c_short), ctypes.c_int, ctypes.c_void_p)
_buf = []
def _cb(wav, n, ev):
    if wav and n > 0: _buf.append(np.ctypeslib.as_array(wav, shape=(n,)).copy())
    return 0
_cbf = CB(_cb)
_lib.espeak_Initialize.restype = ctypes.c_int
SR = _lib.espeak_Initialize(2, 0, espeakng_loader.get_data_path().encode(), 0)
assert SR > 0, SR
_lib.espeak_SetSynthCallback(_cbf)
def synth(text, voice="hi", rate=120, pitch=50, rng=50, vol=100):
    """Returns float32 mono array at SR. rate = words/min, pitch 0-99, rng (pitch range) 0-99; rng=0 gives a monotone chant."""
    _buf.clear()
    assert _lib.espeak_SetVoiceByName(voice.encode()) == 0, voice
    _lib.espeak_SetParameter(1, rate, 0); _lib.espeak_SetParameter(2, vol, 0)
    _lib.espeak_SetParameter(3, pitch, 0); _lib.espeak_SetParameter(4, rng, 0)
    b = text.encode("utf-8")
    _lib.espeak_Synth(b, len(b) + 1, 0, 0, 0, 1, None, None)
    _lib.espeak_Synchronize()
    return (np.concatenate(_buf).astype(np.float32) / 32768.0) if _buf else np.zeros(0, np.float32)
def write_wav(path, x, sr=None):
    sr = sr or SR
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
if __name__ == "__main__":
    import sys; sys.stdout.reconfigure(encoding="utf-8")
    print("sample rate", SR)
    for v in ("hi+m3", "hi+f3"):
        x = synth("ॐ नमः शिवाय", v, 100, 45, 0); write_wav(f"test_{v.replace('+','_')}.wav", x); print(v, len(x) / SR, "s")
