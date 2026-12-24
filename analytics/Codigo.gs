/**
 * @OnlyCurrentDoc
 * Estadísticas de ohmio.ink. Va pegado a la hoja de cálculo «Estadísticas de ohmio.ink».
 * La web envía cada visita y cada clic de compra a doPost; el resumen se rehace al abrir la hoja.
 * No recibe ni guarda direcciones IP, cookies ni identificadores de visitante.
 */
const REGISTRO = "Registro";
const RESUMEN = "Resumen";
const ZONA = "Asia/Manila";
const MAX_DIA = 3000; // tope diario, por si alguien intenta llenar la hoja

const PAGINAS = ["/", "/en/", "/privacidad/", "/en/privacy/"];
const BOTONES = {
  "amazon-libro": "Amazon: sección del libro",
  "amazon-poemas": "Amazon: sección de poemas",
  "amazon-enlaces": "Amazon: enlaces del final",
  "payhip-boton": "Payhip: botón",
  "payhip-qr": "Payhip: pulsar el QR",
};
const PAISES = {
  "Asia/Manila": "Filipinas", "Europe/Madrid": "España", "Atlantic/Canary": "España", "Africa/Ceuta": "España",
  "America/Mexico_City": "México", "America/Monterrey": "México", "America/Tijuana": "México", "America/Cancun": "México", "America/Merida": "México", "America/Chihuahua": "México", "America/Hermosillo": "México", "America/Mazatlan": "México",
  "America/Bogota": "Colombia", "America/Lima": "Perú", "America/Santiago": "Chile", "America/Caracas": "Venezuela", "America/Guayaquil": "Ecuador", "America/La_Paz": "Bolivia", "America/Montevideo": "Uruguay", "America/Asuncion": "Paraguay", "America/Panama": "Panamá", "America/Costa_Rica": "Costa Rica", "America/Guatemala": "Guatemala", "America/El_Salvador": "El Salvador", "America/Tegucigalpa": "Honduras", "America/Managua": "Nicaragua", "America/Santo_Domingo": "República Dominicana", "America/Havana": "Cuba", "America/Puerto_Rico": "Puerto Rico",
  "America/Buenos_Aires": "Argentina", "America/New_York": "Estados Unidos", "America/Chicago": "Estados Unidos", "America/Denver": "Estados Unidos", "America/Phoenix": "Estados Unidos", "America/Los_Angeles": "Estados Unidos", "America/Detroit": "Estados Unidos", "America/Toronto": "Canadá", "America/Vancouver": "Canadá", "America/Sao_Paulo": "Brasil",
  "Europe/London": "Reino Unido", "Europe/Dublin": "Irlanda", "Europe/Paris": "Francia", "Europe/Berlin": "Alemania", "Europe/Rome": "Italia", "Europe/Lisbon": "Portugal", "Europe/Amsterdam": "Países Bajos", "Europe/Brussels": "Bélgica", "Europe/Zurich": "Suiza", "Europe/Vienna": "Austria", "Europe/Warsaw": "Polonia", "Europe/Prague": "Chequia", "Europe/Stockholm": "Suecia", "Europe/Oslo": "Noruega", "Europe/Copenhagen": "Dinamarca", "Europe/Helsinki": "Finlandia",
  "Asia/Singapore": "Singapur", "Asia/Tokyo": "Japón", "Asia/Hong_Kong": "Hong Kong", "Asia/Calcutta": "India", "Asia/Kolkata": "India", "Australia/Sydney": "Australia", "Australia/Melbourne": "Australia",
};

// Códigos para el contador público de la web, que escribe cada país en el idioma de la página.
const CODIGOS = {
  "Filipinas": "PH", "España": "ES", "México": "MX", "Colombia": "CO", "Perú": "PE", "Chile": "CL", "Venezuela": "VE", "Ecuador": "EC", "Bolivia": "BO", "Uruguay": "UY", "Paraguay": "PY", "Panamá": "PA", "Costa Rica": "CR", "Guatemala": "GT", "El Salvador": "SV", "Honduras": "HN", "Nicaragua": "NI", "República Dominicana": "DO", "Cuba": "CU", "Puerto Rico": "PR", "Argentina": "AR", "Estados Unidos": "US", "Canadá": "CA", "Brasil": "BR",
  "Reino Unido": "GB", "Irlanda": "IE", "Francia": "FR", "Alemania": "DE", "Italia": "IT", "Portugal": "PT", "Países Bajos": "NL", "Bélgica": "BE", "Suiza": "CH", "Austria": "AT", "Polonia": "PL", "Chequia": "CZ", "Suecia": "SE", "Noruega": "NO", "Dinamarca": "DK", "Finlandia": "FI",
  "Singapur": "SG", "Japón": "JP", "Hong Kong": "HK", "India": "IN", "Australia": "AU",
};

function doPost(e) {
  try {
    guardar(JSON.parse(e.postData.contents.slice(0, 1000)));
  } catch (err) {
    // Un envío mal formado se ignora: la web no espera respuesta.
  }
  return ContentService.createTextOutput("ok");
}

// Contador público: solo totales. Nada más de la hoja sale de aquí. Se recalcula cada cinco minutos.
function doGet() {
  const cache = CacheService.getScriptCache();
  let json = cache.get("contador");
  if (!json) {
    const hoy = Utilities.formatDate(new Date(), ZONA, "yyyy-MM-dd");
    json = JSON.stringify(contador(hoja(REGISTRO).getDataRange().getDisplayValues().slice(1), hoy));
    cache.put("contador", json, 300);
  }
  return ContentService.createTextOutput(json).setMimeType(ContentService.MimeType.JSON);
}

function contador(filas, hoy) {
  const visitas = filas.filter((f) => f[2] === "Visita");
  const porPais = {};
  visitas.forEach((f) => {
    const c = Object.prototype.hasOwnProperty.call(CODIGOS, f[6]) ? CODIGOS[f[6]] : "";
    if (c) porPais[c] = (porPais[c] || 0) + 1;
  });
  return {
    total: visitas.length,
    hoy: visitas.filter((f) => f[0] === hoy).length,
    paises: Object.entries(porPais).sort((a, b) => b[1] - a[1]),
  };
}

function guardar(d) {
  const clic = d.t === "clic";
  if (!clic && d.t !== "visita") return;
  if (!PAGINAS.includes(d.p)) return;
  if (clic && !Object.prototype.hasOwnProperty.call(BOTONES, d.b)) return;

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ahora = new Date();
    const hoy = Utilities.formatDate(ahora, ZONA, "yyyy-MM-dd");
    const props = PropertiesService.getScriptProperties();
    const [dia, n] = (props.getProperty("cuenta") || "").split("|");
    const total = dia === hoy ? Number(n) + 1 : 1;
    if (total > MAX_DIA) return;
    props.setProperty("cuenta", hoy + "|" + total);
    hoja(REGISTRO).appendRow([
      hoy,
      Utilities.formatDate(ahora, ZONA, "HH:mm"),
      clic ? "Clic" : "Visita",
      d.p,
      clic ? BOTONES[d.b] : "",
      limpio(d.r) || "Directo",
      pais(d.z),
      d.m === 1 ? "Móvil" : "Ordenador",
      limpio(d.l),
    ]);
  } finally {
    lock.releaseLock();
  }
}

// Solo letras, números y signos de un dominio o etiqueta: nada que la hoja pueda leer como fórmula.
function limpio(v) {
  return String(v || "").replace(/[^\w.\-\/]/g, "").replace(/^[^A-Za-z0-9]+/, "").slice(0, 60);
}

function pais(z) {
  const zona = limpio(z);
  if (Object.prototype.hasOwnProperty.call(PAISES, zona)) return PAISES[zona];
  if (zona.indexOf("America/Argentina/") === 0) return "Argentina";
  return zona || "Desconocido";
}

function hoja(nombre) {
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  let h = libro.getSheetByName(nombre);
  if (!h) {
    h = libro.insertSheet(nombre);
    if (nombre === REGISTRO) {
      h.getRange("A:B").setNumberFormat("@");
      h.appendRow(["Fecha", "Hora (Manila)", "Tipo", "Página", "Botón", "Origen", "País (aprox.)", "Dispositivo", "Idioma"]);
      h.setFrozenRows(1);
      h.getRange("1:1").setFontWeight("bold");
    }
  }
  return h;
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu("Estadísticas").addItem("Actualizar resumen", "actualizar").addToUi();
  actualizar();
}

function actualizar() {
  // Valores tal como se ven: la hoja convierte la fecha en un objeto Date, que no se puede comparar como texto.
  const filas = hoja(REGISTRO).getDataRange().getDisplayValues().slice(1);
  const h = hoja(RESUMEN);
  const tabla = resumen(filas, new Date());
  h.clear();
  h.getRange(1, 1, tabla.length, 4).setNumberFormat("@").setValues(tabla);
  h.setColumnWidth(1, 260);
  h.getRange("A1").setFontSize(16).setFontWeight("bold");
  tabla.forEach((f, i) => f[3] === "Total" && h.getRange(i + 1, 1, 1, 4).setFontWeight("bold").setBackground("#e4ded2"));
}

// Devuelve las filas del resumen: concepto, últimos 7 días, últimos 30 días y total.
function resumen(filas, ahora) {
  const desde = (dias) => Utilities.formatDate(new Date(ahora.getTime() - (dias - 1) * 864e5), ZONA, "yyyy-MM-dd");
  const d7 = desde(7), d30 = desde(30);
  const cuenta = (sel) => {
    const f = filas.filter(sel);
    return [f.filter((x) => String(x[0]) >= d7).length, f.filter((x) => String(x[0]) >= d30).length, f.length];
  };
  const visita = (f) => f[2] === "Visita";
  const clic = (f) => f[2] === "Clic";
  const cab = (t) => [t, "7 días", "30 días", "Total"];
  const vacia = ["", "", "", ""];
  const grupos = (titulo, col, base) => {
    const claves = [...new Set(filas.filter(base).map((f) => f[col]))];
    const lineas = claves.map((k) => [k, ...cuenta((f) => base(f) && f[col] === k)]).sort((a, b) => b[3] - a[3]).slice(0, 15);
    return [vacia, cab(titulo), ...(lineas.length ? lineas : [["Sin datos todavía", 0, 0, 0]])];
  };
  const v = cuenta(visita), c = cuenta(clic);
  const cada100 = v.map((n, i) => (n ? Math.round((c[i] / n) * 1000) / 10 : 0));
  const tabla = [
    ["Estadísticas de ohmio.ink", "", "", ""],
    ["Actualizado: " + Utilities.formatDate(ahora, ZONA, "dd/MM/yyyy HH:mm") + " (Manila)", "", "", ""],
    vacia,
    cab("Resumen"),
    ["Visitas", ...v],
    ["Clics en comprar", ...c],
    ["Clics por cada 100 visitas", ...cada100],
    ...grupos("Botones de compra", 4, clic),
    ...grupos("De dónde llegan", 5, visita),
    ...grupos("Países (aprox., por zona horaria)", 6, visita),
    ...grupos("Página de entrada", 3, visita),
    ...grupos("Dispositivos", 7, visita),
  ];
  return tabla.map((f) => f.map(String));
}
