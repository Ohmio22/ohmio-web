r"""Fondo sonoro v2 (SoundCraft por MCP): «Nocturno de la abadía».
Bordón de re en octavas puras (sin quinta: la quinta temperada late y hace un vaivén) y una voz lenta
que baja fa, mi, re y sube a la, con una sala de piedra larga (room_reverb: la plate_reverb late a ~1 Hz).
Sin ruido, sin ráfagas, sin oleaje. El dibujo se repite cada 48 s; el bucle sin costura se monta después
(24 s - 72 s) con master_sounds.py.
python ambient2.py -> render\ambiente_raw.wav + sesiones\ambiente.scraft"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sc_mcp import SoundCraft
from build_sounds import BASE, instrument, clip, notes

with SoundCraft() as sc:
    sc.new_session("ambiente")
    instrument(sc, "Organo", {"osc1_wave": 3, "osc2_wave": 2, "osc2_semitones": -12, "osc2_detune": 0,
                              "osc_mix": 45, "cutoff": 1400, "resonance": 5, "filter_env_amount": 0,
                              "amp_attack": 4000, "amp_decay": 1, "amp_sustain": 100, "amp_release": 6000,
                              "velocity": 0, "level": -12})
    instrument(sc, "Voces", {"osc1_wave": 0, "osc2_wave": 2, "osc2_semitones": 0, "osc2_detune": 0,
                             "osc_mix": 30, "cutoff": 1100, "resonance": 8, "filter_env_amount": 0,
                             "amp_attack": 3500, "amp_decay": 1, "amp_sustain": 100, "amp_release": 5000,
                             "velocity": 0, "level": -14})
    notes(sc, clip(sc, "Organo", 78), [(38, 0, 78, 90), (50, 0, 78, 70)])
    line = []
    for k in (0, 1):
        o = 48 * k
        line += [(53, 2 + o, 13, 80), (52, 12 + o, 13, 80), (50, 22 + o, 13, 80), (57, 32 + o, 13, 75)]
    notes(sc, clip(sc, "Voces", 78), [n for n in line if n[1] < 78])
    sc.run("mix.insert", track="Organo", slot=0, plugin="eq_7band",
           params={"hpf_on": 1, "hpf_freq": 40, "lpf_on": 1, "lpf_freq": 4000, "low_mid_gain": -3})
    sc.run("mix.insert", track="Organo", slot=1, plugin="room_reverb",
           params={"mix": 15, "pre_delay": 30, "decay": 7, "size": 100, "damping": 3500, "diffusion": 90, "low_cut": 80})
    sc.run("mix.insert", track="Voces", slot=0, plugin="eq_7band",
           params={"hpf_on": 1, "hpf_freq": 150, "lpf_on": 1, "lpf_freq": 5000, "mid_freq": 900, "mid_gain": 3})
    sc.run("mix.insert", track="Voces", slot=1, plugin="room_reverb",
           params={"mix": 40, "pre_delay": 60, "decay": 9, "size": 100, "damping": 3200, "diffusion": 95, "low_cut": 150})
    sc.run("mix.volume", tracks=["Organo"], db=-6)
    sc.run("mix.volume", tracks=["Voces"], db=-4)
    sc.tool("save_session", path=BASE + r"\sesiones\ambiente.scraft", replace=True)
    print(json.dumps(sc.run("file.bounce_mix", path=BASE + r"\render\ambiente_raw.wav", format="wav", bit_depth=24,
                            start={"seconds": 0}, end={"seconds": 78}, normalize=False, dither=False)))
