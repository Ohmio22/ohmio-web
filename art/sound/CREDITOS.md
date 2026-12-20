# Sonido de ohmio.ink: procedencia

- **Música**: «Vestigio», creada por Ohmio con Suno (plan Pro, uso comercial incluido), versión 1 (canción 0e586db6).
  Original en el PC: D:\Ohmio\audio\suno\Vestigio_v1_0e586db6.mp3. Master: master_vestigio.py (-20 LUFS) y vestigio_ligera.py (móvil).
- **Graznidos**: grabaciones reales de cuervo común del US National Park Service, de dominio público
  (Yellowstone «RavenBlackSandBasin» y Grand Teton «Common Raven»). El NPS pide el crédito «National Park Service».
  Limpieza y alineado con el pico del clip caw: clean_calls.py; sala y ecualización en SoundCraft: graznidos_reales.py.
- **Alas, plumas, sacudida y noche**: hechos con SoundCraft (ArtCraft) a partir del movimiento de los clips
  (plan_fx.py → fx_soundcraft.py → master_fx.py; niveles en fx_levels.json).
- Cada efecto empieza en la primera imagen de su clip; la web lo hace sonar desde el instante en que está el vídeo.
- Bucle de la música: 278 s con fundido de 6 s. Graznidos en los pasajes tranquilos: 33,5 / 105,8 / 171,5 / 244,0 s.
