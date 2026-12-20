"""Ohmio: master de los efectos de SoundCraft (alas, plumas, sacudida, noche) para la web.
Cada archivo empieza en la primera imagen de su clip (0 s = 0 s del vídeo). Se normaliza el pico a -3 dBFS
para que el MP3 conserve el detalle, y el nivel real de reproducción va en LEVELS (dB) que usa main.js.
"""
import numpy as np, subprocess, json, re, sys
from scipy.signal import butter, sosfiltfilt
SR = 48000
R = "/mnt/user-data/uploads/Ohmio/audio/render"
OUT = "/tmp/fx/web"
# Intensidad máxima momentánea (LUFS M) al sonar en la web, con la música a -20 LUFS integrados
# y los graznidos a -15,6 / -19,2 LUFS M. Alas grandes en «Entrar»; lo demás, casi un roce.
TARGET_M = {"alas": -24, "ajuste_a": -30, "ajuste_b": -30, "sacudida": -29, "plumas_a": -34, "plumas_b": -34, "noche": -40}

def read(p, ch):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", str(ch), "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(r, np.float32).reshape(-1, ch).astype(np.float64)

def write(x, path, args):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", str(x.shape[1]), "-i", "-", *args, "-map_metadata", "-1", path],
                   input=x.astype(np.float32).tobytes(), check=True)

def loud(x):
    p = subprocess.run(["ffmpeg", "-nostats", "-f", "f32le", "-ar", str(SR), "-ac", str(x.shape[1]), "-i", "-", "-af", "ebur128=peak=true:framelog=info", "-f", "null", "-"],
                       input=x.astype(np.float32).tobytes(), capture_output=True).stderr.decode()
    M = [float(v) for v in re.findall(r"M:\s*(-?[\d.]+|-inf)", p) if v != "-inf"]
    s = p[p.rindex("Summary"):]
    I = float(s.split("I:")[1].split("LUFS")[0]); tp = float(s.split("Peak:")[1].split("dBFS")[0])
    return max(M), I, tp

def centroid(x):
    m = x.mean(1); S = np.abs(np.fft.rfft(m * np.hanning(len(m)))) ** 2; f = np.fft.rfftfreq(len(m), 1 / SR)
    return float((S * f).sum() / S.sum()), float(S[f < 150].sum() / S.sum())

levels = {}
for name, tgt in TARGET_M.items():
    x = read(f"{R}/{name}_raw.wav", 2)
    stereo = name == "noche"
    if not stereo: x = x.mean(1, keepdims=True)          # L/R casi idénticos (0,99): mono, la mitad de peso
    x = sosfiltfilt(butter(2, 150, "highpass", fs=SR, output="sos"), x, axis=0)   # sin golpes graves
    n = int(0.01 * SR); x[:n] *= np.linspace(0, 1, n)[:, None]; x[-n * 5:] *= np.linspace(1, 0, n * 5)[:, None]
    x *= 10 ** (-3 / 20) / np.abs(x).max()
    Mmax, I, tp = loud(x)
    c, low = centroid(x)
    levels[name] = round(tgt - Mmax, 1)
    if stereo:
        write(x, f"{OUT}/{name}.mp3", ["-c:a", "libmp3lame", "-q:a", "6", "-ar", "44100"])
    else:
        write(x, f"{OUT}/{name}.mp3", ["-c:a", "libmp3lame", "-b:a", "96k"])
    print(f"{name:9s} M max {Mmax:6.1f}  I {I:6.1f}  tp {tp:5.1f}  centroide {c:5.0f} Hz  <150 Hz {low*100:4.1f}%  -> nivel web {levels[name]:+.1f} dB")
json.dump(levels, open(f"{OUT}/levels.json", "w"), indent=1)
