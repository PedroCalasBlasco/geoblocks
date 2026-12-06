---
'@pedrocalasblasco/geoblocks': minor
---

Nuevo widget `GBMapExport`: un botón que descarga la vista del mapa como PNG, con la leyenda de sus capas, una escala gráfica, la atribución y un título opcional. Emite `exported` (con el PNG) y `export-error`, y expone `exportImage()` para obtener el PNG sin descargarlo. Funciona con Leaflet y con MapLibre.

El `MapAdapter` gana `captureImage()`, que devuelve la vista como imagen (capas y gráficos, sin widgets), y se exporta el tipo `MapImage`.

En Leaflet, `GBMap` pide ahora las teselas (mapa base, Tiles, WMTS y WMS) con CORS (`crossOrigin: 'anonymous'`), como ya hacía MapLibre, para poder leerlas al exportar. Un servidor de teselas sin CORS deja de verse en Leaflet, igual que ya pasaba en MapLibre.
