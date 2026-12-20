"""Genera el QR del pago de la edición digital (Payhip) como SVG en src/img/qr/.

Uso:  pip install segno opencv-python-headless
      python art/make_qr.py "https://payhip.com/buy?link=1K6G5"

Fondo blanco puro, módulos negros, margen de seguridad de 4 módulos (estándar),
corrección de errores H. Comprueba al final que el PNG equivalente se lee y
devuelve exactamente la misma URL. build.mjs se niega a construir si la URL
guardada en el SVG no coincide con site.config.mjs (book.digital.checkout).
"""
import sys, os, tempfile
import segno

url = sys.argv[1] if len(sys.argv) > 1 else "https://payhip.com/buy?link=1K6G5"
qr = segno.make(url, error="h", micro=False, boost_error=False)
svg = qr.svg_inline(scale=1, border=4, dark="#000", light="#fff", omitsize=True, svgclass=None, lineclass=None)
svg = svg.replace("<svg ", f'<svg data-url="{url}" shape-rendering="crispEdges" ', 1)
out = os.path.join(os.path.dirname(__file__), "..", "src", "img", "qr", "qr-edicion-digital.svg")
with open(out, "w", encoding="utf-8") as f:
    f.write(svg + "\n")

try:
    import cv2
    png = os.path.join(tempfile.mkdtemp(), "qr.png")
    qr.save(png, scale=10, border=4, dark="#000", light="#fff")
    val, _, _ = cv2.QRCodeDetector().detectAndDecode(cv2.imread(png))
    assert val == url, f"el QR no devuelve la URL: {val!r}"
    print("QR", qr.designator, "leído correctamente:", val)
except ImportError:
    print("opencv no instalado: QR generado sin comprobar la lectura")
