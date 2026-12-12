---
'@pedrocalasblasco/geoblocks': minor
---

`GBMapTimeControls` tiene las mismas props de apariencia que `GBMapTimeRangeControls`: `trackColor` (color de la barra de fondo) y `dateFormat`, `timeFormat` y `limitsFormat` (formatos de la fecha, la hora y los límites: un preset, opciones de `Intl` o un patrón de date-fns). Con `timeFormat: false` no se muestra la hora.

Su barra deja de pintarla el navegador, que elegía el color según el acento (casi negra en tema claro con algunos): ahora usa el color de borde del tema y se ve igual en los dos controles.
