"""
Alinea el guion exacto con la voz: transcribe con Whisper solo para obtener tiempos y
pone las palabras del guion (nunca las que Whisper oyó mal). Formato Caption de Remotion.

Uso (desde video/):
    python3 herramientas/alinear.py publico/medios/avatar.mp4 guion.txt src/lf/videos/subtitulos/x.json [--modelo medium]
Avisa de las palabras que Whisper no reconoció, para revisar si las dijo mal la voz.
"""
import argparse, difflib, json, re, subprocess, unicodedata
import numpy as np
from faster_whisper import WhisperModel

n = lambda t: re.sub(r"[^a-z0-9]", "", "".join(c for c in unicodedata.normalize("NFD", t.lower()) if unicodedata.category(c) != "Mn"))
p = argparse.ArgumentParser()
p.add_argument("video"); p.add_argument("guion"); p.add_argument("salida"); p.add_argument("--modelo", default="medium")
a = p.parse_args()
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", a.video, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
audio = np.frombuffer(raw, np.float32)
segs, _ = WhisperModel(a.modelo, compute_type="int8").transcribe(audio, language="es", word_timestamps=True)
oido = [(w.word.strip(), w.start, w.end) for s in segs for w in s.words]
guion = open(a.guion, encoding="utf-8").read().split()
print("OÍDO:", " ".join(w for w, _, _ in oido))
fin = len(audio) / 16000
res = [None] * len(guion)
sm = difflib.SequenceMatcher(None, [n(w) for w in guion], [n(w) for w, _, _ in oido], autojunk=False)
for tag, i1, i2, j1, j2 in sm.get_opcodes():
    if tag == "equal":
        for k in range(i2 - i1):
            res[i1 + k] = oido[j1 + k][1:]
    elif i2 > i1:
        t0 = oido[j1][1] if j2 > j1 else (oido[j1 - 1][2] if j1 else 0)
        t1 = oido[j2 - 1][2] if j2 > j1 else (oido[j1][1] if j1 < len(oido) else fin)
        pesos = [len(w) for w in guion[i1:i2]]; c = t0
        for k, q in enumerate(pesos):
            d = (t1 - t0) * q / sum(pesos); res[i1 + k] = (c, c + d); c += d
        print("REVISAR:", " ".join(guion[i1:i2]), "| oído:", " ".join(w for w, _, _ in oido[j1:j2]), f"| {t0:.2f}-{t1:.2f} s")
caps = [{"text": " " + w, "startMs": round(s * 1000), "endMs": round(e * 1000), "timestampMs": round((s + e) * 500), "confidence": None} for w, (s, e) in zip(guion, res)]
json.dump(caps, open(a.salida, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
print(f"{len(caps)} palabras, {fin:.2f} s")
