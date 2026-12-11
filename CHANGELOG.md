# @pedrocalasblasco/geoblocks

## 0.3.0

### Minor Changes

- ae0088f: `GBMap` ya no importa el CSS de Leaflet ni de MapLibre: lo importa la app, solo el del motor que use. En la 0.2.0, si faltaba uno de los dos motores, Vite sustituía el import de su `.css` por un marcador (`__vite-optional-peer-dep:…`) que rompía el servidor de desarrollo, así que había que instalar los dos aunque se usara uno. Ahora quien use un solo motor instala solo ese.

  ⚠️ Añade en `main.ts` el CSS del motor que uses:

  ```ts
  import 'leaflet/dist/leaflet.css' // map-library="leaflet"
  import 'maplibre-gl/dist/maplibre-gl.css' // map-library="maplibre"
  ```

  Si falta, `GBMap` avisa una vez en consola de qué archivo hay que importar. El README también corrige dónde va `provideMaplibreWorker`: en el `setup` del componente raíz (`App.vue`), no en `main.ts`, porque es un `provide` de Vue.

## 0.2.0

### Minor Changes

- 3d2d239: El worker de MapLibre lo aporta el proyecto, con `provideMaplibreWorker(url)` en la raíz de la app o con la prop `maplibreWorkerUrl` de `GBMap`. En la 0.1.0, `GBMap` lo importaba con `?worker&url`, y eso hacía caer el preempaquetado de dependencias de Vite (`UNLOADABLE_DEPENDENCY`) en cualquier proyecto que importase `/map`, usara MapLibre o no. Ahora la librería no usa sintaxis propia de ningún bundler.

  ⚠️ Quien use `map-library="maplibre"` tiene que añadir, con Vite:

  ```ts
  import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
  import { provideMaplibreWorker } from '@pedrocalasblasco/geoblocks/map'

  provideMaplibreWorker(workerUrl)
  ```

  Sin URL, `GBMap` avisa una vez en consola. Además, los `.js` publicados ya no apuntan a sourcemaps que no se incluyen en el paquete, y desaparecen los avisos `Failed to load source map`.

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
