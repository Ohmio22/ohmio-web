// Configuración del sitio. Cambia aquí el dominio y los enlaces oficiales.
export default {
  // Dominio público definitivo, sin barra final. Se usa en canonical, hreflang,
  // sitemap y datos estructurados. Puede sobrescribirse con SITE_URL=... node build.mjs
  url: process.env.SITE_URL || "https://ohmio.ink",

  author: {
    name: "Rubén López Palacio",
    alias: "Ohmio",
    // Retrato artístico de Rubén (foto suya, en blanco y negro): src/img/author/ohmio-retrato-{800,1280}.webp.
    // Original intacto en art/retrato/. Pon null para volver al bodegón.
    portrait: "retrato",
  },

  book: {
    title: "El llanto del Cuervo",
    year: 2026,
    amazon: "https://www.amazon.com/dp/B0HWDY13XK?spcref=PRINT_LISTING",
    // Cuando tengas la cubierta real, guárdala como src/img/cubierta.jpg
    // (proporción 2:3, al menos 1000 px de alto) y pon aquí "img/cubierta.jpg".
    // Cubierta real (extraída del PDF de cubierta): portada, lomo y contraportada.
    cover: { front: "img/book/cubierta", back: "img/book/contraportada-600.webp", spine: "img/book/lomo.webp" },
    // Páginas interiores para «Hojear» (rutas dentro de src/, por ejemplo "img/book/pagina-1.webp").
    samples: [],
  },

  // Redes y enlaces oficiales. Añade solo perfiles reales, por ejemplo:
  // { name: "Instagram", url: "https://www.instagram.com/..." }
  social: [],

  // Correo público de contacto (opcional). Déjalo en null para no mostrarlo.
  email: null,
};
