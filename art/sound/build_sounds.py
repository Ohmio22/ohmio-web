r"""Ohmio: sonido de la web hecho con SoundCraft (ArtCraft) por MCP.

  python build_sounds.py ambient   -> render\ambiente_raw.wav + sesiones\ambiente.scraft
  python build_sounds.py caw       -> render\graznido_raw.wav + sesiones\graznido.scraft

El montaje final (bucle sin costura, volumen, mp3) lo hace art/sound/master_sounds.py.
Versión final usada en la web: ambient2.py (fondo) y caw2.py (graznido); este archivo guarda las ayudas y la v1.
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sc_mcp import SoundCraft

BASE = r"D:\Ohmio\audio"
TPS = 1920  # ticks por segundo a 120 bpm (960 por negra, medido con calibrate.py)
os.makedirs(BASE + r"\render", exist_ok=True)
os.makedirs(BASE + r"\sesiones", exist_ok=True)


def t(s):
    return int(round(s * TPS))


def instrument(sc, name, params, fmt="stereo"):
    sc.run("track.new", kind="instrument", format=fmt, name=name, instrument="subtractive_synth")
    sc.run("mix.instrument", track=name, plugin="subtractive_synth", params=params)


def clip(sc, name, length):
    return sc.run("midi.new_clip", track=name, start={"seconds": 0}, end={"seconds": length})["clip"]


def notes(sc, c, items):
    for pitch, start, dur, vel in items:
        sc.run("midi.note_add", clip=c, pitch=pitch, start_ticks=t(start), length_ticks=t(dur), velocity=vel)


def ambient(sc):
    """Nocturno de la abadía: un bordón grave (re y la) y una voz lenta que baja fa, mi, re y sube a la.
    Sin ruido ni ráfagas: nada que suene a viento ni a oleaje. El dibujo se repite cada 48 s."""
    sc.new_session("ambiente")
    instrument(sc, "Organo", {"osc1_wave": 3, "osc2_wave": 2, "osc2_semitones": -12, "osc2_detune": 0,
                              "osc_mix": 40, "cutoff": 900, "resonance": 5, "filter_env_amount": 0,
                              "amp_attack": 4000, "amp_decay": 1, "amp_sustain": 100, "amp_release": 6000,
                              "velocity": 0, "level": -12})
    instrument(sc, "Voces", {"osc1_wave": 0, "osc2_wave": 2, "osc2_semitones": 0, "osc2_detune": 0,
                             "osc_mix": 30, "cutoff": 650, "resonance": 8, "filter_env_amount": 0,
                             "amp_attack": 3500, "amp_decay": 1, "amp_sustain": 100, "amp_release": 5000,
                             "velocity": 0, "level": -14})
    notes(sc, clip(sc, "Organo", 78), [(38, 0, 78, 90), (45, 0, 78, 80)])
    line = []
    for k in (0, 1):
        o = 48 * k
        line += [(53, 2 + o, 13, 80), (52, 12 + o, 13, 80), (50, 22 + o, 13, 80), (57, 32 + o, 13, 75)]
    notes(sc, clip(sc, "Voces", 78), [n for n in line if n[1] < 78])
    sc.run("mix.insert", track="Organo", slot=0, plugin="eq_7band",
           params={"hpf_on": 1, "hpf_freq": 35, "lpf_on": 1, "lpf_freq": 3000, "low_mid_gain": -3})
    sc.run("mix.insert", track="Organo", slot=1, plugin="plate_reverb",
           params={"mix": 40, "pre_delay": 30, "decay": 8, "size": 90, "damping": 3000, "diffusion": 90, "low_cut": 80})
    sc.run("mix.insert", track="Voces", slot=0, plugin="eq_7band",
           params={"hpf_on": 1, "hpf_freq": 120, "lpf_on": 1, "lpf_freq": 4000})
    sc.run("mix.insert", track="Voces", slot=1, plugin="plate_reverb",
           params={"mix": 55, "pre_delay": 60, "decay": 10, "size": 100, "damping": 2800, "diffusion": 95, "low_cut": 150})
    sc.run("mix.volume", tracks=["Organo"], db=-6)
    sc.run("mix.volume", tracks=["Voces"], db=-9)
    sc.tool("save_session", path=BASE + r"\sesiones\ambiente.scraft", replace=True)
    return sc.run("file.bounce_mix", path=BASE + r"\render\ambiente_raw.wav", format="wav", bit_depth=24,
                  start={"seconds": 0}, end={"seconds": 78}, normalize=False, dither=False)


# Momentos del clip caw-*.mp4 (24 im/s) en que el pico se abre de golpe: imagen 12 y 76.
CALLS = [  # (inicio s, tono de ataque, tono de caída, velocidad)
    (0.52, 67, 64, 120),
    (3.18, 65, 62, 110),
]


def caw(sc):
    """Graznido de cuervo (Corvus corax): «craa» ronco que cae de tono, dos veces, alineado con el clip."""
    sc.new_session("graznido")
    instrument(sc, "Cuervo", {"osc1_wave": 0, "osc2_wave": 1, "osc2_semitones": -12, "osc2_detune": 0,
                              "osc_mix": 35, "cutoff": 2200, "resonance": 30, "filter_env_amount": 35,
                              "amp_attack": 12, "amp_decay": 250, "amp_sustain": 80, "amp_release": 80,
                              "filter_attack": 8, "filter_decay": 220, "filter_sustain": 55, "filter_release": 120,
                              "glide": 90, "velocity": 40, "level": -8}, fmt="mono")
    items = []
    for start, hi, lo, vel in CALLS:
        items += [(hi, start, 0.14, vel), (lo, start + 0.10, 0.36, vel)]
    notes(sc, clip(sc, "Cuervo", 5.4), items)
    sc.run("mix.insert", track="Cuervo", slot=0, plugin="ring_mod", params={"effect": 0, "frequency": 85, "mix": 30})
    sc.run("mix.insert", track="Cuervo", slot=1, plugin="saturator", params={"drive": 18, "tone": 6000, "mix": 100, "output": -10})
    sc.run("mix.insert", track="Cuervo", slot=2, plugin="eq_7band",
           params={"hpf_on": 1, "hpf_freq": 280, "hpf_slope": 2, "mid_freq": 1300, "mid_gain": 7, "mid_q": 1.4,
                   "high_mid_freq": 2700, "high_mid_gain": 4, "high_mid_q": 2, "lpf_on": 1, "lpf_freq": 7000})
    sc.run("mix.insert", track="Cuervo", slot=3, plugin="room_reverb",
           params={"mix": 20, "pre_delay": 15, "decay": 1.6, "size": 65, "damping": 5000, "low_cut": 250})
    sc.tool("save_session", path=BASE + r"\sesiones\graznido.scraft", replace=True)
    return sc.run("file.bounce_mix", path=BASE + r"\render\graznido_raw.wav", format="wav", bit_depth=24,
                  start={"seconds": 0}, end={"seconds": 5.4}, normalize=False, dither=False)


if __name__ == "__main__":
    what = sys.argv[1:] or ["ambient", "caw"]
    with SoundCraft() as sc:
        for w in what:
            print(w, json.dumps({"ambient": ambient, "caw": caw}[w](sc)))
