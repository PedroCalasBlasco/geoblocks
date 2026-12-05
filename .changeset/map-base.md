---
'@pedrocalasblasco/geoblocks': minor
---

Base común para los widgets sobre el mapa:

- `GBMap` provee a los widgets de su slot un `MapAdapter` ampliado (y lo expone como `adapter`) con `flyTo` (punto o extensión, animado salvo `prefers-reduced-motion`), `setGraphics` (gráficos propios por widget, en Leaflet y MapLibre), `setInteraction` (cursor, zoom con doble clic y `captureClicks`, que corta `map-click` y `feature-selected`) y `onPointer` (clic, doble clic, movimiento y menú contextual con su coordenada). También expone `flyTo`.
- Geocodificación: contrato `Geocoder`, `createNominatimGeocoder` (servidor configurable, parámetros extra, una petición por segundo y caché con el servidor público) y `provideGeocoder`/`useGeocoder`, con Nominatim público por defecto.
- Utilidades geográficas: `distance`, `lineLength`, `polygonArea`, `polygonPerimeter`, `circleRing`, `circleArea`, `rectangleRing`... y `parseCoordinates`/`formatCoordinates` (decimal y grados-minutos-segundos).
- Formatos: unidades `km`, `m²`, `ha` y `km²`, y `formatLength`/`formatArea`, que eligen la unidad (también en `useLocale()`).
