---
'@pedrocalasblasco/geoblocks': minor
---

Nueva capa `'vectorfield'`: partículas que siguen un campo de vectores (viento, corrientes), con código propio en un canvas 2D, igual en Leaflet y en MapLibre y sin dependencias nuevas. `options.data` admite la URL de un JSON, una rejilla `{ bbox, width, height, u, v }`, los registros de grib2json o un PNG codificado; el aspecto va en `LayerStyle.particles` (`color`, que puede depender de `'speed'`, `width`, `density`, `trail` y `speed`). Va con el reloj de las animaciones y tiene versión quieta, recorte, exportación y leyenda. Nuevos tipos `VectorFieldOptions`, `VectorFieldGrid`, `VectorFieldRecord`, `VectorFieldImage` y `ParticlesStyle`.
