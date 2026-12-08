---
'@pedrocalasblasco/geoblocks': minor
---

`LayerStyle.raster` ajusta el color de las capas WMS, de teselas, WMTS y COG: `brightness`, `contrast`, `saturation`, `hueRotate` y `resampling`. MapLibre usa sus propiedades `raster-*`; Leaflet, un filtro SVG con la misma cuenta, así que los dos motores dan el mismo color, también al exportar el mapa. `COGColorScale.colors` admite rampas con nombre (`'seq'`, `'div'`, `'precipitacion'`, `'temperatura'`, `'elevacion'`) y `breaks` para clases de color fijo, con su leyenda (los números, en el idioma activo). `WMSOptions.sldBody` manda un SLD del cliente con cada petición y con la leyenda. Nuevos `RasterStyle`, `RasterResampling`, `RasterRampName`, `RASTER_RAMPS` y `createColorScale`. Aviso: un `colorScale` con un color que no sea `#rrggbb` ahora da un error de carga, en vez de pintar colores erróneos sin avisar.
