"""Limpia las grabaciones de cuervo del NPS (dominio público) y monta 6 graznidos «secos»
alineados con el clip caw-*.mp4 (0 s = primera imagen; pico abierto ~0,45-1,38 s y ~3,15-4,05 s)."""
import numpy as np, subprocess, json, sys
from scipy.signal import stft, istft, butter, sosfiltfilt, resample_poly
from scipy.ndimage import uniform_filter
SR = 48000
SRC = '/mnt/user-data/uploads/Ohmio/audio/cuervo_real/'

def read(p):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(r, np.float32).astype(np.float64)

def denoise(x, quiet, over=2.0, floor=0.08):
    """Puerta espectral suave: resta el perfil del ruido de fondo (aguas termales, viento)."""
    f, t, Z = stft(x, SR, nperseg=2048, noverlap=2048 - 256)
    q0, q1 = (int(quiet[0] * SR / 256), int(quiet[1] * SR / 256))
    N = np.abs(Z[:, q0:q1]).mean(1, keepdims=True)
    M = np.clip(1 - over * N / (np.abs(Z) + 1e-12), floor, 1)
    M = uniform_filter(M, size=(3, 5))  # suaviza para no dejar «agua» ni pitidos musicales
    _, y = istft(Z * M, SR, nperseg=2048, noverlap=2048 - 256)
    return y[:len(x)]

hp = butter(4, 220, 'highpass', fs=SR, output='sos')
Y = sosfiltfilt(hp, denoise(read(SRC + 'NPS_Yellowstone_RavenBlackSandBasin.mp3'), (0.5, 3.6), over=1.6))
G = sosfiltfilt(hp, denoise(read(SRC + 'NPS_GrandTeton_CommonRaven.mp3'), (2.3, 3.3), over=2.2))
src = {'Y': Y, 'G': G}

def call(s, t0, dur, tail=0.30, pre=0.03):
    x = src[s]
    a, b = int((t0 - pre) * SR), int((t0 + dur + tail) * SR)
    c = x[max(0, a):b].copy()
    fi, fo = int(0.006 * SR), int(min(0.28, tail) * SR)
    c[:fi] *= np.linspace(0, 1, fi) ** 2
    c[-fo:] *= np.cos(np.linspace(0, np.pi / 2, fo)) ** 2
    return c / (np.abs(c).max() + 1e-12)

def shift(c, semis):
    if not semis:
        return c
    # varispeed: más grave y algo más largo, como un cuervo más grande
    r = 2 ** (semis / 12)
    up, down = int(round(1000 / r)), 1000
    return resample_poly(c, up, down)

# (fuente, inicio s, duración s) de cada llamada en las grabaciones
CALLS = {'Y1': ('Y', 3.91, 0.27), 'Y2': ('Y', 4.97, 0.25), 'Y3': ('Y', 5.72, 0.22), 'Y4': ('Y', 6.60, 0.25),
         'Y5': ('Y', 7.39, 0.28), 'Y6': ('Y', 7.96, 0.23), 'Y7': ('Y', 8.50, 0.23), 'Y8': ('Y', 10.79, 0.37),
         'G1': ('G', 0.45, 0.37), 'G2': ('G', 1.76, 0.36), 'G3': ('G', 3.46, 0.40), 'G4': ('G', 4.55, 0.36)}
# variante: lista de (llamada, instante en el clip, dB, semitonos)
VARIANTS = {
    'graznido1': [('Y2', 0.48, 0, 0), ('Y5', 3.17, -1, 0)],
    'graznido2': [('Y3', 0.48, 0, -1), ('Y4', 0.98, -2, -1), ('Y7', 3.17, -1, -1)],
    'graznido3': [('G3', 0.47, 0, -1.5), ('G4', 3.16, -1, -1.5)],
    'graznido4': [('Y1', 0.50, -5, -0.5), ('Y8', 3.18, -7, -0.5)],
    'graznido5': [('G1', 0.47, -1, -0.5), ('G2', 3.16, -1, -0.5), ('Y6', 3.62, -4, 0)],
    'graznido6': [('Y4', 0.48, -4, -2), ('Y7', 3.17, -5, -2)],
}
LEN = 5.4
out = sys.argv[1]
meta = {}
for name, items in VARIANTS.items():
    buf = np.zeros(int(LEN * SR))
    spans = []
    for cid, at, db, semis in items:
        s, t0, dur = CALLS[cid]
        c = shift(call(s, t0, dur), semis) * 10 ** (db / 20)
        i = int((at - 0.03) * SR)
        buf[i:i + len(c)] += c[:len(buf) - i]
        spans.append([at, round(at + dur * 2 ** (-semis / 12), 3)])
    buf *= 10 ** (-6 / 20) / np.abs(buf).max()  # deja margen para la sala de SoundCraft
    pcm = (np.clip(buf, -1, 1) * 8388607).astype('<i4')
    raw = b''.join(int(v).to_bytes(4, 'little', signed=True)[:3] for v in pcm)  # 24 bits
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s24le", "-ar", str(SR), "-ac", "1", "-i", "-", f"{out}/{name}_seco.wav"], input=raw, check=True)
    meta[name] = spans
json.dump(meta, open(f'{out}/graznidos_tiempos.json', 'w'), indent=1)
print(json.dumps(meta))
