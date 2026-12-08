---
'@pedrocalasblasco/geoblocks': minor
---

`LayerStyle.heatmap` pinta los puntos de una capa como un mapa de calor, igual en Leaflet y en MapLibre: radio e intensidad (fijos o por zoom), peso de cada punto (fijo o según sus datos), rampa de colores por densidad, opacidad y `maxZoom`, desde el que la capa vuelve a pintar sus elementos. La leyenda muestra la rampa de densidad. Nuevos tipos `HeatmapStyle`, `HeatmapColorStop` y `ZoomNumberValue`. Leaflet no necesita ninguna dependencia nueva.
