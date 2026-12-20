"""Ohmio: monta los sonidos que salen de SoundCraft para la web.

Uso: python3 art/sound/master_sounds.py <carpeta con ambiente_raw.wav y graznido_raw.wav> src/media/sound

- ambiente: el dibujo de SoundCraft se repite cada 48 s. Se toma 24-72 s y se funden 4 s del final
  (72-76 s) sobre el principio, así el bucle no tiene costura. Se guarda con 0,5 s de margen a cada lado
  (L[-0.5:] + L + L[:0.5]) para que main.js lo repita entre 0,5 s y 48,5 s: el retraso que añade el
  decodificador MP3 desplaza todo por igual y no rompe el bucle.
- graznido: alineado con el clip caw-*.mp4 (0 s = primera imagen del clip). Solo se ajusta el volumen.
"""
import subprocess, sys, numpy as np

SR = 48000
LOOP = (24.0, 72.0)
XF = 4.0
PAD = 0.5


def read(path, ch):
    p = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", path, "-ac", str(ch), "-ar", str(SR), "-f", "f32le", "-"],
                       capture_output=True, check=True)
    return np.frombuffer(p.stdout, np.float32).reshape(-1, ch).copy()


def write_mp3(x, path, kbps):
    ch = x.shape[1]
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", str(ch), "-i", "-",
                    "-c:a", "libmp3lame", "-b:a", f"{kbps}k", "-map_metadata", "-1", path],
                   input=x.astype(np.float32).tobytes(), check=True)


def rms_db(x):
    return 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-12)


def main(src, out):
    a = read(f"{src}/ambiente_raw.wav", 2)
    s, e, n = int(LOOP[0] * SR), int(LOOP[1] * SR), int(XF * SR)
    loop = a[s:e].copy()
    t = np.linspace(0, np.pi / 2, n, dtype=np.float32)[:, None]
    loop[:n] = loop[:n] * np.sin(t) + a[e:e + n] * np.cos(t)  # funde la continuación sobre el principio
    loop *= 10 ** ((-26 - rms_db(loop)) / 20)  # ambiente bajo: -26 dBFS RMS
    p = int(PAD * SR)
    write_mp3(np.concatenate([loop[-p:], loop, loop[:p]]), f"{out}/ambiente.mp3", 64)
    print("ambiente: bucle %.1f s, pico %.1f dBFS" % (len(loop) / SR, 20 * np.log10(np.abs(loop).max())))

    c = read(f"{src}/graznido_raw.wav", 1)
    c *= 10 ** ((-1.5 - 20 * np.log10(np.abs(c).max())) / 20)  # el graznido, claro: pico -1,5 dBFS
    write_mp3(c, f"{out}/graznido.mp3", 64)
    print("graznido: %.2f s, RMS %.1f dBFS" % (len(c) / SR, rms_db(c[int(0.5 * SR):int(1.0 * SR)])))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
