// Cuenta visitas y clics de compra sin cookies ni identificadores. Los datos van a una hoja de cálculo
// privada (ver analytics/Codigo.gs). Para no contar tus visitas, abre una vez ohmio.ink/#no-contar.
(() => {
  const url = document.currentScript.dataset.url;
  let propio = false;
  try {
    if (location.hash === "#no-contar") localStorage.setItem("ohmio-no-contar", "1");
    if (location.hash === "#contar") localStorage.removeItem("ohmio-no-contar");
    propio = localStorage.getItem("ohmio-no-contar") === "1";
  } catch {}
  if (propio || navigator.webdriver) return;

  // De qué web llega: la etiqueta utm_source del enlace o, si no hay, el dominio anterior.
  let origen = new URLSearchParams(location.search).get("utm_source") || "";
  let interna = false;
  try {
    const host = new URL(document.referrer).hostname.replace(/^www\./, "");
    interna = host === location.hostname.replace(/^www\./, "");
    if (!origen && !interna) origen = host;
  } catch {}

  const enviar = (extra) =>
    // credentials "omit": el navegador ni envía ni guarda cookies de Google.
    fetch(url, {
      method: "POST",
      mode: "no-cors",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      keepalive: true,
      body: JSON.stringify({
        p: location.pathname,
        r: origen,
        z: Intl.DateTimeFormat().resolvedOptions().timeZone,
        l: navigator.language,
        m: matchMedia("(pointer: coarse)").matches ? 1 : 0,
        ...extra,
      }),
    }).catch(() => {});

  // Pasar de una página de la web a otra no es una visita nueva.
  if (!interna) {
    const visita = () => {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", visita);
      enviar({ t: "visita" });
    };
    document.addEventListener("visibilitychange", visita);
    visita();
  }

  // Cada botón cuenta una vez por carga de página, aunque se pulse varias.
  const vistos = new Set();
  const clic = (e) => {
    const b = e.target.closest?.("[data-compra]")?.dataset.compra;
    if (!b || vistos.has(b) || (e.type === "auxclick" && e.button !== 1)) return;
    vistos.add(b);
    enviar({ t: "clic", b });
  };
  document.addEventListener("click", clic);
  document.addEventListener("auxclick", clic);
})();
