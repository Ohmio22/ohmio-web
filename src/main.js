// Ohmio v3. El cuervo vive, la frase aparece, la sala responde.
import { animate, inView, stagger } from "./vendor/motion-mini.js";

const root = document.documentElement;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
const conn = navigator.connection || {};
// Equipos o conexiones modestas: el cuervo queda como imagen fija.
const lite = reduce || conn.saveData || /(^|-)2g|3g/.test(conn.effectiveType || "") || (navigator.deviceMemory && navigator.deviceMemory < 3);
window.__ohmioIntro = true;

const hero = document.querySelector(".hero");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);

/* ---------- Sonido ambiente (opcional, nunca automático) ---------- */

const sound = (() => {
  const btn = document.querySelector(".sound");
  let ctx, master, on = false;
  const samples = {};

  // Viento lejano sintetizado: ruido marrón filtrado con ráfagas lentas.
  function wind() {
    const len = ctx.sampleRate * 6;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.2;
    }
    // Funde el final con el principio para que el bucle no se note.
    const fade = ctx.sampleRate * 0.5;
    for (let i = 0; i < fade; i++) d[len - fade + i] = d[len - fade + i] * (1 - i / fade) + d[i] * (i / fade);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 420;
    bp.Q.value = 0.5;
    const gust = ctx.createGain();
    gust.gain.value = 0.55;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const depth = ctx.createGain();
    depth.gain.value = 0.35;
    lfo.connect(depth).connect(gust.gain);
    src.connect(bp).connect(gust).connect(master);
    src.start();
    lfo.start();
  }

  async function load(name, url) {
    try {
      const res = await fetch(url);
      if (res.ok) samples[name] = await ctx.decodeAudioData(await res.arrayBuffer());
    } catch {}
  }

  async function start() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      wind();
      const s = btn?.dataset.samples;
      if (s) for (const [n, u] of Object.entries(JSON.parse(s))) load(n, u);
    }
    await ctx.resume();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0.5, ctx.currentTime, 0.8);
  }
  function stop() {
    if (!ctx) return;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
  }
  btn?.addEventListener("click", () => {
    on = !on;
    btn.setAttribute("aria-pressed", String(on));
    btn.setAttribute("aria-label", on ? btn.dataset.off : btn.dataset.on);
    on ? start() : stop();
  });
  return {
    play(name, gain = 0.8) {
      if (!on || !ctx || !samples[name]) return;
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      g.gain.value = gain;
      src.buffer = samples[name];
      src.connect(g).connect(master);
      src.start();
    },
  };
})();

/* ---------- El cuervo: un animal con su propia conducta ---------- */

// Cada clip empieza y termina en la misma postura de reposo, así que se encadenan sin cortes.
// w: peso al elegir; cd: segundos que deben pasar antes de repetirlo.
const BEHAVIOUR = {
  blink: { w: 3, cd: 5 },
  throat: { w: 1.2, cd: 12 },
  tilt_a: { w: 2, cd: 12, curious: true },
  tilt_b: { w: 1.5, cd: 14, curious: true },
  look_around: { w: 1.3, cd: 16, curious: true },
  feathers: { w: 1.4, cd: 14 },
  tail: { w: 1, cd: 16 },
  wing_adjust: { w: 0.8, cd: 28 },
  shake: { w: 0.5, cd: 45 },
  caw: { w: 0.45, cd: 40, sound: "caw" },
  flap: { w: 0.3, cd: 60 },
};

function raven() {
  const box = hero?.querySelector(".raven");
  if (!box) return null;
  const clips = (box.dataset.clips || "").split(",").filter(Boolean);
  const still = box.querySelector(".raven-still");
  if (lite || !clips.includes("idle_breath")) return null;

  const size = innerWidth * Math.min(devicePixelRatio || 1, 2) >= 1100 ? 1280 : 854;
  const url = (name) => `${box.dataset.media}${name}-${size}.mp4`;
  const [a, b] = box.querySelectorAll(".raven-v");
  let cur = a, nxt = b;
  let queued = null, playing = null, idleRuns = 0, visible = true, started = false;
  let special = null, entering = false;
  const last = {};
  let near = 0;

  function choose() {
    if (special) {
      const s = special;
      special = null;
      return s;
    }
    const pAction = Math.min(0.85, 0.22 + idleRuns * 0.2);
    if (Math.random() > pAction) return "idle_breath";
    const now = performance.now() / 1000;
    const curious = near && now - near > 1.2;
    const pool = Object.entries(BEHAVIOUR).filter(([n, b]) => clips.includes(n) && n !== playing && now - (last[n] ?? -1e9) > b.cd);
    if (!pool.length) return "idle_breath";
    const total = pool.reduce((t, [, b]) => t + b.w * (curious && b.curious ? 2.2 : 1), 0);
    let r = Math.random() * total;
    for (const [n, b] of pool) {
      r -= b.w * (curious && b.curious ? 2.2 : 1);
      if (r <= 0) return n;
    }
    return pool[0][0];
  }

  function prepare(name) {
    queued = name;
    if (name === playing && cur.src.endsWith(url(name).split("/").pop())) return;
    nxt.src = url(name);
    nxt.preload = "auto";
    nxt.load();
  }

  async function swap() {
    const name = queued || "idle_breath";
    if (name === playing && !nxt.src.endsWith(url(name).split("/").pop())) {
      // Repite el mismo clip en el mismo vídeo: la última imagen es la primera.
      cur.currentTime = 0;
      await cur.play().catch(() => {});
    } else {
      if (nxt.readyState < 3) await new Promise((r) => nxt.addEventListener("canplay", r, { once: true }));
      nxt.currentTime = 0;
      await nxt.play().catch(() => {});
      nxt.classList.add("is-on");
      cur.classList.remove("is-on");
      cur.pause();
      [cur, nxt] = [nxt, cur];
    }
    playing = name;
    last[name] = performance.now() / 1000;
    idleRuns = name === "idle_breath" ? idleRuns + 1 : 0;
    if (BEHAVIOUR[name]?.sound) setTimeout(() => sound.play(BEHAVIOUR[name].sound), 350);
    prepare(choose());
  }

  [a, b].forEach((v) =>
    v.addEventListener("ended", () => {
      if (v !== cur) return;
      if (playing === "spread") {
        // Tras desplegar las alas vuelve al reposo, fuera de la vista del visitante.
        entering = false;
        queued = null;
        prepare("idle_breath");
        if (visible) swap();
        return;
      }
      if (entering) return; // Mantiene la última imagen (el reposo) hasta que lleguen las alas.
      if (visible) swap();
    })
  );

  // Pausa cuando nadie lo mira: fuera de pantalla o con la pestaña oculta.
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (!started) return;
    if (visible && cur.paused && !cur.ended) cur.play().catch(() => {});
    else if (visible && cur.ended) swap();
    else if (!visible) cur.pause();
  }, { threshold: 0.15 }).observe(box);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cur.pause();
    else if (visible && started) cur.play().catch(() => {});
  });

  // Curiosidad: si el puntero se acerca a su cabeza, mira más a menudo; no lo sigue.
  // La cabeza se sitúa en coordenadas de la imagen y se proyecta como object-fit: cover.
  const head = (box.dataset.head || "0.82,0.30").split(",").map(Number);
  function headOnScreen() {
    const r = box.getBoundingClientRect();
    const iw = still.naturalWidth || 1280, ih = still.naturalHeight || 704;
    const k = Math.max(r.width / iw, r.height / ih);
    const [px, py] = getComputedStyle(still).objectPosition.split(" ").map((v) => parseFloat(v) / 100);
    return {
      x: r.left + (r.width - iw * k) * px + head[0] * iw * k,
      y: r.top + (r.height - ih * k) * py + head[1] * ih * k,
      reach: Math.max(120, iw * k * 0.16),
    };
  }
  if (fine) {
    hero.addEventListener("pointermove", (e) => {
      const h = headOnScreen();
      const isNear = Math.hypot(e.clientX - h.x, e.clientY - h.y) < h.reach;
      if (isNear && !near) near = performance.now() / 1000;
      if (!isNear) near = 0;
    });
  }

  // Si el visitante se queda contemplando, el cuervo se vuelve hacia él, parpadea y regresa al horizonte.
  let still_ms = 0, lastLook = -1e9;
  const tick = 500;
  setInterval(() => {
    if (!started || !visible || document.hidden || scrollY > innerHeight * 0.3) return (still_ms = 0);
    still_ms += tick;
    const now = performance.now() / 1000;
    if (still_ms >= 6000 && clips.includes("look_visitor") && now - lastLook > 50 && !special) {
      lastLook = now;
      still_ms = -20000;
      special = "look_visitor";
      prepare(choose());
    }
  }, tick);
  addEventListener("scroll", () => (still_ms = 0), { passive: true });

  return {
    async begin() {
      cur.src = url("idle_breath");
      cur.preload = "auto";
      await new Promise((r) => {
        cur.addEventListener("canplay", r, { once: true });
        cur.load();
      });
      await cur.play().catch(() => {});
      cur.classList.add("is-on");
      playing = "idle_breath";
      started = true;
      prepare(choose());
    },
    // «Entrar»: despliega las alas; la pantalla se oscurece bajo ellas.
    // Devuelve el vídeo de las alas, o null si no llega a tiempo (entonces solo cae el velo).
    async spread() {
      if (!clips.includes("spread") || !started) return null;
      entering = true;
      nxt.src = url("spread");
      nxt.preload = "auto";
      nxt.load();
      const ready = nxt.readyState >= 3 || (await Promise.race([
        new Promise((r) => nxt.addEventListener("canplay", () => r(true), { once: true })),
        wait(2500).then(() => false),
      ]));
      if (!ready) {
        entering = false;
        return null;
      }
      nxt.currentTime = 0;
      await nxt.play().catch(() => {});
      nxt.classList.add("is-on");
      cur.classList.remove("is-on");
      cur.pause();
      [cur, nxt] = [nxt, cur];
      playing = "spread";
      return cur;
    },
  };
}

/* ---------- Apertura ---------- */

async function intro(bird) {
  if (!hero) return;
  const box = hero.querySelector(".raven");
  const lines = hero.querySelectorAll(".q-line");
  const sign = hero.querySelector(".sign");
  const enter = hero.querySelector(".enter");
  if (reduce) {
    root.classList.remove("intro");
    return;
  }
  await Promise.race([document.fonts.ready, wait(1200)]);
  [box, sign, enter, ...lines].forEach((el) => (el.style.opacity = "0"));
  root.classList.remove("intro");
  bird?.begin();

  // La escena se ilumina desde el negro.
  animate(box, { opacity: [0, 1] }, { duration: 3.2, easing: "ease-out" });
  // Cada verso se descubre de izquierda a derecha, como bajo una luz que avanza.
  lines.forEach((l, i) => {
    animate(
      l,
      { opacity: [0, 1], clipPath: ["inset(0 100% 0 0)", "inset(0 0% 0 0)"], filter: ["blur(6px)", "blur(0px)"] },
      { duration: 2.4, delay: 1.1 + i * 1.3, easing: "cubic-bezier(.33,.0,.2,1)" }
    );
  });
  animate(sign, { opacity: [0, 1] }, { duration: 1.8, delay: 1.1 + lines.length * 1.3 + 0.6 });
  animate(enter, { opacity: [0, 1] }, { duration: 1.4, delay: 1.1 + lines.length * 1.3 + 1.4 });
}

function enter(bird) {
  const link = hero?.querySelector(".enter");
  const veil = hero?.querySelector(".veil");
  if (!link || !veil) return;
  link.addEventListener("click", async (e) => {
    if (reduce) return;
    e.preventDefault();
    const target = document.querySelector(link.getAttribute("href"));
    const video = bird ? await bird.spread() : null;
    if (video) {
      // Las alas cubren la escena: la pantalla se oscurece con ellas.
      const dur = (video.duration || 3) * 1000;
      await wait(dur * 0.45);
    }
    await animate(veil, { opacity: [0, 1] }, { duration: video ? 0.7 : 0.9, easing: "ease-in" });
    target.scrollIntoView({ behavior: "instant" });
    target.querySelector("h2")?.setAttribute("tabindex", "-1");
    target.querySelector("h2")?.focus({ preventScroll: true });
    await wait(250);
    await animate(veil, { opacity: [1, 0] }, { duration: 1.4, easing: "ease-out" });
  });
}

/* ---------- La abadía: escena viva solo mientras se ve ---------- */

function scenes() {
  document.querySelectorAll(".scene-v").forEach((v) => {
    if (lite) return v.remove();
    const size = innerWidth * Math.min(devicePixelRatio || 1, 2) >= 1100 ? 1280 : 854;
    let loaded = false;
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        if (!loaded) {
          // La abadía va a media velocidad: nubes y cuervos lejanos más lentos, y el bucle de 4 s dura 8.
          v.defaultPlaybackRate = 0.5;
          v.src = `${v.dataset.src}-${size}.mp4`;
          v.playbackRate = 0.5;
          loaded = true;
          v.addEventListener("playing", () => v.classList.add("is-on"), { once: true });
        }
        v.play().catch(() => {});
      } else v.pause();
    }, { rootMargin: "200px" }).observe(v);
  });
}

/* ---------- Profundidad: cada capa se desplaza a su ritmo ---------- */

function parallax() {
  if (reduce) return;
  const layers = [...document.querySelectorAll("[data-depth]")];
  let ticking = false;
  const update = () => {
    const vh = innerHeight;
    for (const el of layers) {
      const host = el.closest("section") || el;
      const r = host.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) continue;
      const d = parseFloat(el.dataset.depth);
      const offset = host === hero ? -r.top * d : (r.top + Math.min(r.height, vh) / 2 - vh / 2) * -d;
      el.style.translate = `0 ${offset.toFixed(1)}px`;
    }
    ticking = false;
  };
  addEventListener("scroll", () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(update);
    }
  }, { passive: true });
  update();
}

/* ---------- Revelados ---------- */

function reveals() {
  const bar = document.querySelector(".bar");
  addEventListener("scroll", () => bar?.classList.toggle("is-solid", scrollY > innerHeight * 0.8), { passive: true });
  if (reduce) return;
  document.querySelectorAll(".ink-reveal").forEach((el) =>
    inView(el, () => {
      el.classList.add("is-in");
      setTimeout(() => el.classList.add("is-done"), 2800);
    }, { amount: 0.2 })
  );
  document.querySelectorAll(".rise, .signature, .ed-sep, .ed-qr").forEach((el) => inView(el, () => el.classList.add("is-in"), { amount: 0.3 }));
  document.querySelectorAll(".verses, .litany, .ed-lines").forEach((list) => {
    const items = list.querySelectorAll("li");
    items.forEach((v) => (v.style.opacity = "0"));
    inView(list, () => {
      animate(items, { opacity: [0, 1], filter: ["blur(6px)", "blur(0px)"] }, { duration: 1.4, delay: stagger(0.4), easing: "ease-out" });
    }, { amount: 0.3 });
  });
}

/* ---------- El libro en la sala ---------- */

function book() {
  const vol = document.querySelector(".volume-3d");
  const turn = document.querySelector(".turn");
  if (!vol) return;
  const rest = "rotateY(-26deg) rotateX(3deg)";
  if (!reduce) {
    vol.style.transform = "rotateY(-70deg) rotateX(4deg)";
    inView(vol, () => {
      animate(vol, { transform: ["rotateY(-70deg) rotateX(4deg)", rest] }, { duration: 2.2, easing: "cubic-bezier(.22,.61,.36,1)" }).then(() => (vol.style.transform = ""));
    }, { amount: 0.6 });
  }
  turn?.addEventListener("click", () => {
    vol.style.transform = "";
    const on = vol.classList.toggle("is-turned");
    turn.setAttribute("aria-pressed", String(on));
    turn.textContent = on ? turn.dataset.b : turn.dataset.a;
  });
  const stage = vol.closest(".stage");
  if (fine && !reduce) {
    stage.addEventListener("pointermove", (e) => {
      if (vol.classList.contains("is-turned")) return;
      const r = stage.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      vol.style.transform = `rotateY(${-26 + x * 26}deg) rotateX(${3 - ((e.clientY - r.top) / r.height - 0.5) * 6}deg)`;
    });
    stage.addEventListener("pointerleave", () => {
      if (!vol.classList.contains("is-turned")) vol.style.transform = "";
    });
  }
  const look = document.querySelector(".look");
  const dlg = document.querySelector(".samples");
  look?.addEventListener("click", () => dlg?.showModal());
}

/* ---------- Índice ---------- */

function menu() {
  const btn = document.querySelector(".menu-btn");
  const panel = document.getElementById("menu");
  if (!btn || !panel) return;
  const set = (open) => {
    btn.setAttribute("aria-expanded", String(open));
    btn.textContent = open ? btn.dataset.close : btn.dataset.open;
    panel.hidden = !open;
    document.body.style.overflow = open ? "hidden" : "";
    if (open) {
      const links = panel.querySelectorAll("a");
      links[0]?.focus();
      if (!reduce) {
        animate(panel, { opacity: [0, 1] }, { duration: 0.6 });
        animate(links, { opacity: [0, 1], filter: ["blur(6px)", "blur(0px)"] }, { duration: 0.8, delay: stagger(0.06) });
      }
    }
  };
  btn.addEventListener("click", () => set(btn.getAttribute("aria-expanded") !== "true"));
  panel.addEventListener("click", (e) => e.target.closest("a") && set(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !panel.hidden) {
      set(false);
      btn.focus();
    }
  });
}

/* ---------- Cambio de idioma: conserva la sección ---------- */

function language() {
  const link = document.querySelector(".lang");
  if (!link) return;
  const map = JSON.parse(link.dataset.map || "{}");
  link.addEventListener("click", (e) => {
    const sections = [...document.querySelectorAll("main > section[id]")];
    const current = sections.filter((s) => s.getBoundingClientRect().top < innerHeight * 0.4).pop();
    const target = current && map[current.id];
    if (target && current !== sections[0]) {
      e.preventDefault();
      location.href = `${link.getAttribute("href")}#${target}`;
    }
  });
}

/* ---------- Lector de poemas ---------- */

function poems() {
  const tabs = document.querySelectorAll(".poem-tab");
  tabs.forEach((tab) =>
    tab.addEventListener("click", () => {
      tabs.forEach((t) => t.setAttribute("aria-pressed", String(t === tab)));
      document.querySelectorAll(".poem").forEach((p) => {
        const show = p.id === tab.getAttribute("aria-controls");
        p.hidden = !show;
        if (show && !reduce) animate(p, { opacity: [0, 1] }, { duration: 0.8 });
      });
    })
  );
  document.querySelectorAll(".poem-lang").forEach((b) =>
    b.addEventListener("click", () => {
      const [a, c] = b.parentElement.querySelectorAll(".poem-version");
      const toAlt = !a.hidden;
      a.hidden = toAlt;
      c.hidden = !toAlt;
      b.textContent = toAlt ? b.dataset.b : b.dataset.a;
      if (!reduce) animate(toAlt ? c : a, { opacity: [0, 1] }, { duration: 0.8 });
    })
  );
}

const bird = raven();
menu();
language();
poems();
book();
parallax();
reveals();
scenes();
enter(bird);
intro(bird);
