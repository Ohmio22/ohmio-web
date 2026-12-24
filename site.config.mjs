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
    // Edición digital (PDF) vendida en Payhip. El botón y el QR usan SOLO el enlace directo de pago.
    // El PDF del libro nunca se sube a este repositorio ni a la web: lo entrega Payhip tras el pago.
    digital: {
      checkout: "https://payhip.com/buy?link=1K6G5",
      product: "https://payhip.com/b/1K6G5", // página del producto (referencia; no se enlaza)
      price: 550,
      currency: "PHP",
      // Precio que se muestra en dólares, orientativo: Payhip cobra en pesos (₱550).
      // Cambio usado: ₱64,075 por dólar (cierre del 11-12-2026) → 550 / 64,075 = 8,58 → 8,60.
      usd: 8.6,
      pages: 120,
    },
  },

  // Redes y enlaces oficiales. Añade solo perfiles reales, por ejemplo:
  // { name: "Instagram", url: "https://www.instagram.com/..." }
  social: [],

  // Correo público de contacto (opcional). Déjalo en null para no mostrarlo.
  email: "rubenlpalacio@gmail.com",

  // Estadísticas sin cookies: dirección /exec de la aplicación web de Google que guarda visitas y clics
  // en una hoja privada (código en analytics/Codigo.gs). Con null no se mide nada y la política de
  // privacidad omite ese apartado.
  stats: process.env.STATS_URL || "https://script.google.com/macros/s/AKfycbyxIFJ4J22cVyPcgfuLEOb_5xJU0Jkx8W5XeZWRn24VYH9BeEs2FHQO3eEyUHoXu-aO/exec",
};
