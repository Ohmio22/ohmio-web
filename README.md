# Ohmio, web oficial

Web literaria bilingüe (español e inglés) de Rubén López Palacio, Ohmio.
Estática, sin frameworks, lista para GitHub Pages o Cloudflare Pages.

## Dirección artística (v3)

La v3 sigue el brief *Cinematic Gothic Art Direction V2*. La v2 se conserva
completa como copia de seguridad en `ohmio-website-backups/v2-2026-12-20/`.

- **El cuervo y la frase comparten la portada.** Un cuervo grande (*Corvus
  corax*) descansa sobre una columna de piedra con líquenes, bajo la luna y la
  niebla. A su izquierda aparece la frase de *Caída* en dos versos:
  «Porque somos el anhelo de la esencia / que un día quiso saciar su deseo».
  Cada verso se descubre de izquierda a derecha, como bajo una luz que avanza;
  no hay animación palabra a palabra. Debajo firma «Ohmio» en caligrafía.
- **Sin sangre:** fuera las lágrimas, las gotas y la puntuación en forma de
  sangre. Las plumas se mantienen, por decisión de Rubén.
- **Comportamiento del cuervo** (`src/main.js`, `raven()`):
  - Reposo con respiración, y entre medias acciones elegidas al azar con pesos,
    tiempos de espera y pausas: parpadeo, garganta, cabeza ladeada a cada lado,
    mirar alrededor, plumas al viento, cola, ajustar el ala, sacudirse,
    graznar, aletear.
  - Si el puntero se acerca a su cabeza, mira alrededor más a menudo, pero no
    lo sigue.
  - Si el visitante se queda unos segundos contemplando, el cuervo vuelve la
    cabeza hacia él, parpadea y regresa al horizonte.
  - Al pulsar «Entrar» despliega las alas; la pantalla se oscurece bajo ellas y
    se abre la web.
  - Cada comportamiento es un clip corto que empieza y termina en la misma
    imagen de reposo, así que pueden encadenarse sin saltos. Se alternan dos
    elementos `<video>`; nada se deforma con CSS.
  - Se pausa fuera de pantalla y con la pestaña oculta. Con «reducir
    movimiento», ahorro de datos, conexión lenta o poca memoria se muestra la
    imagen fija.
- **Sonido opcional:** botón discreto en la barra; nunca suena solo y no se
  descarga nada hasta pulsarlo. Todo está hecho con SoundCraft (ArtCraft) por
  su MCP, con los scripts de `art/sound/`:
  - fondo «Nocturno de la abadía» (`src/media/sound/ambiente.mp3`, 48 s en
    bucle sin costura): bordón grave de re en octavas y una voz lenta, sin
    ruido ni ráfagas (`ambient2.py`);
  - graznido (`src/media/sound/graznido.mp3`): dos «craa» roncos alineados con
    el clip `caw`; el pico se abre en las imágenes 12 y 76 (0,52 s y 3,18 s),
    y `main.js` arranca el sonido en el mismo segundo en que va el vídeo
    (`caw2.py`).
  - Para rehacerlos: en el PC, `python ambient2.py` y `python caw2.py`
    (en `D:\Ohmio\audio\tools`), y aquí
    `python3 art/sound/master_sounds.py <render> src/media/sound`.
- **Escenas:** el umbral; *La naturaleza de mi oscuridad* sobre las ruinas con
  luz de luna variable y niebla en capas; *El cuervo* con su obra y las
  plumas; el libro real en 3D, girable, con brillo de luz y botón de Amazon;
  *2027*; *El autor* con su retrato (foto suya en blanco y negro, sin retocar); *Al lector*.
- **Tipografía** (todas OFL, alojadas en la web):
  - Títulos: Cormorant Garamond Semibold.
  - Poesía y la frase: Cormorant Garamond cursiva.
  - Texto: EB Garamond.
  - Navegación y etiquetas: Cinzel.
  - Firma: Monsieur La Doulaise.
- **Paleta:** obsidiana `#09090B`, marfil `#E4DED2`, oro viejo `#A58A59`,
  borgoña `#681522`, ceniza `#858185`.
- **Movimiento:** [Motion](https://motion.dev) (MIT), solo `animate`, `inView`
  y `stagger`.

## Producción del cuervo (todo local y gratuito)

No existe un modelo 3D con esqueleto de cuervo en el equipo, así que se eligió
la vía A del brief: secuencias prerrenderizadas que dirige JavaScript.

1. **Imagen de reposo:** FLUX.2 [klein] 4B en ComfyUI (`D:\Ohmio\art\raw\raven_d.png`).
2. **Clips:** Wan 2.2 TI2V 5B en ComfyUI, de imagen a vídeo, todos desde esa
   misma imagen. Prompts, semillas y ajustes en `art/jobs3_clips.json`;
   cliente en `art/gen3.py`.
3. **Montaje:** cada clip se recorta hasta su momento culminante y se cierra
   en espejo, de modo que vuelve exactamente a la imagen de reposo
   (`art/assemble_clips.py`). Las alas del «Entrar» van solo hacia delante.
4. **Salida:** H.264 sin audio en 1280 y 854 px, en `src/media/raven/`.
5. **Revisión de cada clip:** se mira la cabeza cada pocas imágenes (Wan puede
   deformar el cuervo al final o en un movimiento rápido) y se busca un salto de
   textura entre imágenes. Si deriva, `MAX_K` en `assemble_clips.py` corta antes
   (plumas en 42, agacharse en 46). El aleteo se descartó: al subir las alas
   aparecía una segunda cabeza falsa. El «Entrar» usa las alas desplegadas.
6. **Decodificación:** `VAEDecodeTiled` solo en espacio (`temporal_size` 4096);
   el troceado en el tiempo dejaba saltos cada 24 imágenes.

La abadía (`src/media/abbey-*.mp4`) es un bucle de Wan desde la pintura de las
ruinas, cerrado con un fundido, y se reproduce a media velocidad. La obra del
nido es FLUX.2 [klein] (`art/raw/nest_b.png`, elegida entre tres semillas).

## Contenido

Regla: solo datos verificados. Lo que falta aparece como aviso punteado
únicamente en la vista previa.

| Qué | Dónde |
| --- | --- |
| Textos de todas las secciones (ES/EN) | `content/i18n.mjs` |
| Poemas (cada uno en ES y EN) | `content/poems.mjs` |
| Dominio, Amazon, cubierta, redes, correo | `site.config.mjs` |

El español es el texto original de Rubén. El inglés es una traducción pendiente
de su revisión, salvo la frase central y la sinopsis, que son suyas.

## Generar la web

```bash
node build.mjs                 # producción, en dist/
PREVIEW=1 node build.mjs       # vista previa con avisos de material pendiente
SITE_URL=https://midominio.com node build.mjs
```

La web se genera así:

- Español en `/` e inglés en `/en/`.
- Etiquetas `hreflang`, `canonical` y Open Graph, con imagen propia por idioma.
- Datos estructurados: WebSite, ProfilePage, Person, Book y Quotation.
- Además: `sitemap.xml` con imágenes, `robots.txt`, `404.html` y un manifiesto.

## Edición digital (Payhip)

- La sección «Edición digital» va justo después del libro (botón de Amazon intacto). Textos literales de Rubén en `content/i18n.mjs` (`digital`).
- El botón y el QR llevan **solo** al pago oficial: `site.config.mjs` → `book.digital.checkout` (`https://payhip.com/buy?link=1K6G5`).
- El QR es un SVG generado en local: `python art/make_qr.py "<enlace>"` (segno; comprueba la lectura con OpenCV). `build.mjs` se niega a construir si el QR no apunta exactamente al enlace configurado.
- El QR va por encima del grano de película (z-index 61) para que nada se superponga al código; índice, barra y velo van por encima y llevan su propio grano.
- **El PDF del libro nunca entra en este repositorio ni en la web.** Lo entrega Payhip tras el pago; no hay descargas por JavaScript, parámetros ni redirecciones.

## Privacidad y estadísticas

- Política de privacidad en `/privacidad/` y `/en/privacy/` (textos en `content/i18n.mjs`, `privacy`).
- Estadísticas propias sin cookies: `src/stats.js` envía cada visita y cada clic de compra a una
  aplicación web de Google Apps Script (`analytics/Codigo.gs`), que los anota en una hoja de cálculo
  privada de Rubén. La hoja «Resumen» se rehace al abrirla.
- Contador visible antes del pie (`src/contador.js`): pide a esa misma aplicación (`doGet`) solo el total
  de visitas, las de hoy y las de cada país. Se recalcula cada cinco minutos; si no responde, no aparece.
- Se activan con `site.config.mjs` → `stats` (la dirección `/exec`). Con `null` no se mide nada y la
  política omite ese apartado.
- Si cambias `Codigo.gs`, pégalo en la hoja (Extensiones → Apps Script) y publica una **versión nueva**
  de la misma implementación, para conservar la dirección.
- Quien escanea el QR con otro dispositivo no pasa por la web y no se cuenta.
- Para no contar las visitas propias, abre una vez `https://ohmio.ink/#no-contar` en cada navegador
  (`#contar` lo deshace).

## Publicación (GitHub Pages, gratis)

La web está en **https://ohmio.ink** (con `www.ohmio.ink` redirigido allí),
servida por GitHub Pages desde la rama `gh-pages` de este repositorio.

- `main` guarda el código y el material; `gh-pages` solo la web generada.
- `node build.mjs` genera `dist/` con `SITE_URL=https://ohmio.ink` por defecto
  (ver `site.config.mjs`) y escribe el archivo `CNAME` con el dominio.
- Para publicar un cambio: genera `dist/` y sube su contenido a `gh-pages`.
- DNS en Porkbun: cuatro registros A y cuatro AAAA de GitHub Pages en el
  dominio raíz, `www` como CNAME a `ohmio22.github.io`, y el TXT de
  verificación del dominio de GitHub.
- HTTPS obligatorio con el certificado gratuito de GitHub Pages.

## Pendiente (material de Rubén)

- Opcional: una grabación real de graznido de cuervo, propia o de dominio
  público, si se quiere sustituir el graznido sintetizado.
- Dos a cuatro páginas interiores del libro para el botón «Hojear»
  (`site.config.mjs`, `book.samples`).
- Enlaces a redes. (Poemas publicados: «Caída», «Reflejo» y «Proscrito».)
- Páginas, ISBN y formatos del libro.
- Revisión de la traducción inglesa.
