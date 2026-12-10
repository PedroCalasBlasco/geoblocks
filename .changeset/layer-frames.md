---
'@pedrocalasblasco/geoblocks': minor
---

Nueva capa `'frames'`: una secuencia de fotogramas ráster (radar, satélite) de la que se ve `options.current`, con un fundido al pasar al siguiente, igual en Leaflet y en MapLibre. Cada fotograma es de teselas XYZ, una imagen con su extensión o un WMS temporal. Cambiar de fotograma no recarga la capa: tiene precargados los cercanos (`LayerStyle.frames: { fade, preload }`). La reproducción la lleva `GBMapTimeControls`, enlazado al índice. Nuevo `RenderedLayer.update` y `useLayerManager().updateLayer`, con los que `GBMap` aplica un cambio en el sitio antes de recargar una capa. Nuevos tipos `FramesOptions`, `LayerFrame`, `TileFrame`, `ImageFrame`, `WmsFrame` y `FramesStyle`.
