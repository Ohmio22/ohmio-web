r"""Aleteos, plumas y ambiente nocturno en SoundCraft (por MCP), con el plan de plan_fx.py (fx_plan.json).
Aire = ruido rosa filtrado con la envolvente del movimiento de las alas; plumas = granos cortos de ruido
(roce) en dos pistas alternas; noche = pocas rachas irregulares en los árboles, hojas y alguna hoja seca.
python fx_soundcraft.py -> render\<sonido>_raw.wav + sesiones\fx_alas.scraft, fx_noche.scraft"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sc_mcp import SoundCraft

BASE = r"D:\Ohmio\audio"
plan = json.load(open(BASE + r"\tools\fx_plan.json", encoding="utf-8"))
SALA = {"mix": 12, "pre_delay": 15, "decay": 1.3, "size": 55, "damping": 6000, "diffusion": 80, "width": 100, "low_cut": 200}
EQ_AIRE = {"hpf_on": 1, "hpf_freq": 160, "hpf_slope": 1, "low_mid_freq": 320, "low_mid_gain": 2, "low_mid_q": 0.8,
           "high_shelf_freq": 2500, "high_shelf_gain": -8, "lpf_on": 1, "lpf_freq": 2200, "lpf_slope": 1}
EQ_PLUMA = {"hpf_on": 1, "hpf_freq": 1300, "hpf_slope": 2, "mid_freq": 2800, "mid_gain": 2, "mid_q": 0.9,
            "high_shelf_freq": 7000, "high_shelf_gain": -5, "lpf_on": 1, "lpf_freq": 9500, "lpf_slope": 2}
EQ_BRISA = {"hpf_on": 1, "hpf_freq": 380, "hpf_slope": 3, "mid_freq": 1100, "mid_gain": 1.5, "mid_q": 0.7,
            "high_shelf_freq": 2600, "high_shelf_gain": -6, "lpf_on": 1, "lpf_freq": 3200, "lpf_slope": 2}
EQ_SECA = {"hpf_on": 1, "hpf_freq": 2200, "hpf_slope": 2, "high_shelf_freq": 8000, "high_shelf_gain": -4,
           "lpf_on": 1, "lpf_freq": 10000, "lpf_slope": 2}
SALA_NOCHE = {"mix": 28, "pre_delay": 40, "decay": 2.6, "size": 90, "damping": 4500, "diffusion": 90, "width": 100, "low_cut": 300}


def track(sc, name, eq, sala, length, level=-12):
    sc.run("track.new", kind="audio", format="stereo", name=name)
    sc.run("audiosuite.process", process="signal_generator", params={"waveform": 5, "level": level},
           tracks=[name], start={"seconds": 0}, end={"seconds": length})
    sc.run("mix.insert", track=name, slot=0, plugin="eq_7band", params=eq)
    sc.run("mix.insert", track=name, slot=1, plugin="room_reverb", params=sala)


def point(sc, name, at, db):
    sc.run("automation.set_point", track=name, param="volume", at={"seconds": round(max(0.0, at), 4)}, value=db)


def envelope(sc, name, pts, off):
    last = None
    for i, (t, db) in enumerate(pts):  # solo los puntos donde cambia la curva
        nxt = pts[i + 1][1] if i + 1 < len(pts) else None
        if db == last and db == nxt:
            continue
        point(sc, name, off + t, db)
        last = db


def grains(sc, names, items, off, floor=-80):
    ends = {n: -1.0 for n in names}
    k = 0
    for t, d, g in items:
        n = names[k % len(names)]; k += 1
        if off + t - 0.002 <= ends[n] + 0.001:
            continue
        point(sc, n, off + t - 0.002, floor)
        point(sc, n, off + t + 0.002, g)
        point(sc, n, off + t + d, floor)
        ends[n] = off + t + d


def bounce(sc, name, start, length):
    return sc.run("file.bounce_mix", path=rf"{BASE}\render\{name}_raw.wav", format="wav", bit_depth=24,
                  start={"seconds": start}, end={"seconds": start + length}, normalize=False, dither=False)


ORDER = [("alas", 0), ("ajuste_a", 10), ("ajuste_b", 20), ("plumas_a", 30), ("plumas_b", 36), ("sacudida", 42)]
res = {}
with SoundCraft() as sc:
    sc.new_session("fx_alas")
    track(sc, "Aire", EQ_AIRE, SALA, 48)
    track(sc, "Plumas1", EQ_PLUMA, SALA, 48)
    track(sc, "Plumas2", EQ_PLUMA, SALA, 48)
    for n in ("Aire", "Plumas1", "Plumas2"):
        point(sc, n, 0, -80)
    for name, off in ORDER:
        p = plan[name]
        envelope(sc, "Aire", p["aire"], off)
        point(sc, "Aire", off + p["len"] + 0.05, -80)
        grains(sc, ["Plumas1", "Plumas2"], p["plumas"], off)
    sc.tool("save_session", path=BASE + r"\sesiones\fx_alas.scraft", replace=True)
    for name, off in ORDER:
        res[name] = bounce(sc, name, off, plan[name]["len"])

    p = plan["noche"]
    sc.new_session("fx_noche")
    track(sc, "Brisa", EQ_BRISA, SALA_NOCHE, p["len"])
    track(sc, "Hojas1", EQ_PLUMA, SALA_NOCHE, p["len"])
    track(sc, "Hojas2", EQ_PLUMA, SALA_NOCHE, p["len"])
    track(sc, "Seca", EQ_SECA, SALA_NOCHE, p["len"])
    for n in ("Brisa", "Hojas1", "Hojas2", "Seca"):
        point(sc, n, 0, -80)
    envelope(sc, "Brisa", p["brisa"], 0)
    grains(sc, ["Hojas1", "Hojas2"], p["hojas"], 0)
    grains(sc, ["Seca"], p["seca"], 0)
    sc.tool("save_session", path=BASE + r"\sesiones\fx_noche.scraft", replace=True)
    res["noche"] = bounce(sc, "noche", 0, p["len"])
print(json.dumps({k: {"lufs": round(v["lufs"], 1), "peak": round(v["peak_db"], 1)} for k, v in res.items()}))
