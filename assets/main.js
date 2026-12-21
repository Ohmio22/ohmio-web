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

/* ---------- Sonido (por defecto, con el botón para silenciarlo) ---------- */

// Música: «Vestigio» (Suno), en bucle con un fundido de 6 s, así que no se acaba nunca.
// Cuervo: graznidos reales del National Park Service (dominio público), con sala y ecualización en SoundCraft.
// Alas, plumas, sacudida y noche: SoundCraft. Cada efecto empieza en la primera imagen de su clip y suena
// desde el instante en que está el vídeo: el «craa» sale con el pico abierto y el aleteo con las alas.
// Cómo se hicieron y sus niveles: art/sound/.
const sound = (() => {
  const btn = document.querySelector(".sound");
  const slider = document.querySelector(".sound-vol");
  const files = btn?.dataset.samples ? JSON.parse(btn.dataset.samples) : {};
  const dB = (v) => 10 ** (v / 20);
  // Niveles de reproducción (dB) medidos en el master, con la música a -20 LUFS.
  const LEVEL = { caw: -6, alas: -7.3, ajuste_a: -11.5, ajuste_b: -12, sacudida: -4.8, plumas_a: -7.9, plumas_b: -6.8, noche: -28.3 };
  const GROUP = {
    caw: [1, 2, 3, 4, 5, 6].map((n) => `graznido${n}`),
    alas: ["alas"],
    ajuste: ["ajuste_a", "ajuste_b"],
    plumas: ["plumas_a", "plumas_b"],
    sacudida: ["sacudida"],
  };
  const CHANNEL = { caw: "caws", alas: "wings", ajuste: "wings", plumas: "wings", sacudida: "wings" };
  const LOOP = 278, XF = 6; // «Vestigio» dura 284 s: a los 278 s vuelve a empezar, fundiéndose durante 6 s.
  const SLOTS = [33.5, 105.8, 171.5, 244.0]; // pasajes tranquilos de la música en los que grazna el cuervo
  const BEAK = 0.48; // el primer «craa» llega 0,48 s después de empezar el clip
  const KEY = "ohmio-sonido";
  let prefs = {};
  try {
    prefs = JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {}
  let vol = typeof prefs.vol === "number" ? Math.min(1, Math.max(0, prefs.vol)) : 0.6; // volumen inicial bajo
  let on = false, ctx, master, duck, ch, ambient, hideT, offT, fetched = false, awake = false;
  let music = [], active = 0, crossing = false, heroIn = true, lastCaw = -1e9;
  const buffers = {}, lastPick = {}, live = new Set();
  const gain = () => vol * vol; // el oído percibe el volumen de forma logarítmica

  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ on, vol }));
    } catch {}
  };
  function ramp(param, value, tc) {
    const t = ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
    param.setTargetAtTime(value, t, tc);
  }

  function player(src, loop, out) {
    const a = new Audio();
    a.preload = "auto";
    a.loop = loop;
    a.src = src;
    const g = ctx.createGain();
    ctx.createMediaElementSource(a).connect(g).connect(out);
    return { a, g };
  }

  async function load(name, url) {
    try {
      const res = await fetch(url);
      if (res.ok) buffers[name] = await ctx.decodeAudioData(await res.arrayBuffer());
    } catch {}
  }

  // El contexto, los canales y los efectos cortos (graznidos, alas): se preparan al abrir la página,
  // así ya están listos en el primer gesto del visitante (por ejemplo las alas de «Entrar»).
  function setup() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    // Canales separados: música, ambiente, graznidos y alas.
    ch = Object.fromEntries(["music", "ambient", "caws", "wings"].map((n) => {
      const g = ctx.createGain();
      g.connect(master);
      return [n, g];
    }));
    duck = ctx.createGain();
    duck.connect(ch.music);
  }
  function fetchAll() {
    if (fetched) return;
    fetched = true;
    for (const [n, u] of Object.entries(files)) if (!/^(music|musicLite|noche)$/.test(n)) load(n, u);
  }
  // La música y la noche solo empiezan a descargarse cuando van a sonar.
  function players() {
    if (music.length) return;
    // En móviles o con ahorro de datos, la versión ligera de la música (2,6 MB en vez de 4 MB).
    const light = matchMedia("(max-width: 48rem)").matches || conn.saveData;
    const src = (light && files.musicLite) || files.music;
    if (src) {
      music = [player(src, false, duck), player(src, false, duck)];
      music[1].g.gain.value = 0;
      music.forEach((m) => {
        m.a.addEventListener("timeupdate", loop);
        m.a.addEventListener("ended", loop);
        m.a.addEventListener("playing", () => (awake = ctx.state === "running"));
      });
    }
    if (files.noche) {
      ambient = player(files.noche, true, ch.ambient);
      ambient.g.gain.value = dB(LEVEL.noche);
    }
  }

  // El bucle: a los 278 s empieza el otro reproductor desde el principio y los dos se funden 6 s (igual potencia).
  function loop() {
    const cur = music[active];
    if (crossing || !on || (cur.a.currentTime < LOOP && !cur.a.ended)) return;
    crossing = true;
    const next = music[1 - active];
    next.a.currentTime = 0;
    next.a.play().catch(() => {});
    const n = 64, up = new Float32Array(n), down = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * (Math.PI / 2);
      up[i] = Math.sin(x);
      down[i] = Math.cos(x);
    }
    const t = ctx.currentTime;
    next.g.gain.cancelScheduledValues(t);
    next.g.gain.setValueCurveAtTime(up, t, XF);
    cur.g.gain.cancelScheduledValues(t);
    cur.g.gain.setValueCurveAtTime(down, t, XF);
    active = 1 - active;
    setTimeout(endCross, (XF + 0.3) * 1000);
  }
  function endCross() {
    if (!crossing) return;
    const old = music[1 - active];
    old.a.pause();
    old.g.gain.cancelScheduledValues(ctx.currentTime);
    old.g.gain.value = 0;
    music[active].g.gain.cancelScheduledValues(ctx.currentTime);
    music[active].g.gain.value = 1;
    crossing = false;
  }

  function fadeOut(v, tc) {
    ramp(v.g.gain, 0, tc);
    try {
      v.src.stop(ctx.currentTime + tc * 8);
    } catch {}
    live.delete(v);
  }

  // La música baja 2,5 dB mientras el cuervo grazna (los dos «craa» van de 0,4 s a 4,2 s del clip).
  function duckFor(t0) {
    const p = duck.gain, now = ctx.currentTime;
    p.cancelScheduledValues(now);
    p.setValueAtTime(p.value, now);
    p.setTargetAtTime(dB(-2.5), Math.max(now, t0 + 0.4), 0.05);
    p.setTargetAtTime(1, Math.max(now, t0 + 4.2), 0.5);
  }

  function start() {
    setup();
    fetchAll();
    players();
    clearTimeout(offT);
    ctx.resume().catch(() => {});
    // Dentro del gesto: así Safari deja sonar los dos reproductores, también el del bucle de dentro de 278 s.
    if (music.length) {
      music[active].a.play().catch(() => {});
      const other = music[1 - active].a;
      if (other.paused && !crossing) other.play().then(() => crossing || other.pause()).catch(() => {});
    }
    ambient?.a.play().catch(() => {});
    ramp(master.gain, gain(), 0.8);
  }
  function stop() {
    if (!ctx) return;
    ramp(master.gain, 0, 0.3);
    for (const v of [...live]) fadeOut(v, 0.2);
    offT = setTimeout(() => {
      if (on) return;
      endCross();
      music.forEach((m) => m.a.pause());
      ambient?.a.pause();
    }, 1500);
  }
  function show() {
    btn.setAttribute("aria-pressed", String(on));
    btn.setAttribute("aria-label", on ? btn.dataset.off : btn.dataset.on);
    if (slider) slider.hidden = !on;
  }
  function set(next) {
    on = next;
    show();
    on ? start() : stop();
    save();
  }

  // La página entra con sonido; el botón lo silencia, y si el visitante lo silenció, vuelve callada.
  // Los navegadores no dejan sonar nada hasta que el visitante toca la página (un clic, un toque o una tecla;
  // desplazarse no cuenta): si no lo permiten al abrir, el sonido arranca en ese primer gesto.
  const GESTURES = ["pointerdown", "pointerup", "touchend", "keydown", "click"];
  function wake(e) {
    if (awake) return GESTURES.forEach((g) => removeEventListener(g, wake, true));
    if (!on || e.target.closest?.(".sound, .sound-vol")) return; // el botón decide por sí mismo
    start();
  }

  if (btn) {
    btn.addEventListener("click", () => set(!on));
    if (slider) {
      slider.value = String(vol);
      slider.addEventListener("input", () => {
        vol = Number(slider.value);
        if (ctx && on) ramp(master.gain, gain(), 0.05);
        save();
      });
    }
    on = prefs.on !== false;
    show();
    if (on) {
      setup();
      GESTURES.forEach((g) => addEventListener(g, wake, true));
      // Si el navegador ya lo permite (por ejemplo, al volver de la otra lengua), suena al momento.
      ctx.addEventListener("statechange", () => ctx.state === "running" && on && !music.length && start());
      if (ctx.state === "running") start();
      else setTimeout(fetchAll, 1500);
    }
  }

  // Pestaña oculta: todo se apaga y se detiene; al volver, el sonido regresa poco a poco.
  document.addEventListener("visibilitychange", () => {
    if (!on || !ctx) return;
    clearTimeout(hideT);
    if (document.hidden) {
      ramp(master.gain, 0, 0.15);
      hideT = setTimeout(() => {
        if (!document.hidden) return;
        endCross();
        music.forEach((m) => m.a.pause());
        ambient?.a.pause();
        ctx.suspend().catch(() => {});
      }, 700);
    } else {
      ctx.resume().catch(() => {});
      music[active]?.a.play().catch(() => {});
      ambient?.a.play().catch(() => {});
      ramp(master.gain, gain(), 1);
    }
  });

  const playing = () => on && ctx?.state === "running" && music.length > 0 && !music[active].a.paused && music[active].a.currentTime > 0;

  return {
    // ¿Toca graznar? true si el pico del clip que empezará dentro de `startsIn` s cae en un pasaje tranquilo
    // de la música (±3 s); false si suena la música y no toca; null si no hay música: el cuervo decide solo.
    cawDue(startsIn) {
      if (!playing()) return null;
      if (ctx.currentTime - lastCaw < 30) return false;
      const m = (music[active].a.currentTime + startsIn + BEAK) % LOOP;
      return SLOTS.some((s) => {
        const d = Math.abs(m - s);
        return Math.min(d, LOOP - d) <= 3;
      });
    },
    // Suena desde `at` segundos: el momento del clip en que está el vídeo. Nunca la misma grabación dos veces seguidas.
    // keep: sigue sonando aunque el cuervo salga de la vista (las alas de «Entrar»).
    play(kind, at = 0, keep = false) {
      if (!on || !ctx || ctx.state !== "running" || !GROUP[kind]) return;
      const list = GROUP[kind];
      const opts = list.filter((n) => buffers[n] && (list.length < 2 || n !== lastPick[kind]));
      if (!opts.length || (!heroIn && !keep)) return;
      const name = opts[Math.floor(Math.random() * opts.length)];
      const buf = buffers[name];
      const offset = at + (ctx.outputLatency || ctx.baseLatency || 0);
      if (offset >= buf.duration) return;
      lastPick[kind] = name;
      const chan = CHANNEL[kind];
      for (const v of [...live]) if (v.chan === chan) fadeOut(v, 0.06); // sin sonidos duplicados
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = buf;
      g.gain.value = dB(LEVEL[name] ?? LEVEL[kind]);
      src.connect(g).connect(ch[chan]);
      const v = { src, g, chan, keep };
      live.add(v);
      src.onended = () => live.delete(v);
      src.start(0, offset);
      if (kind === "caw") {
        lastCaw = ctx.currentTime;
        duckFor(ctx.currentTime - offset);
      }
    },
    // Fuera del cuervo (al bajar por la página) sus sonidos se apagan; la música y la noche siguen.
    hero(visible) {
      heroIn = visible;
      if (!visible && ctx) for (const v of [...live]) if (!v.keep) fadeOut(v, 0.35);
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
  feathers: { w: 1.4, cd: 14, sound: "plumas" },
  tail: { w: 1, cd: 16 },
  wing_adjust: { w: 0.8, cd: 28, sound: "ajuste" },
  shake: { w: 0.5, cd: 45, sound: "sacudida" },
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

  // startsIn: segundos que faltan para que empiece el clip elegido.
  function choose(startsIn = 0) {
    if (special) {
      const s = special;
      special = null;
      return s;
    }
    // Con la música sonando, el cuervo grazna en los pasajes tranquilos de «Vestigio», y solo entonces.
    const due = clips.includes("caw") ? sound.cawDue(startsIn) : null;
    if (due) return "caw";
    const pAction = Math.min(0.85, 0.22 + idleRuns * 0.2);
    if (Math.random() > pAction) return "idle_breath";
    const now = performance.now() / 1000;
    const curious = near && now - near > 1.2;
    const pool = Object.entries(BEHAVIOUR).filter(([n, b]) => clips.includes(n) && n !== playing && now - (last[n] ?? -1e9) > b.cd && !(n === "caw" && due === false));
    if (!pool.length) return "idle_breath";
    const total = pool.reduce((t, [, b]) => t + b.w * (curious && b.curious ? 2.2 : 1), 0);
    let r = Math.random() * total;
    for (const [n, b] of pool) {
      r -= b.w * (curious && b.curious ? 2.2 : 1);
      if (r <= 0) return n;
    }
    return pool[0][0];
  }

  const left = () => Math.max(0, (cur.duration || 4) - cur.currentTime);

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
    if (BEHAVIOUR[name]?.sound) sound.play(BEHAVIOUR[name].sound, cur.currentTime);
    prepare(choose(left()));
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
    sound.hero(visible);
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
      prepare(choose(left()));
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
      prepare(choose(left()));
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
      sound.play("alas", cur.currentTime, true);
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
