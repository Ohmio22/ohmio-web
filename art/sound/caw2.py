r"""Graznido v2 (SoundCraft por MCP): voz ronca más grave + aliento de ruido rosa filtrado, con el mismo «rrr».
python caw2.py  -> render\graznido_raw.wav + sesiones\graznido.scraft"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sc_mcp import SoundCraft
from build_sounds import BASE, instrument, clip, notes

SR = 48000
# Momentos del clip caw-*.mp4 (24 im/s) en que el pico se abre de golpe: imagen 12 y 76.
CALLS = [(0.52, 64, 61, 120), (3.18, 62, 59, 110)]  # inicio s, tono de ataque, tono de caída, fuerza
DUR = 0.43

with SoundCraft() as sc:
    sc.new_session("graznido")
    instrument(sc, "Cuervo", {"osc1_wave": 0, "osc2_wave": 1, "osc2_semitones": -12, "osc2_detune": 0,
                              "osc_mix": 40, "cutoff": 1800, "resonance": 25, "filter_env_amount": 30,
                              "amp_attack": 25, "amp_decay": 300, "amp_sustain": 70, "amp_release": 70,
                              "filter_attack": 15, "filter_decay": 250, "filter_sustain": 50, "filter_release": 100,
                              "glide": 110, "velocity": 40, "level": -8}, fmt="mono")
    items = []
    for start, hi, lo, vel in CALLS:
        items += [(hi, start, 0.12, vel), (lo, start + 0.09, DUR - 0.09, vel)]
    notes(sc, clip(sc, "Cuervo", 5.4), items)
    sc.run("mix.insert", track="Cuervo", slot=0, plugin="ring_mod", params={"effect": 0, "frequency": 55, "mix": 35})
    sc.run("mix.insert", track="Cuervo", slot=1, plugin="saturator", params={"drive": 12, "tone": 5000, "mix": 100, "output": -8})
    sc.run("mix.insert", track="Cuervo", slot=2, plugin="eq_7band",
           params={"hpf_on": 1, "hpf_freq": 300, "hpf_slope": 2, "low_mid_freq": 600, "low_mid_gain": -2,
                   "mid_freq": 1100, "mid_gain": 6, "mid_q": 1.2, "high_mid_freq": 2300, "high_mid_gain": 4, "high_mid_q": 1.5,
                   "high_shelf_freq": 4500, "high_shelf_gain": -6, "lpf_on": 1, "lpf_freq": 6000, "lpf_slope": 3})
    sc.run("mix.insert", track="Cuervo", slot=3, plugin="room_reverb",
           params={"mix": 18, "pre_delay": 15, "decay": 1.4, "size": 60, "damping": 4500, "low_cut": 300})
    # Aliento: ruido rosa en la garganta, solo mientras suena cada «craa».
    sc.run("track.new", kind="audio", format="mono", name="Aliento")
    for start, *_ in CALLS:
        r = sc.run("audiosuite.process", process="signal_generator", params={"waveform": 5, "level": -24},
                   tracks=["Aliento"], start={"seconds": start}, end={"seconds": start + DUR})
        c = r["clips"][0]
        sc.run("edit.fades_create", clip=c, side="in", length=int(0.03 * SR), shape="equal power")
        sc.run("edit.fades_create", clip=c, side="out", length=int(0.12 * SR), shape="equal power")
    sc.run("mix.insert", track="Aliento", slot=0, plugin="eq_7band",
           params={"hpf_on": 1, "hpf_freq": 900, "hpf_slope": 3, "mid_freq": 1800, "mid_gain": 6, "mid_q": 1,
                   "lpf_on": 1, "lpf_freq": 3800, "lpf_slope": 3})
    sc.run("mix.insert", track="Aliento", slot=1, plugin="ring_mod", params={"effect": 0, "frequency": 55, "mix": 50})
    sc.run("mix.insert", track="Aliento", slot=2, plugin="room_reverb",
           params={"mix": 18, "pre_delay": 15, "decay": 1.4, "size": 60, "damping": 4500, "low_cut": 300})
    sc.tool("save_session", path=BASE + r"\sesiones\graznido.scraft", replace=True)
    print(json.dumps(sc.run("file.bounce_mix", path=BASE + r"\render\graznido_raw.wav", format="wav", bit_depth=24,
                            start={"seconds": 0}, end={"seconds": 5.4}, normalize=False, dither=False)))
