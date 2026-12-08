---
'@pedrocalasblasco/geoblocks': minor
---

Animaciones en el estilo de las capas, iguales en Leaflet y MapLibre: `line.flow` (trazos que avanzan a lo largo de la línea, con la velocidad fija o según los datos) y `point.pulse` (un disco que sale del punto, crece y se desvanece). Van en el simbolizador, así que una regla puede limitarlos a unos elementos. `LayerStyle.animation` (`speed`, `paused`) controla los de una capa, y la prop `animations: 'auto' | 'off'` de `GBMap` los de todo el mapa. Un solo reloj por mapa los mueve y se para con la pestaña oculta o el mapa fuera de la vista; con movimiento reducido, `animations="off"` o al exportar se pintan quietos. Nuevos tipos `LineFlowStyle`, `PointPulseStyle`, `LayerAnimation` y `MapAnimations`.
