import json
base = "Realistic wildlife night footage, locked-off static camera on a tripod, no camera movement. A common raven (Corvus corax) perched on top of an old lichen-covered stone column under the full moon, soft fog drifting slowly in the dark background. "
neg = "camera movement, camera shake, zoom, pan, dolly, cut, scene change, morphing, deformed beak, beak changes shape, extra legs, extra wings, extra head, two birds, duplicate bird, distorted anatomy, glowing eyes, blood, red color, cartoon, painting, blurry, low quality, flicker, text, watermark"
S = "D:/Ohmio/art/raw/raven_d.png"
clips = [
 ("idle_breath", 73, 11, "The raven stays calm and still, breathing gently: its chest and throat feathers rise and fall very slightly, a faint night breeze stirs a few small feathers on its back. Its head stays in profile looking toward the horizon on the left."),
 ("blink", 49, 12, "The raven blinks once slowly, its eyelid closing and opening over its dark eye, then keeps looking toward the horizon on the left. The body stays still."),
 ("tilt_a", 73, 13, "The raven slowly tilts its head to one side with quiet curiosity, as if listening to a distant sound, and holds the pose. The body stays on the stone."),
 ("tilt_b", 73, 14, "The raven slowly lowers its head and tilts it, peering down at the ground below the column, then holds still. The body stays on the stone."),
 ("look_around", 97, 15, "The raven slowly turns its head to look back over its shoulder, pauses, then turns its head back and looks toward the horizon on the left again."),
 ("look_visitor", 97, 16, "The raven slowly turns its head toward the camera and looks directly into the lens with calm, intelligent curiosity, blinks once, and keeps watching the viewer."),
 ("feathers", 73, 17, "A soft gust of night wind ruffles the feathers on the raven's back, nape and throat; the raven fluffs its plumage slightly and then smooths it again."),
 ("throat", 49, 18, "The raven swallows; its shaggy throat hackles ripple and move gently, the beak stays closed."),
 ("shake", 73, 19, "The raven briefly shakes its whole body, its feathers fluffing up for a moment, then it settles and smooths its plumage."),
 ("wing_adjust", 73, 20, "The raven lifts its folded wings slightly away from its body and neatly refolds them, then stays still."),
 ("tail", 49, 21, "The raven flicks its long tail feathers and shifts its weight from one foot to the other on the stone."),
 ("caw", 73, 22, "The raven opens its beak wide and calls out with a deep croak, its throat hackles puffing out and its body leaning forward slightly with each call, then it closes its beak."),
 ("flap", 73, 23, "The raven half opens its large black wings and gives two slow restrained flaps without leaving the stone, then folds its wings back against its body."),
 ("spread", 73, 24, "The raven spreads its huge black wings fully open and takes off from the stone, flying straight toward the camera until its dark wings fill the whole frame."),
]
jobs = [{"kind": "video", "name": n, "start": S, "prompt": base + p, "negative": neg, "w": 1280, "h": 704, "frames": f,
         "seed": sd, "steps": 30, "cfg": 5, "shift": 8, "fps": 24} for n, f, sd, p in clips]
json.dump(jobs, open(r"D:\Ohmio\art\jobs3_clips.json", "w", encoding="utf-8"), indent=1)
print(len(jobs))
