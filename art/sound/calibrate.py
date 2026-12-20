import json, sys, os, wave, struct
sys.path.insert(0, r"D:\Ohmio\audio\tools")
from sc_mcp import SoundCraft
out = r"D:\Ohmio\audio\render\calib.wav"
os.makedirs(os.path.dirname(out), exist_ok=True)
with SoundCraft() as sc:
    sc.new_session("calib")
    sc.run("track.new", kind="instrument", format="mono", name="T", instrument="subtractive_synth")
    sc.run("mix.instrument", track="T", plugin="subtractive_synth", params={"amp_attack": 0.5, "osc1_wave": 1})
    c = sc.run("midi.new_clip", track="T", start={"seconds": 0}, end={"seconds": 4})["clip"]
    sc.run("midi.note_add", clip=c, pitch=69, start_ticks=960, length_ticks=480, velocity=127)
    print(json.dumps(sc.run("file.bounce_mix", path=out, format="wav", bit_depth=16, start={"seconds": 0}, end={"seconds": 3})))
w = wave.open(out)
n, ch, sr = w.getnframes(), w.getnchannels(), w.getframerate()
data = struct.unpack("<%dh" % (n * ch), w.readframes(n))
first = next(i for i, v in enumerate(data) if abs(v) > 300) // ch
last = max(i for i, v in enumerate(data) if abs(v) > 300) // ch
print("sr", sr, "ch", ch, "onset_s", first / sr, "end_s", last / sr)
