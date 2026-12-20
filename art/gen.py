"""Genera imágenes con FLUX.2 klein 4B (ComfyUI local, puerto 8199).
Uso: python gen.py jobs.json   (lista de {name, prompt, w, h, seed, steps})
"""
import json, sys, time, urllib.request, urllib.parse, os, shutil

URL = "http://127.0.0.1:8199"
OUT = r"D:\Ohmio\art\raw"
COMFY_OUT = r"D:\AI3D\ComfyUI\output"


def post(path, data):
    req = urllib.request.Request(URL + path, data=json.dumps(data).encode(), headers={"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req).read())


def get(path):
    return json.loads(urllib.request.urlopen(URL + path).read())


def graph(prompt, w, h, seed, steps, cfg):
    return {
        "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "flux-2-klein-4b-fp8.safetensors", "weight_dtype": "default"}},
        "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen_3_4b.safetensors", "type": "flux2", "device": "default"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "flux2-vae.safetensors"}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["2", 0], "text": prompt}},
        "5": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["2", 0], "text": ""}},
        "6": {"class_type": "EmptyFlux2LatentImage", "inputs": {"width": w, "height": h, "batch_size": 1}},
        "7": {"class_type": "Flux2Scheduler", "inputs": {"steps": steps, "width": w, "height": h}},
        "8": {"class_type": "KSamplerSelect", "inputs": {"sampler_name": "euler"}},
        "9": {"class_type": "RandomNoise", "inputs": {"noise_seed": seed}},
        "10": {"class_type": "CFGGuider", "inputs": {"model": ["1", 0], "positive": ["4", 0], "negative": ["5", 0], "cfg": cfg}},
        "11": {"class_type": "SamplerCustomAdvanced", "inputs": {"noise": ["9", 0], "guider": ["10", 0], "sampler": ["8", 0], "sigmas": ["7", 0], "latent_image": ["6", 0]}},
        "12": {"class_type": "VAEDecode", "inputs": {"samples": ["11", 0], "vae": ["3", 0]}},
        "13": {"class_type": "SaveImage", "inputs": {"images": ["12", 0], "filename_prefix": "ohmio"}},
    }


def run(job):
    g = graph(job["prompt"], job.get("w", 1024), job.get("h", 1024), job.get("seed", 7), job.get("steps", 4), job.get("cfg", 1.0))
    pid = post("/prompt", {"prompt": g})["prompt_id"]
    t0 = time.time()
    while True:
        h = get("/history/" + pid)
        if pid in h:
            st = h[pid].get("status", {})
            if st.get("status_str") == "error":
                print("ERROR", job["name"], json.dumps(st)[:800], flush=True)
                return None
            imgs = h[pid]["outputs"]["13"]["images"]
            src = os.path.join(COMFY_OUT, imgs[0].get("subfolder", ""), imgs[0]["filename"])
            dst = os.path.join(OUT, job["name"] + ".png")
            shutil.copyfile(src, dst)
            print("OK", job["name"], f"{time.time()-t0:.1f}s", dst, flush=True)
            return dst
        if time.time() - t0 > 900:
            print("TIMEOUT", job["name"], flush=True)
            return None
        time.sleep(2)


if __name__ == "__main__":
    jobs = json.load(open(sys.argv[1], encoding="utf-8"))
    for j in jobs:
        run(j)
    print("DONE", flush=True)
