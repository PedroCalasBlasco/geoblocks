# @pedrocalasblasco/geoblocks

## 0.1.0

### Minor Changes

- cef0186: Primera versión pública. Componentes Vue 3 + TypeScript para visores de mapas y de datos hidrológicos, en seis entries para que cada proyecto cargue solo lo que usa:

  - **`@pedrocalasblasco/geoblocks`** (core): tema claro, oscuro o automático con tokens CSS `--gb-*` (`provideTheme`, `readTokens`), idioma con español de España por defecto e inglés incluido (`provideLocale`, `useLocale`), formateadores de números, fechas, duraciones y unidades, y `GBIcon` para iconos de cualquier librería.
  - **`/map`**: `GBMap`, agnóstico del motor (Leaflet o MapLibre), con capas GeoJSON, TopoJSON, KML/KMZ, WMS, WFS, teselas, WMTS, COG, MVT, campos vectoriales animados y secuencias de imágenes; un lenguaje de estilo común a los dos motores (`LayerStyle`), leyendas y más de veinte widgets `GBMap*`: controles de tiempo, mapas base, escala, leyenda, ubicación, coordenadas, búsqueda de direcciones, medición, cortinilla, perfil de elevación, exportación, mapa de situación...
  - **`/charts`**: `GBChart` con la misma API para ECharts (por defecto), Chart.js o ApexCharts (requiere licencia comercial), y las gráficas hidrológicas `GBHydrographChart` y `GBPrecipitationChart`, con exportación, tabla de datos y CSV accesibles.
  - **`/layout`**: `GBAppShell` y sus piezas `GBApp*` para la estructura de una aplicación de mapa, en escritorio y móvil.
  - **`/forms`**: botones, campos, desplegables, casillas, fechas y periodos, buscador con sugerencias, sliders y piezas de panel (`GBCollapsible`, `GBTreeList`).
  - **`/detail`**: ficha de estación (`GBDetailHeader`, `GBCard`, `GBStatusBadge`) y tarjetas hidrológicas.

  Componentes controlados (props y eventos, sin stores), accesibles con teclado y lector de pantalla, y sin framework de UI. Los motores de mapas y gráficas son `peerDependencies` opcionales: se instalan solo los que se usan.
