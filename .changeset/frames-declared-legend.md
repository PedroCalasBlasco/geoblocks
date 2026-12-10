---
'@pedrocalasblasco/geoblocks': minor
---

Nueva opción `FramesOptions.legend` para declarar la leyenda de una capa `'frames'`. Hasta ahora solo tenían leyenda los fotogramas de un WMS temporal; los de teselas o imágenes salían en `GBMapLegend` como «Sin leyenda disponible». Las filas declaradas mandan sobre la del WMS, y sus colores `#rrggbb` se ajustan con `style.raster`, igual que los fotogramas.
