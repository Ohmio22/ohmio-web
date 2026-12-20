"""Ohmio v3: monta los clips del cuervo para que empiecen y terminen en la misma imagen de reposo.

Uso: python3 art/assemble_clips.py <carpeta con los .mp4 de Wan> <salida src/media/raven> [nombres,separados]

Cada clip de Wan 2.2 parte de la imagen de reposo, pero no vuelve a ella. Aquí:
- "pingpong": se corta en el momento de mayor cambio respecto a la primera imagen
  y se cierra en espejo, así acaba exactamente en el reposo;
- "forward": se deja tal cual (las alas del «Entrar»);
- "loop": la abadía, en bucle continuo con un fundido de un segundo entre el final y el principio
  (va a src/media/abbey-*.mp4).
Salida: <nombre>-1280.mp4 y <nombre>-854.mp4, H.264 sin audio, faststart.
Además escribe raven-rest-{1280,800}.webp con la primera imagen, para que la imagen fija
y el vídeo coincidan píxel a píxel.
"""
import json, os, subprocess, sys

import numpy as np
from PIL import Image

W, H = 1280, 704
MODE = {"spread": "forward", "abbey": "loop"}
LOOP_K = 24  # imágenes del fundido que cierra el bucle de la abadía
# Recorte máximo hacia delante (en imágenes) por clip, si el final de Wan se degrada.
MAX_K = {"feathers": 42, "shake": 46}  # feathers: desde ~48 la cabeza encoge (deriva a corneja); shake: desde ~52 el cuerpo se deforma al agacharse


def read_frames(path):
    p = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", path, "-f", "rawvideo", "-pix_fmt", "rgb24",
                        "-s", f"{W}x{H}", "-"], capture_output=True, check=True)
    return np.frombuffer(p.stdout, np.uint8).reshape(-1, H, W, 3)


def smooth_seams(frames, name):
    """Suaviza los saltos de textura de un VAE decodificado por tramos de 32 imágenes (uniones cada 24).
    Solo actúa donde hay un salto claro; en un clip decodificado entero no cambia nada."""
    small = frames[:, ::8, ::8].astype(np.int16).mean(axis=3)
    d = np.abs(np.diff(small, axis=0)).mean(axis=(1, 2))
    med = float(np.median(d))
    out = frames.copy()
    w = np.array([1, 2, 3, 2, 1], np.float32) / 9
    for s in range(23, len(frames) - 3, 24):
        if d[s] > max(1.0, 2.5 * med):
            for i in range(s - 1, s + 3):
                win = frames[i - 2 : i + 3].astype(np.float32)
                out[i] = np.tensordot(w, win, axes=1).round().clip(0, 255).astype(np.uint8)
            print(f"  {name}: unión suavizada en {s}/{s + 1} (salto {d[s]:.2f}, mediana {med:.2f})")
    return out


def to_rest(seq, ref, k=4, both=True):
    """Primera (y última) imagen exactamente iguales a la de reposo, con un fundido de k imágenes."""
    seq = seq.copy()
    r = ref.astype(np.float32)
    for i in range(k):
        t = i / k
        seq[i] = (r * (1 - t) + seq[i].astype(np.float32) * t).round().astype(np.uint8)
        if both:
            j = len(seq) - 1 - i
            seq[j] = (r * (1 - t) + seq[j].astype(np.float32) * t).round().astype(np.uint8)
    return seq


def peak(frames, name):
    small = frames[:, ::8, ::8].astype(np.int16).mean(axis=3)
    d = np.abs(small - small[0]).mean(axis=(1, 2))
    d = np.convolve(d, np.ones(5) / 5, mode="same")
    k = int(np.argmax(d[: MAX_K.get(name, len(d))]))
    return max(k, min(12, len(frames) - 1)), d


def encode(frames, out, w, h, fps=24, crf=22):
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(fps),
           "-i", "-", "-vf", f"scale={w}:{h}:flags=lanczos", "-c:v", "libx264", "-preset", "slow", "-crf", str(crf),
           "-x264-params", "aq-mode=3", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", out]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for f in frames:
        p.stdin.write(f.tobytes())
    p.stdin.close()
    if p.wait():
        raise SystemExit("ffmpeg falló en " + out)


def main():
    src, dst = sys.argv[1], sys.argv[2]
    only = set(sys.argv[3].split(",")) if len(sys.argv) > 3 else None
    os.makedirs(dst, exist_ok=True)
    rp = os.path.join(dst, "clips.json")
    report = json.load(open(rp)) if os.path.exists(rp) else {}
    rest = None
    # Imagen de reposo común: la primera de idle_breath. Cada clip se funde con ella en sus extremos,
    # así el paso de un clip a otro es exacto aunque el VAE haya decodificado cada uno algo distinto.
    ref_path = os.path.join(src, "idle_breath.mp4")
    ref = read_frames(ref_path)[0] if os.path.exists(ref_path) else None
    for fn in sorted(os.listdir(src)):
        if not fn.endswith(".mp4"):
            continue
        name = fn[:-4]
        if only and name not in only:
            continue
        frames = read_frames(os.path.join(src, fn))
        frames = smooth_seams(frames, name)
        if name == "idle_breath":
            rest = frames[0]
        out_dir = dst
        if MODE.get(name) == "forward":
            seq, k = frames, len(frames) - 1
        elif MODE.get(name) == "loop":
            n, kk = len(frames), LOOP_K
            body = frames[kk : n - kk]
            t = (np.arange(1, kk + 1) / (kk + 1)).reshape(-1, 1, 1, 1)
            tail = (frames[n - kk :].astype(np.float32) * (1 - t) + frames[:kk].astype(np.float32) * t).round().astype(np.uint8)
            seq, k = np.concatenate([body, tail]), n - kk
            out_dir = os.path.dirname(dst.rstrip("/"))
        else:
            k, _ = peak(frames, name)
            seq = np.concatenate([frames[: k + 1], frames[k - 1 :: -1]])
        if ref is not None and MODE.get(name) != "loop":
            seq = to_rest(seq, ref, both=MODE.get(name) != "forward")
        for w, h in ((1280, 704), (854, 470)):
            encode(seq, os.path.join(out_dir, f"{name}-{w}.mp4"), w, h)
        report[name] = {"frames_in": len(frames), "peak": k, "frames_out": len(seq), "seconds": round(len(seq) / 24, 2),
                        "kb_1280": os.path.getsize(os.path.join(out_dir, f"{name}-1280.mp4")) // 1024}
        print(name, report[name], flush=True)
    if rest is not None:
        img_dir = os.path.join(os.path.dirname(os.path.dirname(dst.rstrip("/"))), "img", "raven")
        os.makedirs(img_dir, exist_ok=True)
        im = Image.fromarray(rest)
        im.save(os.path.join(img_dir, "raven-rest-1280.webp"), quality=82, method=6)
        im.resize((800, 440), Image.LANCZOS).save(os.path.join(img_dir, "raven-rest-800.webp"), quality=82, method=6)
    json.dump(report, open(rp, "w"), indent=1)


if __name__ == "__main__":
    main()
