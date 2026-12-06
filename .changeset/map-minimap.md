---
'@pedrocalasblasco/geoblocks': minor
---

Nuevo widget `GBMapMinimap`: mapa de situación pequeño, con un zoom menor que el del mapa, que enseña la vista como un recuadro. Un clic centra ahí el mapa, arrastrar el recuadro lo mueve y, enfocado, las flechas y + y − lo manejan con el teclado. Usa la capa base del mapa o una propia (`basemap`) y se pliega con su botón (`v-model:collapsed`). Funciona con Leaflet y con MapLibre.

El `MapAdapter` gana `createMinimap(container, options)`, que crea un minimapa del mismo motor y lo recrea con el mapa, y se exportan los tipos `MapBaseLayer`, `MinimapOptions` y `MinimapHandle`.
