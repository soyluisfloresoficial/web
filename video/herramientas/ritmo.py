"""
Ajusta el ritmo de una locución de avatar: deja las pausas en ~0,15 s, acelera un poco si
se pide una duración objetivo (máximo 1,10x) y exporta a 30 fps.
Uso: python3 herramientas/ritmo.py entrada.mp4 salida.mp4 [--objetivo 57.5]
"""
import argparse, re, subprocess
p = argparse.ArgumentParser()
p.add_argument("src"); p.add_argument("dst"); p.add_argument("--objetivo", type=float, default=57.5)
a = p.parse_args()
D = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", a.src], capture_output=True, text=True).stdout)
out = subprocess.run(["ffmpeg", "-i", a.src, "-af", "silencedetect=noise=-38dB:d=0.28", "-f", "null", "-"], capture_output=True, text=True).stderr
st = [max(0, float(x)) for x in re.findall(r"silence_start: (-?[0-9.]+)", out)]
en = [float(x) for x in re.findall(r"silence_end: ([0-9.]+)", out)] + [D]
keep, cur = [], 0.0
for s, e in zip(st, en):
    if s < 0.05: cur = max(0, e - 0.07); continue
    if e >= D - 0.05: keep.append((cur, min(s + 0.3, D))); cur = None; break
    keep.append((cur, s + 0.08)); cur = e - 0.07
if cur is not None: keep.append((cur, D))
total = sum(y - x for x, y in keep)
v = min(1.10, max(1.0, total / a.objetivo))
f = []
for i, (x, y) in enumerate(keep):
    f.append(f"[0:v]trim={x:.3f}:{y:.3f},setpts=PTS-STARTPTS[v{i}];[0:a]atrim={x:.3f}:{y:.3f},asetpts=PTS-STARTPTS,afade=t=in:d=0.012,afade=t=out:st={max(0, y - x - 0.012):.3f}:d=0.012[a{i}]")
f.append("".join(f"[v{i}][a{i}]" for i in range(len(keep))) + f"concat=n={len(keep)}:v=1:a=1[v][a];[v]setpts=PTS/{v:.4f},fps=30[vo];[a]atempo={v:.4f}[ao]")
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", a.src, "-filter_complex", ";".join(f), "-map", "[vo]", "-map", "[ao]", "-c:v", "libx264", "-crf", "16", "-preset", "fast", "-c:a", "aac", "-b:a", "256k", a.dst], check=True)
print(f"{D:.2f} s -> {total / v:.2f} s (velocidad {v:.3f}, {len(keep)} tramos)")
