"""Planifica aleteos, plumas y ambiente nocturno a partir del movimiento de los clips del cuervo.
Salida: fx_plan.json con, para cada sonido, la envolvente del aire (dB cada 20 ms) y los granos de plumas."""
import numpy as np, subprocess, json
rng = np.random.default_rng(1307)
W, H, FPS = 320, 176, 24

def motion(name, region):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f"/home/user/ohmio-website/src/media/raven/{name}-854.mp4", "-vf", f"scale={W}:{H},format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout
    f = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.int16)
    y0, y1, x0, x1 = region
    d = np.abs(np.diff(f[:, int(y0*H):int(y1*H), int(x0*W):int(x1*W)], axis=0)).mean(axis=(1, 2))
    return np.concatenate([[0], d])  # una muestra por imagen

def env_from(m, length, tail, floor_db=-70, top_db=-6, gamma=1.3, smooth=0.10):
    """Movimiento (por imagen) -> envolvente en dB cada 20 ms, con cola."""
    t = np.arange(0, length + tail, 0.02)
    v = np.interp(t, np.arange(len(m)) / FPS, m, right=0)
    k = max(1, int(smooth / 0.02)); v = np.convolve(v, np.ones(k) / k, "same")
    base = np.percentile(m, 15)
    v = np.clip((v - base) / (m.max() - base + 1e-9), 0, 1) ** gamma
    # cola: decae suavemente tras el final del clip
    end = t > length
    if end.any():
        last = v[~end][-5:].mean()
        v[end] = last * np.exp(-(t[end] - length) / (tail / 3))
    db = floor_db + (top_db - floor_db) * v
    db[v < 0.02] = floor_db
    return [[round(a, 3), round(b, 1)] for a, b in zip(t, db)]

def grains(m, length, density, lvl, dur=(0.008, 0.035), jitter=6):
    """Granos de roce de plumas: más densos cuanto más se mueve."""
    base = np.percentile(m, 20); v = np.clip((m - base) / (m.max() - base + 1e-9), 0, 1)
    out, t = [], 0.02
    while t < length:
        i = min(len(v) - 1, int(t * FPS)); rate = density * v[i] ** 1.2
        if rate > 0.5 and rng.random() < rate * 0.01:
            d = rng.uniform(*dur); g = lvl + 20 * np.log10(0.25 + 0.75 * v[i]) - rng.uniform(0, jitter)
            out.append([round(t, 4), round(d, 4), round(float(g), 1)]); t += d * 0.8
        t += 0.01
    return out

BODY = (0.15, 0.95, 0.45, 0.97); HEAD = (0.0, 0.38, 0.5, 0.68)
plan = {}
sp = motion("spread", BODY)
plan["alas"] = {"len": 4.4, "aire": env_from(sp, 3.04, 1.3, top_db=-4, gamma=1.1, smooth=0.12),
                "plumas": grains(sp, 3.3, 70, -8)}
wa = motion("wing_adjust", BODY)
for k in ("a", "b"):
    plan[f"ajuste_{k}"] = {"len": 5.6, "aire": env_from(wa, 5.29, 0.3, top_db=-16, gamma=1.6),
                           "plumas": grains(wa, 5.29, 45, -14)}
fe = motion("feathers", HEAD)
for k in ("a", "b"):
    plan[f"plumas_{k}"] = {"len": 3.7, "aire": [[0, -70], [3.7, -70]], "plumas": grains(fe, 3.46, 40, -17, dur=(0.006, 0.025))}
sh = motion("shake", HEAD)
plan["sacudida"] = {"len": 4.0, "aire": env_from(sh, 3.79, 0.2, top_db=-20, gamma=1.8),
                    "plumas": grains(sh, 3.79, 80, -12, dur=(0.006, 0.022))}

# Ambiente nocturno, 90 s: pocas rachas irregulares entre silencios, hojas que se mueven con ellas y alguna hoja seca.
L = 90.0; t = np.arange(0, L, 0.05); brisa = np.full_like(t, -80.0)
GUSTS = [(7.0, 9.0, -10), (27.5, 12.5, -13), (49.0, 6.5, -15), (63.0, 11.0, -11)]  # inicio, duración, pico dB
for s, d, pk in GUSTS:
    u = (t - s) / d; inside = (u >= 0) & (u <= 1)
    shape = np.sin(np.pi * np.clip(u, 0, 1) ** 0.8) ** 1.6           # sube algo más deprisa de lo que baja
    wob = np.interp(t, np.arange(0, L, 0.7), rng.uniform(-3, 0, int(L / 0.7) + 1))  # irregular, sin periodo
    val = pk + 20 * np.log10(shape + 1e-4) + wob
    brisa = np.where(inside, np.maximum(brisa, val), brisa)
brisa = np.maximum(brisa, -80)
hojas = []
for s, d, pk in GUSTS:
    tt = s + 0.4
    while tt < s + d - 0.3:
        u = (tt - s) / d; a = np.sin(np.pi * u) ** 1.5
        if rng.random() < 0.35 * a + 0.03:
            hojas.append([round(tt, 3), round(rng.uniform(0.006, 0.03), 4), round(pk - 10 + 20 * np.log10(a + 0.05) - rng.uniform(0, 8), 1)])
        tt += 0.03
seca = []
for s in [3.2, 21.0, 44.5, 58.0, 77.5, 84.0]:  # hojas secas sueltas, en los silencios
    n = rng.integers(3, 8); tt = s
    for _ in range(n):
        seca.append([round(tt, 3), round(rng.uniform(0.003, 0.012), 4), round(-12 - rng.uniform(0, 8), 1)]); tt += rng.uniform(0.04, 0.16)
plan["noche"] = {"len": L, "brisa": [[round(a, 2), round(b, 1)] for a, b in zip(t, brisa)], "hojas": hojas, "seca": seca}
json.dump(plan, open("fx_plan.json", "w"))
for k, v in plan.items():
    print(k, {kk: (len(vv) if isinstance(vv, list) else vv) for kk, vv in v.items()})
