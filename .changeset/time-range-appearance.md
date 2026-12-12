---
'@pedrocalasblasco/geoblocks': minor
---

`GBMapTimeRangeControls` se ve ahora como `GBMapTimeControls`: mismo ancho (720 px; 480 px en los laterales), misma barra (8 px) y mismos manejadores (16 px), centrados sobre ella. La barra de fondo, que no se veía, se pinta entera, y el foco del teclado se marca en el manejador que se mueve.

Nuevas props: `trackColor` (color de la barra de fondo) y `dateFormat`, `timeFormat` y `limitsFormat` (formatos de la fecha, la hora y los límites: un preset, opciones de `Intl` o un patrón de date-fns). Con `timeFormat: false` no se muestra la hora.
