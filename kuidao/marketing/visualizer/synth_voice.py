"""Voice-over with Kokoro (open-source), sentence by sentence, plus timing and captions.

Usage: python synth_voice.py /path/to/kokoro-v1.0.onnx /path/to/voices-v1.0.bin
Needs: pip install kokoro-onnx soundfile, and ffmpeg on PATH.
Writes voiceover/<vid>-<n>.wav, timing.json, timing.js and public/brand/cercana-<vid>.vtt.
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

HERE = Path(__file__).parent
OUT = HERE / "voiceover"
BRAND = HERE / "../../public/brand"
CERCANA = "sɛɾkˈɑnə"  # Spanish pronunciation, ser-KAH-na, every time
GAP = 0.34            # pause between two sentences of one scene
LEAD, TAIL = 0.45, 0.75

k = Kokoro(sys.argv[1], sys.argv[2])
# American English: af_bella. Spanish: ef_dora with Latin American pronunciation.
VOICES = {"en": ("af_bella", "en-us"), "es": ("ef_dora", "es-419")}

def say(text, speed, lang):
    voice, loc = VOICES[lang]
    ph = k.tokenizer.phonemize(text, loc)
    if lang == "en":  # the Spanish voice already says it right
        ph = ph.replace(k.tokenizer.phonemize("Cercana", loc).strip().rstrip("."), CERCANA)
    a, sr = k.create(ph, voice=voice, speed=speed, lang=loc, is_phonemes=True)
    nz = np.where(np.abs(a) > 0.008)[0]
    a = a[max(0, nz[0] - int(.03 * sr)): nz[-1] + int(.12 * sr)].copy()
    f = int(.02 * sr); a[:f] *= np.linspace(0, 1, f); a[-f:] *= np.linspace(1, 0, f)
    return a, sr

def polish(src, dst):
    # Light touch only: rumble cut, a little warmth, gentle compression. No added echo.
    af = "highpass=f=70,equalizer=f=200:t=q:w=1:g=1.5,equalizer=f=5000:t=q:w=1.4:g=-2,acompressor=threshold=-20dB:ratio=2:attack=12:release=160"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(src), "-af", af, "-ar", "44100", "-ac", "1", "-sample_fmt", "s16", str(dst)], check=True)

MINS = {"agency": [3.4, 5.0, 6.2, 6.4, 5.6, 5.6, 5.4], "caregiver": [3.4, 6.0, 7.0, 4.8, 5.2, 3.2, 5.4]}
MINS["agency-es"] = MINS["agency"]
stamp = lambda t: f"{int(t // 60):02d}:{t % 60:06.3f}"
T = {}
for vid, scenes in json.load(open(OUT / "scripts.json")).items():
    lang = "es" if vid.endswith("-es") else "en"
    t, sc, vo, cues = 0.0, [], [], []
    for i, lines in enumerate(scenes):
        buf, pos = [], 0.0
        for j, line in enumerate(lines):
            a, sr = say(line, 0.96 if j % 2 == 0 else 0.92, lang)
            if j: buf.append(np.zeros(int(GAP * sr))); pos += GAP
            cues.append([round(t + LEAD + pos, 2), round(t + LEAD + pos + len(a) / sr, 2), line])
            buf.append(a); pos += len(a) / sr
        raw = OUT / f"{vid}-{i}.raw.wav"
        sf.write(raw, np.concatenate(buf), sr); polish(raw, OUT / f"{vid}-{i}.wav"); raw.unlink()
        L = max(MINS[vid][i], LEAD + pos + TAIL)
        sc.append([round(t, 2), round(t + L, 2)]); vo.append(round(t + LEAD, 2)); t += L
    T[vid] = {"scenes": sc, "vo": vo, "cues": cues, "total": round(t, 2)}
    fix = lambda s: s.replace("cercana dot A I", "cercana.ai").replace("reply one", "reply 1").replace("con el número uno", "con el número 1")
    (BRAND / f"cercana-{vid}.vtt").write_text("WEBVTT\n\n" + "\n\n".join(f"{stamp(a)} --> {stamp(b + .2)}\n{fix(s)}" for a, b, s in cues) + "\n")
    print(vid, T[vid]["total"], sc)
json.dump(T, open(HERE / "timing.json", "w"), indent=1)
(HERE / "timing.js").write_text("window.TIMING=" + json.dumps(T) + ";")
