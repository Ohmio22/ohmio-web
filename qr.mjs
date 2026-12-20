// QR de la edición digital: SVG ya generado por art/make_qr.py (sin dependencias en la web).
// Se inserta en línea y se comprueba que apunta exactamente al enlace de pago configurado.
import { readFileSync } from "node:fs";

const FILE = "src/img/qr/qr-edicion-digital.svg";

export function qrSvg(url, label) {
  const svg = readFileSync(FILE, "utf8").trim();
  const saved = (svg.match(/data-url="([^"]+)"/) || [])[1];
  if (saved !== url) throw new Error(`${FILE} apunta a ${saved}, no a ${url}. Regenera con: python art/make_qr.py "${url}"`);
  const safe = label.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  return svg.replace("<svg ", `<svg class="qr-code" role="img" aria-label="${safe}" `);
}
