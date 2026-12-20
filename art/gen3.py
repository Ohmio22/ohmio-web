"""Ohmio v3: imagenes (FLUX.2 klein 4B) y clips (Wan 2.2 TI2V 5B) en el ComfyUI local :8199.
Uso: python gen3.py jobs.json
  imagen: {"kind":"image","name","prompt","w","h","seed","steps":4,"cfg":1}
  video:  {"kind":"video","name","start":"D:/ruta/inicio.png","prompt","negative","w":1280,"h":704,
           "frames":97,"seed","steps":30,"cfg":5,"shift":8,"fps":24}
Las imagenes van a raw/<name>.png; los clips a clips/<name>/f_00000.png... y clips/<name>.mp4 (ffmpeg, CRF 12).
"""
import json, sys, time, urllib.request, urllib.parse, os, shutil, subprocess

URL = "http://127.0.0.1:8199"
ROOT = r"D:\Ohmio\art"
COMFY_IN = r"G:\Craft Anything MCP\work\comfy\input"


def post(path, data):
    req = urllib.request.Request(URL + path, data=json.dumps(data).encode(), headers={"Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req).read())


def get(path):
    return json.loads(urllib.request.urlopen(URL + path).read())


def fetch(img, dst):
    q = urllib.parse.urlencode({"filename": img["filename"], "subfolder": img.get("subfolder", ""), "type": img.get("type", "output")})
    with urllib.request.urlopen(URL + "/view?" + q) as r, open(dst, "wb") as f:
        shutil.copyfileobj(r, f)


def image_graph(j):
    w, h = j.get("w", 1024), j.get("h", 1024)
    return {
        "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "flux-2-klein-4b-fp8.safetensors", "weight_dtype": "default"}},
        "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "qwen_3_4b.safetensors", "type": "flux2", "device": "default"}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "flux2-vae.safetensors"}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["2", 0], "text": j["prompt"]}},
        "5": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["2", 0], "text": ""}},
        "6": {"class_type": "EmptyFlux2LatentImage", "inputs": {"width": w, "height": h, "batch_size": 1}},
        "7": {"class_type": "Flux2Scheduler", "inputs": {"steps": j.get("steps", 4), "width": w, "height": h}},
        "8": {"class_type": "KSamplerSelect", "inputs": {"sampler_name": "euler"}},
        "9": {"class_type": "RandomNoise", "inputs": {"noise_seed": j.get("seed", 7)}},
        "10": {"class_type": "CFGGuider", "inputs": {"model": ["1", 0], "positive": ["4", 0], "negative": ["5", 0], "cfg": j.get("cfg", 1.0)}},
        "11": {"class_type": "SamplerCustomAdvanced", "inputs": {"noise": ["9", 0], "guider": ["10", 0], "sampler": ["8", 0], "sigmas": ["7", 0], "latent_image": ["6", 0]}},
        "12": {"class_type": "VAEDecode", "inputs": {"samples": ["11", 0], "vae": ["3", 0]}},
        "13": {"class_type": "SaveImage", "inputs": {"images": ["12", 0], "filename_prefix": "ohmio3/" + j["name"]}},
    }


def video_graph(j):
    start = os.path.basename(j["start"])
    shutil.copyfile(j["start"], os.path.join(COMFY_IN, start))
    return {
        # fp8: con fp16 (9,5 GB) la VRAM compartida con otras apps se desbordaba a memoria del sistema (90 s/paso).
        "1": {"class_type": "UNETLoader", "inputs": {"unet_name": "wan2.2_ti2v_5B_fp16.safetensors", "weight_dtype": j.get("weight_dtype", "fp8_e4m3fn")}},
        # Codificador de texto en la GPU durante la carga (en CPU la RAM se agotaba con tus apps abiertas); ComfyUI lo descarga al cargar Wan.
        "2": {"class_type": "CLIPLoader", "inputs": {"clip_name": "umt5_xxl_fp8_e4m3fn_scaled.safetensors", "type": "wan", "device": j.get("te_device", "default")}},
        "3": {"class_type": "VAELoader", "inputs": {"vae_name": "wan2.2_vae.safetensors"}},
        "4": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["2", 0], "text": j["prompt"]}},
        "5": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["2", 0], "text": j.get("negative", "")}},
        "6": {"class_type": "LoadImage", "inputs": {"image": start}},
        "7": {"class_type": "Wan22ImageToVideoLatent", "inputs": {"vae": ["3", 0], "width": j.get("w", 1280), "height": j.get("h", 704),
                                                                  "length": j.get("frames", 97), "batch_size": 1, "start_image": ["6", 0]}},
        "8": {"class_type": "ModelSamplingSD3", "inputs": {"model": ["1", 0], "shift": j.get("shift", 8)}},
        "9": {"class_type": "KSampler", "inputs": {"model": ["8", 0], "seed": j.get("seed", 1), "steps": j.get("steps", 30), "cfg": j.get("cfg", 5),
                                                   "sampler_name": "uni_pc", "scheduler": "simple", "positive": ["4", 0], "negative": ["5", 0],
                                                   "latent_image": ["7", 0], "denoise": 1.0}},
        # Decodificado por teselas: entero, el VAE pedía 5 GB más de los que quedan libres y se iba a memoria compartida.
        "10": {"class_type": "VAEDecodeTiled", "inputs": {"samples": ["9", 0], "vae": ["3", 0], "tile_size": 512, "overlap": 96,
                                                         # Sin cortes en el tiempo: por tramos de 32 imágenes la textura saltaba en cada unión.
                                                         "temporal_size": 4096, "temporal_overlap": 8}},
        "11": {"class_type": "SaveImage", "inputs": {"images": ["10", 0], "filename_prefix": "ohmio3/" + j["name"]}},
    }


LAST_KIND = [None]


def free_if_switch(kind):
    # FLUX y Wan juntos llenan los 31 GB de RAM: descargar modelos al cambiar de familia.
    if LAST_KIND[0] is not None and LAST_KIND[0] != kind:
        post("/free", {"unload_models": True, "free_memory": True})
        time.sleep(8)
        print("FREE", LAST_KIND[0], "->", kind, flush=True)
    LAST_KIND[0] = kind


def run(j):
    free_if_switch(j.get("kind", "image"))
    g = image_graph(j) if j.get("kind", "image") == "image" else video_graph(j)
    out_node = "13" if j.get("kind", "image") == "image" else "11"
    pid = post("/prompt", {"prompt": g})["prompt_id"]
    t0 = time.time()
    while True:
        h = get("/history/" + pid)
        if pid in h:
            st = h[pid].get("status", {})
            if st.get("status_str") == "error":
                print("ERROR", j["name"], json.dumps(st)[:1500], flush=True)
                return
            imgs = h[pid]["outputs"][out_node]["images"]
            if j.get("kind", "image") == "image":
                dst = os.path.join(ROOT, "raw", j["name"] + ".png")
                fetch(imgs[0], dst)
            else:
                d = os.path.join(ROOT, "clips", j["name"])
                os.makedirs(d, exist_ok=True)
                for i, im in enumerate(imgs):
                    fetch(im, os.path.join(d, f"f_{i:05d}.png"))
                dst = os.path.join(ROOT, "clips", j["name"] + ".mp4")
                subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-framerate", str(j.get("fps", 24)), "-i", os.path.join(d, "f_%05d.png"),
                                "-c:v", "libx264", "-crf", "12", "-preset", "slow", "-pix_fmt", "yuv420p", dst], check=True)
            print("OK", j["name"], f"{time.time()-t0:.1f}s", dst, flush=True)
            return
        if time.time() - t0 > 4 * 3600:
            print("TIMEOUT", j["name"], flush=True)
            return
        time.sleep(3)


if __name__ == "__main__":
    os.makedirs(os.path.join(ROOT, "clips"), exist_ok=True)
    for j in json.load(open(sys.argv[1], encoding="utf-8")):
        if len(sys.argv) > 2 and j["name"] not in sys.argv[2].split(","):
            continue
        run(j)
    print("DONE", flush=True)
