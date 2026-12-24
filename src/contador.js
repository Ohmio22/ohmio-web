// Contador visible al pie: total de visitas, las de hoy y los países. Pide solo totales (doGet en
// analytics/Codigo.gs) cuando el visitante se acerca al final; si algo falla, no aparece.
(() => {
  const box = document.querySelector(".visits");
  const foot = document.querySelector(".foot");
  if (!box || !foot || !("IntersectionObserver" in window)) return;
  const lang = document.documentElement.lang;
  const $ = (s) => box.querySelector(s);

  const pintar = ({ total, hoy, paises }) => {
    if (!(total > 0)) return;
    const num = new Intl.NumberFormat(lang);
    const nombre = new Intl.DisplayNames([lang], { type: "region" });
    const unidad = $(".visits-unit");
    $(".visits-n").textContent = num.format(total);
    unidad.textContent = total === 1 ? unidad.dataset.one : unidad.dataset.many;
    $(".visits-today").textContent = $(".visits-today").dataset.text.replace("{n}", num.format(hoy));
    $(".visits-places").replaceChildren(
      ...paises.slice(0, 8).map(([codigo, n]) => {
        const li = document.createElement("li");
        const b = document.createElement("b");
        b.textContent = num.format(n);
        li.append(nombre.of(codigo), " ", b);
        return li;
      })
    );
    box.hidden = false;
  };

  new IntersectionObserver(
    (entradas, ob) => {
      if (!entradas.some((e) => e.isIntersecting)) return;
      ob.disconnect();
      fetch(box.dataset.url, { credentials: "omit", referrerPolicy: "no-referrer" })
        .then((r) => r.json())
        .then(pintar)
        .catch(() => {});
    },
    { rootMargin: "1500px" }
  ).observe(foot);
})();
