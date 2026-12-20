"""Ordena los trabajos de Wan por prioridad para la web: lo esencial primero, por si la noche no da para todo."""
import json

ART = "D:/Ohmio/art/"
clips = {j["name"]: j for j in json.load(open(ART + "jobs3_clips.json", encoding="utf-8"))}
abbey = json.load(open(ART + "jobs3_abbey.json", encoding="utf-8"))[0]
order = ["idle_breath", "blink", "look_visitor", "spread", "tilt_a", "caw", "feathers", "look_around",
         "abbey", "throat", "tilt_b", "wing_adjust", "shake", "tail", "flap"]
jobs = [abbey if n == "abbey" else clips[n] for n in order]
assert len(jobs) == len(clips) + 1
json.dump(jobs, open(ART + "jobs3_queue.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(jobs), "trabajos en cola")
