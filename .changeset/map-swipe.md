---
'@pedrocalasblasco/geoblocks': minor
---

Nuevo widget `GBMapSwipe`: cortinilla para comparar capas (p. ej. antes y después de una crecida). Una barra que se arrastra, o se mueve con el teclado, deja ver `leftLayers` a un lado y `rightLayers` al otro, en vertical u horizontal, con etiquetas opcionales y la posición en `v-model`. Cada capa se recorta en el propio motor, ráster o vectorial, en Leaflet y en MapLibre, y su parte recortada no recibe clics. `MapAdapter` gana `setLayerClip(layerId, rect | null)`, `useLayerManager` gana `setLayerClip()` y se exporta el tipo `ScreenRect`.
