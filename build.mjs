// Genera la web estática en dist/. Sin dependencias: node build.mjs
// PREVIEW=1 node build.mjs  -> muestra los avisos de material pendiente.
// SITE_URL=https://midominio.com node build.mjs -> dominio para SEO.
import { mkdir, rm, cp, writeFile, readFile } from "node:fs/promises";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import site from "./site.config.mjs";
import i18n from "./content/i18n.mjs";
import poems from "./content/poems.mjs";
import { qrSvg } from "./qr.mjs";

const OUT = "dist";
const PREVIEW = process.env.PREVIEW === "1";
const URL_ROOT = site.url.replace(/\/$/, "");
const BUILD_DATE = new Date().toISOString().slice(0, 10);
// Versión por contenido para que nadie vea HTML nuevo con CSS/JS viejos de la caché.
const ver = (f) => createHash("sha1").update(readFileSync(f)).digest("hex").slice(0, 8);
const V = { css: ver("src/styles.css"), js: ver("src/main.js") };

const PAGES = {
  es: { path: "/", base: "" },
  en: { path: "/en/", base: "../" },
};

// Anclas de sección por idioma (la clave es común a los dos).
const IDS = {
  es: { home: "inicio", threshold: "ohmio", darkness: "oscuridad", crow: "cuervo", book: "libro", digital: "edicion-digital", poems: "poemas", next: "proximamente", author: "autor", reader: "al-lector" },
  en: { home: "home", threshold: "ohmio", darkness: "darkness", crow: "crow", book: "book", digital: "digital-edition", poems: "poems", next: "coming-next", author: "author", reader: "to-the-reader" },
};

// Política de privacidad: ruta pública y prefijo hasta la raíz.
const PRIVACY = {
  es: { path: "/privacidad/", base: "../" },
  en: { path: "/en/privacy/", base: "../../" },
};

// Ilustraciones (generadas con FLUX.2 klein, en src/img/art/, tamaños 800/1280/1920).
const ART = {
  raven: { file: "raven-rest", w: 1280, h: 704, dir: "raven" },
  ruins: { file: "moon-ruins", w: 1920, h: 1088 },
  vanitas: { file: "vanitas", w: 1344, h: 1664 },
  retrato: { file: "ohmio-retrato", w: 1439, h: 1079, dir: "author" },
  dawn: { file: "dawn-flight", w: 1920, h: 1088 },
  gallery: { file: "gallery", w: 1920, h: 1088 },
  nest: { file: "nest", w: 1088, h: 1360 },
};

// Clips del cuervo (Wan 2.2 en local): src/media/raven/<nombre>-1280.mp4 y -854.mp4.
// Solo se publican los que existen; main.js decide cuándo suena cada uno.
const RAVEN_DIR = "src/media/raven";
const ravenClips = existsSync(RAVEN_DIR)
  ? [...new Set(readdirSync(RAVEN_DIR).filter((f) => /-1280\.mp4$/.test(f)).map((f) => f.replace(/-1280\.mp4$/, "")))].sort()
  : [];
const ABBEY = existsSync("src/media/abbey-1280.mp4");
// La obra del nido aparece cuando existe; hasta entonces la sección queda solo con el texto y las plumas.
const NEST = existsSync("src/img/art/nest-800.webp");

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const todo = (text) => (PREVIEW && text ? `<p class="todo">${esc(text)}</p>` : "");
const abs = (lang) => URL_ROOT + PAGES[lang].path;

// Estadísticas propias (src/stats.js): visitas y clics de compra, sin cookies.
const counter = (base) =>
  site.stats && !PREVIEW ? `\n<script defer src="${base}assets/stats.js?v=${ver("src/stats.js")}" data-url="${esc(site.stats)}"></script>` : "";
// Marca un enlace de compra para contar sus clics.
const track = (name) => ` data-compra="${name}"`;

const citeBook = (html) => html.replaceAll(esc(site.book.title), `<cite>${esc(site.book.title)}</cite>`);

// Plumas suspendidas (se quedan por decisión de Ohmio).
const feather = (lang, name, cls, depth) =>
  `<img class="feather ${cls}" data-depth="${depth}" src="${PAGES[lang].base}assets/img/art/${name}.webp" alt="" aria-hidden="true" loading="lazy" decoding="async">`;

function pic(lang, key, { alt = "", cls = "", eager = false, sizes = "100vw" } = {}) {
  const a = ART[key];
  const b = `${PAGES[lang].base}assets/img/${a.dir || "art"}/${a.file}`;
  const widths = a.w >= 1920 ? [800, 1280, 1920] : a.w >= 1280 ? [800, 1280] : [800, a.w];
  const srcset = [...new Set(widths)].map((w) => `${b}-${w}.webp ${w}w`).join(", ");
  const mid = widths.includes(1280) ? 1280 : widths[widths.length - 1];
  return `<img class="${cls}" src="${b}-${mid}.webp" srcset="${srcset}" sizes="${sizes}" width="${a.w}" height="${a.h}" alt="${esc(alt)}"${alt ? "" : ' aria-hidden="true"'} ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
}

function jsonLd(lang) {
  const t = i18n[lang];
  const person = {
    "@type": "Person",
    "@id": `${URL_ROOT}/#ohmio`,
    name: site.author.name,
    alternateName: site.author.alias,
    description: t.threshold.tagline,
    jobTitle: lang === "es" ? "Poeta y artista" : "Poet and artist",
    birthPlace: { "@type": "Place", name: lang === "es" ? "Aragón, España" : "Aragon, Spain" },
    url: abs(lang),
    image: site.author.portrait ? `${URL_ROOT}/assets/img/author/ohmio-retrato-1280.webp` : `${URL_ROOT}/assets/img/og-${lang}.jpg`,
    ...(site.social.length ? { sameAs: site.social.map((s) => s.url) } : {}),
  };
  const book = {
    "@type": "Book",
    "@id": `${URL_ROOT}/#el-llanto-del-cuervo`,
    name: site.book.title,
    author: { "@id": `${URL_ROOT}/#ohmio` },
    datePublished: String(site.book.year),
    genre: lang === "es" ? "Poesía" : "Poetry",
    description: t.book.synopsis.join(" "),
    inLanguage: ["es", "en"],
    url: `${abs(lang)}#${IDS[lang].book}`,
    sameAs: site.book.amazon,
    image: `${URL_ROOT}/assets/img/book/cubierta.jpg`,
    offers: [
      { "@type": "Offer", url: site.book.amazon, availability: "https://schema.org/InStock" },
      ...(site.book.digital
        ? [{ "@type": "Offer", name: t.digital.label, url: site.book.digital.checkout, price: String(site.book.digital.price), priceCurrency: site.book.digital.currency, availability: "https://schema.org/InStock" }]
        : []),
    ],
  };
  const quote = {
    "@type": "Quotation",
    text: t.hero.phrase,
    creator: { "@id": `${URL_ROOT}/#ohmio` },
    inLanguage: lang,
  };
  const website = {
    "@type": "WebSite",
    "@id": `${URL_ROOT}/#web`,
    name: "Ohmio",
    url: `${URL_ROOT}/`,
    inLanguage: ["es", "en"],
    about: { "@id": `${URL_ROOT}/#ohmio` },
  };
  const page = {
    "@type": "ProfilePage",
    url: abs(lang),
    name: t.meta.title,
    inLanguage: lang,
    mainEntity: { "@id": `${URL_ROOT}/#ohmio` },
    isPartOf: { "@id": `${URL_ROOT}/#web` },
    primaryImageOfPage: `${URL_ROOT}/assets/img/raven/raven-rest-1280.webp`,
  };
  return JSON.stringify({ "@context": "https://schema.org", "@graph": [website, page, person, book, quote] }).replaceAll("<", "\\u003c");
}

function head(lang) {
  const t = i18n[lang];
  const b = PAGES[lang].base;
  const other = lang === "es" ? "en" : "es";
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t.meta.title)}</title>${PREVIEW ? `\n<meta name="claude:search" content="Vista previa de la web oficial de un poeta, concebida como una obra de arte digital gótica: pinturas de cuervos, ruinas bajo la luna y bodegones en claroscuro, una frase que emerge de la oscuridad palabra a palabra, plumas y partículas flotando. Bilingüe en español e inglés, con su poética, el libro, poemas, biografía y carta al lector.">` : ""}
<meta name="description" content="${esc(t.meta.description)}">
<meta name="author" content="${esc(site.author.name)}">
<link rel="canonical" href="${abs(lang)}">
<link rel="alternate" hreflang="es" href="${abs("es")}">
<link rel="alternate" hreflang="en" href="${abs("en")}">
<link rel="alternate" hreflang="x-default" href="${abs("es")}">
<meta name="theme-color" content="#09090b">
<meta name="color-scheme" content="dark">
<meta property="og:type" content="profile">
<meta property="og:site_name" content="Ohmio">
<meta property="og:title" content="${esc(t.meta.title)}">
<meta property="og:description" content="${esc(t.meta.description)}">
<meta property="og:url" content="${abs(lang)}">
<meta property="og:locale" content="${t.locale}">
<meta property="og:locale:alternate" content="${i18n[other].locale}">
<meta property="og:image" content="${URL_ROOT}/assets/img/og-${lang}.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(t.hero.phrase)}. Ohmio">
<meta property="profile:first_name" content="Rubén">
<meta property="profile:last_name" content="López Palacio">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${b}assets/img/favicon.svg" type="image/svg+xml">
<link rel="icon" href="${b}assets/img/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${b}assets/img/apple-touch-icon.png">
<link rel="manifest" href="${b}site.webmanifest">
<link rel="preload" href="${b}assets/fonts/cormorant-garamond-latin-500-italic.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${b}assets/fonts/monsieur-la-doulaise-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" as="image" type="image/webp" imagesrcset="${b}assets/img/raven/raven-rest-800.webp 800w, ${b}assets/img/raven/raven-rest-1280.webp 1280w" imagesizes="100vw" fetchpriority="high">
<link rel="stylesheet" href="${b}assets/styles.css?v=${V.css}">
<script>(function(d){d.classList.add("js");if(!matchMedia("(prefers-reduced-motion: reduce)").matches){d.classList.add("intro");setTimeout(function(){if(!window.__ohmioIntro)d.classList.remove("intro")},2500)}})(document.documentElement)</script>
<script type="module" src="${b}assets/main.js?v=${V.js}"></script>
<script type="application/ld+json">${jsonLd(lang)}</script>${counter(b)}
</head>`;
}

function header(lang) {
  const t = i18n[lang];
  const id = IDS[lang];
  const other = lang === "es" ? "en" : "es";
  const otherHref = lang === "es" ? "en/" : "../";
  const map = Object.fromEntries(Object.keys(id).map((k) => [id[k], IDS[other][k]]));
  const keys = ["threshold", "darkness", "crow", "book", "poems", "next", "author", "reader"];
  const links = keys.map((k) => `<li><a href="#${id[k]}">${esc(t.nav[k])}</a></li>`).join("");
  return `<a class="skip" href="#${id.threshold}">${esc(t.skip)}</a>
<header class="bar">
  <a class="mark" href="#${id.home}" aria-label="Ohmio, ${esc(t.nav.home)}">Ohmio</a>
  <div class="bar-tools">
    <span class="sound-wrap"><button class="sound" type="button" aria-pressed="false" aria-label="${esc(t.hero.soundOn)}" data-on="${esc(t.hero.soundOn)}" data-off="${esc(t.hero.soundOff)}"${soundSamples(lang)}><span class="sound-ico" aria-hidden="true"><i></i><i></i><i></i></span><span class="sound-label">${esc(t.hero.sound)}</span></button><input class="sound-vol" type="range" min="0" max="1" step="0.01" value="0.6" aria-label="${esc(t.hero.volume)}" hidden></span>
    <a class="lang" href="${otherHref}" hreflang="${other}" lang="${other}" data-map='${esc(JSON.stringify(map))}'>${esc(t.otherLabel)}</a>
    <button class="menu-btn" type="button" aria-expanded="false" aria-controls="menu" data-open="${esc(t.nav.open)}" data-close="${esc(t.nav.close)}">${esc(t.nav.open)}</button>
  </div>
</header>
<div class="menu" id="menu" hidden>
  ${pic(lang, "ruins", { cls: "menu-art" })}
  <nav aria-label="${esc(t.nav.label)}"><ol>${links}</ol></nav>
</div>`;
}

function hero(lang) {
  const t = i18n[lang];
  const id = IDS[lang];
  const media = `${PAGES[lang].base}assets/media/raven/`;
  const lines = t.hero.lines.map((l) => `<span class="q-line">${esc(l)}</span>`).join(" ");
  return `<section class="hero" id="${id.home}" data-key="home">
  <div class="raven" data-media="${media}" data-clips="${ravenClips.join(",")}" data-head="0.57,0.2">
    ${pic(lang, "raven", { alt: t.hero.art, eager: true, cls: "raven-still" })}
    <video class="raven-v" muted playsinline preload="none" disablepictureinpicture aria-hidden="true"></video>
    <video class="raven-v" muted playsinline preload="none" disablepictureinpicture aria-hidden="true"></video>
  </div>
  <div class="hero-shade" aria-hidden="true"></div>
  ${feather(lang, "feather-book", "f1", 0.45)}
  ${feather(lang, "feather-b", "f2", 0.7)}
  ${feather(lang, "feather-b", "f3", 0.3)}
  <div class="hero-copy">
    <h1 class="quote"><span class="sr-only">Ohmio. </span>${lines}</h1>
    <p class="sign"><span class="sr-only">— </span>${esc(t.hero.sign)}</p>
  </div>
  <a class="enter" href="#${id.threshold}">${esc(t.hero.scroll)}</a>
  <div class="veil" aria-hidden="true"></div>
</section>`;
}

function threshold(lang) {
  const t = i18n[lang].threshold;
  const id = IDS[lang];
  const paths = t.paths.map(([k, label]) => `<li><a href="#${id[k]}">${esc(label)}</a></li>`).join("");
  return `<section class="sec threshold" id="${id.threshold}" data-key="threshold" aria-labelledby="h-ohmio">
  <div>
    <h2 id="h-ohmio">${esc(t.title)}</h2>
  </div>
  <div>
    <p class="tagline">${esc(t.tagline)}</p>
    <div class="prose">${t.body.map((p) => `<p>${citeBook(esc(p))}</p>`).join("")}</div>
  </div>
  <ul class="paths">${paths}</ul>
</section>`;
}

function darkness(lang) {
  const t = i18n[lang].darkness;
  return `<section class="sec darkness" id="${IDS[lang].darkness}" data-key="darkness" aria-labelledby="h-dark">
  <div class="plate" data-depth="0.14">
    <div class="ink-reveal scene">${pic(lang, "ruins")}${ABBEY ? `<video class="scene-v" muted playsinline loop preload="none" disablepictureinpicture aria-hidden="true" data-src="${PAGES[lang].base}assets/media/abbey"></video>` : ""}</div>
    <span class="moonlight" aria-hidden="true"></span><span class="fog" aria-hidden="true"></span><span class="fog two" aria-hidden="true"></span>
  </div>
  <div class="inner">
    <h2 id="h-dark">${esc(t.title)}</h2>
    <div class="prose">${t.body.map((p) => `<p>${esc(p)}</p>`).join("")}</div>
    <p class="verses-intro">${esc(t.versesIntro)}</p>
    <ul class="verses">${t.verses.map((v) => `<li>${esc(v)}</li>`).join("")}</ul>
    <p class="prose after">${esc(t.after)}</p>
    <blockquote class="creed"><p>${esc(t.creed)}</p></blockquote>
  </div>
</section>`;
}

function crow(lang) {
  const t = i18n[lang].crow;
  return `<section class="sec crow${NEST ? "" : " solo"}" id="${IDS[lang].crow}" data-key="crow" aria-labelledby="h-crow">
  ${feather(lang, "feather-a", "f4", 0.35)}
  ${feather(lang, "feather-book", "f5", 0.6)}
  ${NEST ? `<figure class="artwork rise">${pic(lang, "nest", { alt: t.art, sizes: "(min-width: 52rem) 45vw, 100vw" })}<figcaption>${esc(t.artCaption)}</figcaption></figure>` : ""}
  <div class="text">
    <h2 id="h-crow">${esc(t.title)}</h2>
    <p class="lead">${esc(t.lead)}</p>
    <ol class="litany">${t.litany.map((l) => `<li>${esc(l)}</li>`).join("")}</ol>
    <p class="flight">${esc(t.body)}</p>
    <p class="closing">${citeBook(esc(t.closing))}</p>
  </div>
</section>`;
}

function book(lang) {
  const t = i18n[lang].book;
  const b = `${PAGES[lang].base}assets/`;
  const c = site.book.cover;
  const samples = site.book.samples || [];
  return `<section class="sec book" id="${IDS[lang].book}" data-key="book" aria-labelledby="h-book">
  <div class="stage">
    ${pic(lang, "gallery", { cls: "stage-art" })}
    <span class="beam" aria-hidden="true"></span>
    <div class="volume">
      <div class="volume-3d">
        <img class="face front" src="${b}${c.front}-600.webp" srcset="${b}${c.front}-600.webp 600w, ${b}${c.front}-1000.webp 1000w" sizes="(min-width: 60rem) 16vw, 40vw" width="600" height="902" alt="${esc(t.coverAlt)}" loading="lazy" decoding="async">
        <span class="face gloss" aria-hidden="true"></span>
        <img class="face back" src="${b}${c.back}" width="600" height="903" alt="" aria-hidden="true" loading="lazy" decoding="async">
        <img class="face spine" src="${b}${c.spine}" width="40" height="1200" alt="" aria-hidden="true" loading="lazy" decoding="async">
        <span class="face edge" aria-hidden="true"></span>
      </div>
    </div>
    <div class="stage-tools">
      <button class="turn btn-quiet" type="button" aria-pressed="false" data-a="${esc(t.turn)}" data-b="${esc(t.turnBack)}">${esc(t.turn)}</button>
      ${samples.length ? `<button class="look btn-quiet" type="button" aria-haspopup="dialog">${esc(t.look)}</button>` : ""}
    </div>
  </div>
  <div class="placard">
    <div>
      <h2 id="h-book"><cite>${esc(t.title)}</cite></h2>
      <p class="book-meta label">${esc(t.kind)}</p>
      <p class="actions"><a class="btn" href="${site.book.amazon}" rel="noopener" target="_blank"${track("amazon-libro")}>${esc(t.buy)}</a></p>
      ${todo(t.todo)}
      ${samples.length ? "" : todo(t.samplesTodo)}
    </div>
    <div class="synopsis">${t.synopsis.map((p, i) => `<p${i === 0 ? ' class="opening"' : ""}>${citeBook(esc(p))}</p>`).join("")}</div>
  </div>
  ${samples.length ? `<dialog class="samples" aria-labelledby="samples-h"><h3 id="samples-h">${esc(t.lookTitle)}</h3><div class="samples-pages">${samples.map((src, i) => `<img src="${b}${src}" alt="${esc(t.lookTitle)} ${i + 1}" loading="lazy">`).join("")}</div><form method="dialog"><button class="btn-quiet">${esc(t.close)}</button></form></dialog>` : ""}
</section>`;
}

// Sonido (solo al pulsar «Sonido»): «Vestigio» en bucle, la noche, y los graznidos y aleteos de los clips del cuervo.
// Música de Suno; graznidos del National Park Service; efectos de SoundCraft. Ver art/sound/. Versionados por contenido.
function soundSamples(lang) {
  const files = {
    music: "vestigio.mp3",
    musicLite: "vestigio-ligera.mp3",
    noche: "noche.mp3",
    alas: "alas.mp3",
    ajuste_a: "ajuste_a.mp3",
    ajuste_b: "ajuste_b.mp3",
    plumas_a: "plumas_a.mp3",
    plumas_b: "plumas_b.mp3",
    sacudida: "sacudida.mp3",
    ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [`graznido${n}`, `graznido${n}.mp3`])),
  };
  const urls = Object.fromEntries(Object.entries(files).map(([n, f]) => [n, `media/sound/${f}`]).filter(([, f]) => existsSync(`src/${f}`))
    .map(([n, f]) => [n, `${PAGES[lang].base}assets/${f}?v=${ver(`src/${f}`)}`]));
  return Object.keys(urls).length ? ` data-samples="${esc(JSON.stringify(urls))}"` : "";
}

// Edición digital: venta del PDF en Payhip. Solo enlaza al pago oficial; aquí no hay ningún archivo del libro.
function digital(lang) {
  const d = site.book.digital;
  if (!d) return "";
  const t = i18n[lang].digital;
  const ext = `href="${esc(d.checkout)}" rel="noopener" target="_blank"`;
  return `<section class="sec digital" id="${IDS[lang].digital}" data-key="digital" aria-labelledby="h-digital">
  <div class="ed-sep" aria-hidden="true"><i></i><b></b><i></i></div>
  <div class="ed">
    <div class="ed-text">
      <p class="label rise">${esc(t.label)}</p>
      <h2 id="h-digital" class="rise"><cite>${esc(t.title)}</cite></h2>
      <blockquote class="ed-quote rise"><p>${t.quote.map(esc).join("<br>")}</p></blockquote>
      <ol class="ed-lines">${t.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ol>
      <p class="ed-desc rise">${esc(t.text)}</p>
      <p class="ed-meta label rise">${esc(t.meta)}</p>
      ${d.usd
        ? `<p class="ed-price rise"><data value="${d.usd.toFixed(2)}">${esc(t.usd).replace(/^(≈\s*US\$\s*)/, '<span class="cur">$1</span>')}</data></p>
      <p class="ed-price-note rise">${esc(t.priceNote)}</p>`
        : `<p class="ed-price rise"><data value="${d.price}">${esc(t.price)}</data></p>`}
      <p class="ed-buy rise"><a class="btn" ${ext}${track("payhip-boton")}>${esc(t.cta)}</a></p>
      <p class="ed-fine rise">${t.fine.map(esc).join("<br>")}</p>
    </div>
    <figure class="ed-qr">
      <a class="qr-window" ${ext}${track("payhip-qr")} aria-label="${esc(t.cta)}">
        <svg class="qr-arch" viewBox="0 0 231 152" aria-hidden="true" focusable="false"><path class="arch-out" d="M0.5 152 V147 A150 150 0 0 1 115.5 1.14 A150 150 0 0 1 230.5 147 V152"/><path class="arch-in" d="M8.5 152 V147 A142 142 0 0 1 115.5 9.4 A142 142 0 0 1 222.5 147 V152"/><path class="arch-gem" d="M115.5 30 l4 7 -4 7 -4 -7 z"/></svg>
        <span class="qr-plate">${qrSvg(d.checkout, t.qrLabel)}</span>
      </a>
      <figcaption>${esc(t.scan)}</figcaption>
    </figure>
  </div>
</section>`;
}

function poemText(text) {
  return text
    .trim()
    .split(/\n\s*\n/)
    .map((st) => `<p class="stanza">${st.split("\n").map(esc).join("<br>")}</p>`)
    .join("");
}

function poemsSection(lang) {
  const t = i18n[lang].poems;
  const alt = lang === "es" ? "en" : "es";
  let body;
  if (!poems.length) {
    body = `<div class="poems-empty">
      <p>${citeBook(esc(t.empty))}</p>
      <p class="actions"><a class="btn" href="${site.book.amazon}" rel="noopener" target="_blank"${track("amazon-poemas")}>${esc(t.emptyCta)}</a></p>
    </div>`;
  } else {
    const list = poems
      .map((p, i) => `<li><button type="button" class="poem-tab" aria-controls="poem-${p.slug}" aria-pressed="${i === 0}">${esc(p[lang].title)}</button></li>`)
      .join("");
    const arts = poems
      .map(
        (p, i) => `<article class="poem" id="poem-${p.slug}"${i === 0 ? "" : " hidden"}>
        <div class="poem-version" lang="${lang}"><h3>${esc(p[lang].title)}</h3>${poemText(p[lang].text)}</div>
        <div class="poem-version" lang="${alt}" hidden><h3>${esc(p[alt].title)}</h3>${poemText(p[alt].text)}</div>
        <button type="button" class="poem-lang" data-a="${esc(t.read)}" data-b="${esc(t.readBack)}">${esc(t.read)}</button>
      </article>`
      )
      .join("");
    body = `<div class="reader"><nav aria-label="${esc(t.list)}"><ol class="poem-list">${list}</ol></nav><div class="poem-stage">${arts}<p class="actions"><a class="btn" href="${site.book.amazon}" rel="noopener" target="_blank"${track("amazon-poemas")}>${esc(t.emptyCta)}</a></p></div></div>`;
  }
  return `<section class="sec poems" id="${IDS[lang].poems}" data-key="poems" aria-labelledby="h-poems">
  <h2 id="h-poems">${esc(t.title)}</h2>
  <p class="lead">${esc(t.lead)}</p>
  ${body}
  ${todo(t.todo)}
</section>`;
}

function next(lang) {
  const t = i18n[lang].next;
  return `<section class="sec next" id="${IDS[lang].next}" data-key="next" aria-labelledby="h-next">
  <div class="plate" data-depth="0.2">${pic(lang, "dawn", { cls: "ink-reveal" })}</div>
  <div class="inner">
    <h2 id="h-next">${esc(t.title)}</h2>
    <p class="year" aria-hidden="true">${esc(t.year)}</p>
    <p class="lead">${esc(t.body)}</p>
    ${todo(t.todo)}
  </div>
</section>`;
}

function author(lang) {
  const t = i18n[lang].author;
  const photo = site.author.portrait;
  return `<section class="sec author${photo ? " has-photo" : ""}" id="${IDS[lang].author}" data-key="author" aria-labelledby="h-author">
  <figure class="portrait rise">
    <div class="portrait-frame">${photo ? pic(lang, photo, { alt: t.portraitAlt, sizes: "(min-width: 52rem) 44vw, 92vw" }) : pic(lang, "vanitas", { sizes: "(min-width: 52rem) 30vw, 90vw" })}</div>
    <figcaption class="label">${esc(site.author.name)}</figcaption>
  </figure>
  <div class="author-text">
    <h2 id="h-author">${esc(t.title)}</h2>
    <div class="prose">${t.body.map((p, i) => `<p${i === 0 ? ' class="first"' : ""}>${esc(p)}</p>`).join("")}</div>
    ${photo ? "" : todo(t.todo)}
  </div>
</section>`;
}

function reader(lang) {
  const t = i18n[lang].reader;
  const c = i18n[lang].contact;
  const links = [
    `<li><a href="${site.book.amazon}" rel="noopener" target="_blank"${track("amazon-enlaces")}>${esc(c.amazon)}</a></li>`,
    ...site.social.map((s) => `<li><a href="${esc(s.url)}" rel="me noopener" target="_blank">${esc(s.name)}</a></li>`),
    ...(site.email ? [`<li><a href="mailto:${esc(site.email)}">${esc(c.email)}</a></li>`] : []),
  ].join("");
  return `<section class="sec letter" id="${IDS[lang].reader}" data-key="reader" aria-labelledby="h-reader">
  <h2 id="h-reader">${esc(t.title)}</h2>
  <div class="prose">${t.body.map((p) => `<p>${esc(p)}</p>`).join("")}</div>
  <p class="welcome">${esc(t.welcome)}</p>
  <p class="signature"><span class="name">${esc(t.sign[0])}</span><span class="alias">${esc(t.sign[1])}</span></p>
  <div class="links-block">
    <h3>${esc(c.title)}</h3>
    <ul class="links">${links}</ul>
    ${todo(c.todo)}
  </div>
</section>`;
}

function footer(lang) {
  const t = i18n[lang].footer;
  const visits = site.stats && !PREVIEW
    ? `<section class="visits" data-url="${esc(site.stats)}" aria-labelledby="h-visits" hidden>
    <h2 id="h-visits" class="label">${esc(t.visits.title)}</h2>
    <p class="visits-total"><span class="visits-n"></span> <span class="visits-unit" data-one="${esc(t.visits.one)}" data-many="${esc(t.visits.many)}"></span></p>
    <p class="visits-today" data-text="${esc(t.visits.today)}"></p>
    <ul class="visits-places" aria-label="${esc(t.visits.places)}"></ul>
    <p class="visits-since">${esc(t.visits.since)}</p>
  </section>
  <script defer src="${PAGES[lang].base}assets/contador.js?v=${ver("src/contador.js")}"></script>
`
    : "";
  return `${visits}<footer class="foot">
  <p>© ${site.book.year} ${esc(t.rights)}</p>
  <p><a href="${PAGES[lang].base}${PRIVACY[lang].path.slice(1)}">${esc(i18n[lang].privacy.link)}</a></p>
  <p><a href="#${IDS[lang].home}">${esc(t.top)}</a></p>
  <p class="foot-credit">${esc(t.credit)}</p>
</footer>`;
}

function page(lang) {
  return `${head(lang)}
<body>
${header(lang)}
<main>
${hero(lang)}
${threshold(lang)}
${darkness(lang)}
${crow(lang)}
${book(lang)}
${digital(lang)}
${poemsSection(lang)}
${next(lang)}
${author(lang)}
${reader(lang)}
</main>
${footer(lang)}
</body>
</html>
`;
}

const EXTERNAL = {
  google: "https://policies.google.com/privacy",
  github: "https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement",
  amazon: "https://www.amazon.com/gp/help/customer/display.html?nodeId=468496",
  payhip: "https://payhip.com/privacy",
  aepd: "https://www.aepd.es/",
};

function privacyPage(lang) {
  const t = i18n[lang].privacy;
  const { path, base } = PRIVACY[lang];
  const other = lang === "es" ? "en" : "es";
  const home = base + PAGES[lang].path.slice(1);
  const mail = esc(site.email);
  const fill = (text) =>
    esc(text)
      .replaceAll("{email}", `<a href="mailto:${mail}">${mail}</a>`)
      .replace(/\{(\w+)\}/g, (_, k) => `<a href="${EXTERNAL[k]}" rel="noopener" target="_blank">${esc(t.links[k])}</a>`);
  const sections = t.sections
    .filter((s) => !s.analytics || site.stats)
    .map((s) => `<h2>${esc(s.h)}</h2>\n${s.p.map((p) => `    <p>${fill(p)}</p>`).join("\n")}`)
    .join("\n    ");
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t.metaTitle)}</title>
<meta name="description" content="${esc(t.metaDescription)}">
<link rel="canonical" href="${URL_ROOT}${path}">
<link rel="alternate" hreflang="es" href="${URL_ROOT}${PRIVACY.es.path}">
<link rel="alternate" hreflang="en" href="${URL_ROOT}${PRIVACY.en.path}">
<link rel="alternate" hreflang="x-default" href="${URL_ROOT}${PRIVACY.es.path}">
<meta name="theme-color" content="#09090b">
<meta name="color-scheme" content="dark">
<link rel="icon" href="${base}assets/img/favicon.svg" type="image/svg+xml">
<link rel="icon" href="${base}assets/img/favicon-32.png" sizes="32x32" type="image/png">
<link rel="stylesheet" href="${base}assets/styles.css?v=${V.css}">${counter(base)}
</head>
<body class="legal">
<header class="legal-bar">
  <a class="mark" href="${home}">Ohmio</a>
  <a class="lang" href="${base}${PRIVACY[other].path.slice(1)}" hreflang="${other}" lang="${other}">${esc(i18n[lang].otherLabel)}</a>
</header>
<main class="legal-text">
  <h1>${esc(t.title)}</h1>
  <p class="lead">${esc(t.lead)}</p>
  <div class="legal-body">
    ${sections}
  </div>
  <p class="legal-date">${esc(t.updated)}</p>
  <p class="actions"><a class="btn" href="${home}">${esc(t.back)}</a></p>
</main>
</body>
</html>
`;
}

function notFound() {
  const t = i18n.es.notFound;
  const e = i18n.en.notFound;
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(t.title)} | Ohmio</title>
<meta name="robots" content="noindex">
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/styles.css?v=${V.css}">
</head>
<body class="lost">
<main class="sec">
  <h1>${esc(t.title)}</h1>
  <p class="lead">${esc(t.body)}</p>
  <p class="actions"><a class="btn" href="/">${esc(t.back)}</a></p>
  <div lang="en">
    <h2>${esc(e.title)}</h2>
    <p>${esc(e.body)}</p>
    <p><a href="/en/">${esc(e.back)}</a></p>
  </div>
</main>
</body>
</html>
`;
}

function sitemap() {
  const alt = `<xhtml:link rel="alternate" hreflang="es" href="${abs("es")}"/><xhtml:link rel="alternate" hreflang="en" href="${abs("en")}"/><xhtml:link rel="alternate" hreflang="x-default" href="${abs("es")}"/>`;
  const img = `<image:image><image:loc>${URL_ROOT}/assets/img/raven/raven-rest-1280.webp</image:loc></image:image>`;
  const url = (lang) => `<url><loc>${abs(lang)}</loc><lastmod>${BUILD_DATE}</lastmod>${alt}${img}</url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${url("es")}
${url("en")}
${["es", "en"].map((l) => `<url><loc>${URL_ROOT}${PRIVACY[l].path}</loc><lastmod>${BUILD_DATE}</lastmod></url>`).join("\n")}
</urlset>
`;
}

async function main() {
  await rm(OUT, { recursive: true, force: true });
  await mkdir(join(OUT, "en"), { recursive: true });
  await cp("src", join(OUT, "assets"), { recursive: true });
  await writeFile(join(OUT, "index.html"), page("es"));
  await writeFile(join(OUT, "en", "index.html"), page("en"));
  for (const lang of ["es", "en"]) {
    await mkdir(join(OUT, PRIVACY[lang].path), { recursive: true });
    await writeFile(join(OUT, PRIVACY[lang].path, "index.html"), privacyPage(lang));
  }
  await writeFile(join(OUT, "404.html"), notFound());
  await writeFile(join(OUT, "sitemap.xml"), sitemap());
  await writeFile(join(OUT, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${URL_ROOT}/sitemap.xml\n`);
  // Dominio propio para GitHub Pages (no hace falta en *.github.io).
  const host = new URL(URL_ROOT).hostname;
  if (!host.endsWith(".github.io") && !PREVIEW) await writeFile(join(OUT, "CNAME"), host + "\n");
  await writeFile(
    join(OUT, "site.webmanifest"),
    JSON.stringify({
      name: "Ohmio",
      short_name: "Ohmio",
      start_url: "./",
      display: "standalone",
      background_color: "#09090b",
      theme_color: "#09090b",
      icons: [{ src: "assets/img/icon-512.png", sizes: "512x512", type: "image/png" }],
    })
  );
  await writeFile(join(OUT, ".nojekyll"), "");
  const kb = (await readFile(join(OUT, "index.html"))).length / 1024;
  console.log(`dist/ listo (${PREVIEW ? "vista previa" : "producción"}), index.html ${kb.toFixed(1)} KB, ${URL_ROOT}`);
}

main();
