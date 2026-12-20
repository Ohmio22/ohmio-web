r"""Graznidos reales (SoundCraft por MCP): seis llamadas de cuervo grabadas por el Servicio de Parques
Nacionales de EE. UU. (Yellowstone y Grand Teton, dominio público), ya limpias y colocadas en el tiempo del
clip caw-*.mp4 por clean_calls.py. Aquí se les da cuerpo y la sala de piedra de la abadía en ruinas.
python graznidos_reales.py -> render\graznidoN_raw.wav (N = 1..6) + sesiones\graznidos_reales.scraft"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sc_mcp import SoundCraft

BASE = r"D:\Ohmio\audio"
SECOS = BASE + r"\cuervo_real\secos"
STEP, LEN = 8.0, 6.0  # cada graznido en su tramo de 8 s; se exporta 6 s (cola de la sala incluida)
LEJANO = {6}  # el sexto suena más lejos: más sala y menos brillo

EQ = {"hpf_on": 1, "hpf_freq": 250, "hpf_slope": 2,
      "low_mid_freq": 600, "low_mid_gain": 1.5, "low_mid_q": 0.9,     # cuerpo: más grave
      "high_mid_freq": 3200, "high_mid_gain": -2.5, "high_mid_q": 1.2,  # sin estridencia
      "high_shelf_freq": 6500, "high_shelf_gain": -4,
      "lpf_on": 1, "lpf_freq": 9000, "lpf_slope": 2}
COMP = {"threshold": -24, "ratio": 2.5, "attack": 8, "release": 140, "knee": 6, "makeup": 2}
SALA = {"mix": 16, "pre_delay": 25, "decay": 1.9, "size": 75, "damping": 5000, "diffusion": 80, "width": 80, "low_cut": 250}

with SoundCraft() as sc:
    sc.new_session("graznidos_reales")
    for name, eq, sala in (("Cuervo", EQ, SALA),
                           ("Lejano", {**EQ, "lpf_freq": 6000, "high_shelf_gain": -6},
                            {**SALA, "mix": 30, "pre_delay": 45, "decay": 2.4})):
        sc.run("track.new", kind="audio", format="mono", name=name)
        sc.run("mix.insert", track=name, slot=0, plugin="eq_7band", params=eq)
        sc.run("mix.insert", track=name, slot=1, plugin="compressor", params=COMP)
        sc.run("mix.insert", track=name, slot=2, plugin="room_reverb", params=sala)
    for n in range(1, 7):
        track = "Lejano" if n in LEJANO else "Cuervo"
        sc.run("file.import_audio", path=rf"{SECOS}\graznido{n}_seco.wav", track=track,
               at={"seconds": (n - 1) * STEP}, new_tracks=False)
    sc.tool("save_session", path=BASE + r"\sesiones\graznidos_reales.scraft", replace=True)
    out = {}
    for n in range(1, 7):
        s = (n - 1) * STEP
        out[n] = sc.run("file.bounce_mix", path=rf"{BASE}\render\graznido{n}_raw.wav", format="wav", bit_depth=24,
                        start={"seconds": s}, end={"seconds": s + LEN}, normalize=False, dither=False)
    print(json.dumps(out))
