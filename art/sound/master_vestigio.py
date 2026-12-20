"""Ohmio: master de «Vestigio» (Suno) + graznidos reales (NPS) para la web y la vista previa.
- vestigio.mp3: música sin tocar el arreglo; paso alto 28 Hz, graves algo más suaves, -20 LUFS, pico real <= -2 dBTP.
- graznidoN.mp3: seis graznidos, alineados con caw-*.mp4 (0 s = primera imagen del clip).
- cuervo-de-vestigio.wav/.mp3: solo graznidos en los instantes del bucle (para montar o revisar).
- vestigio-con-cuervo.mp3: vista previa de un bucle completo con los graznidos y la bajada de la música.
"""
import numpy as np, subprocess, json, sys
from scipy.signal import butter, sosfiltfilt, lfilter
SR = 48000
XF = 6.0                          # fundido del bucle en la web (s)
SLOTS = [33.5, 105.8, 171.5, 244.0]  # graznidos en pasajes tranquilos de «Vestigio»
PREVIEW_VARIANTS = [1, 3, 5, 2]

def read(p, ch):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-map", "0:a", "-ac", str(ch), "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(r, np.float32).reshape(-1, ch).astype(np.float64)

def write(x, path, args):
    ch = x.shape[1]
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", str(ch), "-i", "-", *args, "-map_metadata", "-1", path],
                   input=x.astype(np.float32).tobytes(), check=True)

def lufs(x):
    p = subprocess.run(["ffmpeg", "-v", "info", "-nostats", "-f", "f32le", "-ar", str(SR), "-ac", str(x.shape[1]), "-i", "-", "-af", "ebur128=peak=true", "-f", "null", "-"],
                       input=x.astype(np.float32).tobytes(), capture_output=True).stderr.decode()
    s = p[p.rindex("Summary"):]
    I = float(s.split("I:")[1].split("LUFS")[0]); tp = float(s.split("Peak:")[1].split("dBFS")[0])
    return I, tp

def low_shelf(x, f0, gain_db):
    A = 10 ** (gain_db / 40); w = 2 * np.pi * f0 / SR; a = np.sin(w) / 2 * np.sqrt(2)
    c = np.cos(w); sA = 2 * np.sqrt(A) * a
    b = [A * ((A + 1) - (A - 1) * c + sA), 2 * A * ((A - 1) - (A + 1) * c), A * ((A + 1) - (A - 1) * c - sA)]
    a_ = [(A + 1) + (A - 1) * c + sA, -2 * ((A - 1) + (A + 1) * c), (A + 1) + (A - 1) * c - sA]
    return lfilter(np.array(b) / a_[0], np.array(a_) / a_[0], x, axis=0)

def main(vest, renders, out, prev):
    m = read(vest, 2)
    m = sosfiltfilt(butter(2, 28, "highpass", fs=SR, output="sos"), m, axis=0)
    m = low_shelf(m, 90, -2.0)               # graves más suaves: sin bajo agresivo en altavoces pequeños
    I, tp = lufs(m); g = -20 - I
    m *= 10 ** (g / 20)
    I2, tp2 = lufs(m)
    if tp2 > -2: m *= 10 ** ((-2 - tp2) / 20)
    write(m, f"{out}/vestigio.mp3", ["-c:a", "libmp3lame", "-q:a", "5"])
    print("vestigio: %.1f s, %.1f LUFS, pico real %.1f dBTP" % ((len(m) / SR,) + lufs(m)))

    caws = {n: read(f"{renders}/graznido{n}_raw.wav", 1) for n in range(1, 7)}
    peak = max(np.abs(c).max() for c in caws.values())
    g = 10 ** (-1.5 / 20) / peak              # una sola ganancia: se respetan las diferencias de intensidad
    for n, c in caws.items():
        c = c * g; caws[n] = c
        write(c, f"{out}/graznido{n}.mp3", ["-c:a", "libmp3lame", "-b:a", "96k"])
    info = {n: lufs(c) for n, c in caws.items()}
    print("graznidos (LUFS, dBTP):", json.dumps({n: [round(a, 1), round(b, 1)] for n, (a, b) in info.items()}))

    # Pista de solo graznidos a lo largo de un bucle (L = duración - fundido)
    L = len(m) - int(XF * SR)
    stem = np.zeros((L, 1)); duck = np.ones(L)
    CAW_GAIN = 10 ** (CAW_DB / 20)
    for t, n in zip(SLOTS, PREVIEW_VARIANTS):
        i = int(t * SR) - int(0.48 * SR)       # el clip empieza 0,48 s antes del primer «craa»
        c = caws[n] * CAW_GAIN
        stem[i:i + len(c)] += c[:L - i]
        a, b = i + int(0.40 * SR), i + int(4.2 * SR)   # bajada de 2,5 dB mientras grazna
        env = np.ones(L); env[a:b] = 10 ** (-2.5 / 20)
        k = int(0.15 * SR); env[a:a + k] = np.linspace(1, 10 ** (-2.5 / 20), k)
        r = int(1.5 * SR); env[b:b + r] = np.linspace(10 ** (-2.5 / 20), 1, r)
        duck = np.minimum(duck, env)
    write(stem, f"{prev}/cuervo-de-vestigio.wav", ["-c:a", "pcm_s24le"])
    write(stem, f"{prev}/cuervo-de-vestigio.mp3", ["-c:a", "libmp3lame", "-b:a", "128k"])
    # Vista previa: un bucle entero, con el final fundido sobre el principio como en la web
    loop = m[:L].copy(); n = int(XF * SR)
    fade = np.sin(np.linspace(0, np.pi / 2, n))[:, None]
    loop[:n] = loop[:n] * fade + m[L:L + n] * np.cos(np.linspace(0, np.pi / 2, n))[:, None]
    mix = loop * duck[:, None] + stem
    write(mix, f"{prev}/vestigio-con-cuervo.mp3", ["-c:a", "libmp3lame", "-b:a", "192k"])
    print("bucle %.1f s; graznidos en %s; mezcla %.1f LUFS, pico real %.1f dBTP" % ((L / SR, SLOTS) + lufs(mix)))

CAW_DB = float(sys.argv[5]) if len(sys.argv) > 5 else 0.0
if __name__ == "__main__":
    main(*sys.argv[1:5])
