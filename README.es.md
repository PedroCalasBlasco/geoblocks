# @pedrocalasblasco/geoblocks

[![npm](https://img.shields.io/npm/v/@pedrocalasblasco/geoblocks)](https://www.npmjs.com/package/@pedrocalasblasco/geoblocks)
[![CI](https://github.com/PedroCalasBlasco/geoblocks/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/PedroCalasBlasco/geoblocks/actions/workflows/ci.yml)
[![Licencia: MIT](https://img.shields.io/badge/licencia-MIT-blue)](LICENSE)

[English](https://github.com/PedroCalasBlasco/geoblocks/blob/main/README.md) · **Español**

**GeoBlocks**: componentes **Vue 3 + TypeScript** para construir visores de mapas y de datos hidrológicos. Incluye los dominios de **mapas** (agnóstico del motor: Leaflet o MapLibre), **gráficas** (ECharts o Chart.js), **layout**, **formularios**, **detalle** (fichas de estación) y **tablas**.

**[Demo y documentación interactiva](https://pedrocalasblasco.github.io/geoblocks/)**: todos los componentes con sus props editables en vivo, un compositor de widgets sobre el mapa y un banco de estilos de capas.

## Instalación

```bash
npm install @pedrocalasblasco/geoblocks
```

Instala la librería y `date-fns`; `vue` (3.4 o posterior) lo pone el proyecto. El paquete es solo ESM y no usa sintaxis propia de ningún bundler, así que no hace falta configurar Vite ni otro. De los motores de mapas y gráficas, instala solo los que uses; el CSS del motor de mapas lo importa la app (ver [Primeros pasos](#primeros-pasos)).

### Motores opcionales

Los motores de mapas y gráficas **no se instalan solos**: añade solo los que uses, en estas versiones.

| Para usar                                                       | Instala                                                                                          |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `GBMap` con Leaflet                                             | `leaflet@^1.9`                                                                                   |
| `GBMap` con MapLibre                                            | `maplibre-gl@^6`                                                                                 |
| Capas MVT en Leaflet                                            | `leaflet.vectorgrid@^1.3`                                                                        |
| Grupos de puntos (`style.cluster`) en Leaflet                   | `supercluster@^9.1`                                                                              |
| Capas COG                                                       | Leaflet: `georaster@^1.6 georaster-layer-for-leaflet@^4.1` · MapLibre: `@geomatico/maplibre-cog-protocol@^0.9` |
| Capas TopoJSON / KML / KMZ                                      | `topojson-client@^3.1` / `@tmcw/togeojson@^7.1` / además `fflate@^0.8`                           |
| Gráficas con ECharts (por defecto)                              | `echarts@^6`                                                                                     |
| Gráficas con Chart.js                                           | `chart.js@^4.4 chartjs-plugin-annotation@^3 chartjs-plugin-zoom@^2 chartjs-adapter-date-fns@^3`  |

Son `peerDependencies` opcionales (`peerDependenciesMeta`): npm no las instala, pero avisa si instalas una versión incompatible. Se cargan con `import()` dinámico solo cuando se usan, y si falta alguna, el componente que la necesita muestra un error legible en su lugar.

**TypeScript**: el evento `map-ready` y `mapInstanceRef` de `GBMap` dan el mapa nativo, tipado como `L.Map | MapLibreMap`. Si compilas sin `skipLibCheck` (la plantilla de `create-vue` lo activa), instala los tipos de los dos motores aunque solo uses uno: `@types/leaflet` y `maplibre-gl`, que trae los suyos.

### Primeros pasos

```ts
// main.ts
import '@pedrocalasblasco/geoblocks/style.css' // tokens de tema y estilos de los componentes
import 'leaflet/dist/leaflet.css' // si usas map-library="leaflet"
import 'maplibre-gl/dist/maplibre-gl.css' // si usas map-library="maplibre"
```

```vue
<script setup lang="ts">
import { provideTheme } from '@pedrocalasblasco/geoblocks'
import { GBMap, GBMapTimeControls } from '@pedrocalasblasco/geoblocks/map'
import { ref } from 'vue'

provideTheme('auto')

const timeline = [/* ... Date[] ... */]
const index = ref(0)
const playing = ref(false)
</script>

<template>
  <GBMap map-library="leaflet" :center="[40.4168, -3.7038]" :zoom="6">
    <GBMapTimeControls
      :timeline="timeline"
      v-model:current-time-index="index"
      v-model:is-playing="playing"
    />
  </GBMap>
</template>
```

`GBMap` no importa el CSS de su motor: lo importa la app, solo el del motor que use. Si falta, el mapa se pinta descolocado, y `GBMap` avisa una vez en consola con la línea que hay que añadir. Con MapLibre, además, la app le da la URL de su worker (ver [El worker de MapLibre](#el-worker-de-maplibre)).

## Dominios y entry points

Cada dominio se importa desde su propio subpath, así que un proyecto solo carga lo que usa:

| Import                         | Contenido                                                                                       |
| ------------------------------ | ----------------------------------------------------------------------------------------------- |
| `@pedrocalasblasco/geoblocks`           | `core`: tema y tokens (`provideTheme`, `readTokens`...), idioma (`provideLocale`, `useLocale`, `createTranslator`), formateadores (`formatNumber`, `formatDate`, `formatDuration`, `formatUnit`), CSV (`downloadCsv`...) y `GBIcon` |
| `@pedrocalasblasco/geoblocks/map`       | `GBMap`, widgets `GBMap*`, capas (`useLayerManager`, `geoServerLayer`...), leyendas y sus tipos |
| `@pedrocalasblasco/geoblocks/charts`    | `GBChart`, `GBHydrographChart`, `GBPrecipitationChart`, `GBReservoirChart`, `GBSeasonalChart`, `GBClimogramChart`, `GBAnomalyChart`, `GBFlowDurationChart`, `GBRatingCurveChart`, `GBWindRoseChart` y `GBCalendarChart`, con ECharts o Chart.js (a elegir) |
| `@pedrocalasblasco/geoblocks/layout`    | `GBAppShell` y sus piezas `GBApp*` (barra, marca, buscador, menú de usuario, barra de iconos, paneles): la estructura de las aplicaciones de mapa |
| `@pedrocalasblasco/geoblocks/forms`     | Primitivas de formulario: `GBButton`, `GBIconButton`, `GBInput`, `GBSelect`, `GBCheckbox`, `GBSwitch`, `GBRadioGroup`, `GBDatePicker`, `GBDateRangePicker`, `GBSearchInput`, `GBSlider`, `GBFormField`, y para paneles `GBCollapsible` y `GBTreeList` |
| `@pedrocalasblasco/geoblocks/detail`    | Ficha de una estación: `GBDetailHeader`, `GBCard`, `GBStatusBadge` y tarjetas hidrológicas (`GBAlertStatus`, `GBObservedSummary`, `GBThresholdSummary`, `GBValueMatrix`, `GBThresholdLegend`) |
| `@pedrocalasblasco/geoblocks/table`     | Tablas de datos: `GBTable`, `GBTableToolbar` y `GBTablePagination` (controladas, sin dependencias), `useTableState` para buscar, filtrar, ordenar y paginar en el cliente, y funciones puras (`sortRows`, `filterRows`, `paginate`, `tableToCsv`...) |
| `@pedrocalasblasco/geoblocks/style.css` | Tokens de tema y estilos de todos los componentes                                               |

Importar solo la raíz no carga nada de mapas: ni código ni tipos de Leaflet o MapLibre. Medido en un proyecto de prueba, añade ~1 kB al bundle frente a una app que solo usa Vue.

## Componentes

| Componente                                                              | Import    | Qué es                                                                       | Depende de                          |
| ----------------------------------------------------------------------- | --------- | ---------------------------------------------------------------------------- | ----------------------------------- |
| [`GBMap`](src/map/components/GBMap.vue)                                 | `/map`    | Contenedor de mapa con capas y mapas base                                    | `leaflet` o `maplibre-gl` (a elegir) |
| [`GBMapTimeControls`](src/map/components/GBMapTimeControls.vue)         | `/map`    | Reproducción de una línea de tiempo (play/pause, paso a paso, slider)        | —                                   |
| [`GBMapTimeRangeControls`](src/map/components/GBMapTimeRangeControls.vue) | `/map`  | Selección de un rango de tiempo con dos manejadores                          | —                                   |
| [`GBMapDayIntervalControls`](src/map/components/GBMapDayIntervalControls.vue) | `/map` | Intervalos horarios por día, coloreados por aviso                         | —                                   |
| [`GBMapBasemapsSelector`](src/map/components/GBMapBasemapsSelector.vue) | `/map`    | Selector de mapa base con miniaturas                                         | —                                   |
| [`GBMapScale`](src/map/components/GBMapScale.vue)                       | `/map`    | Escala del mapa (regla graduada o razón numérica)                            | —                                   |
| [`GBMapLegend`](src/map/components/GBMapLegend.vue)                     | `/map`    | Leyenda de las capas dinámicas                                               | —                                   |
| [`GBMapButtonToggle`](src/map/components/GBMapButtonToggle.vue)         | `/map`    | Grupo de botones de selección única                                          | —                                   |
| [`GBMapLocateButton`](src/map/components/GBMapLocateButton.vue)         | `/map`    | Ir a mi ubicación (con círculo de precisión) y seguirla                      | —                                   |
| [`GBMapGoToCoordinates`](src/map/components/GBMapGoToCoordinates.vue)   | `/map`    | Ir a una latitud y una longitud escritas (decimal o grados) y dejar un marcador | —                                   |
| [`GBMapReverseGeocode`](src/map/components/GBMapReverseGeocode.vue)     | `/map`    | ¿Qué hay aquí? Clic en el mapa y dirección, con copiar e ir al punto         | —                                   |
| [`GBMapAddressSearch`](src/map/components/GBMapAddressSearch.vue)       | `/map`    | Buscar una dirección: resultados con nombre y tipo, vuelo y marcador         | —                                   |
| [`GBMapMeasure`](src/map/components/GBMapMeasure.vue)                   | `/map`    | Medir: línea, polígono, rectángulo y círculo, con la medida en vivo          | —                                   |
| [`GBMapZoomControls`](src/map/components/GBMapZoomControls.vue)         | `/map`    | Acercar, alejar, vista inicial y brújula con el estilo de la librería        | —                                   |
| [`GBMapCoordinates`](src/map/components/GBMapCoordinates.vue)           | `/map`    | Coordenadas del cursor y zoom en vivo; clic para fijarlas y copiarlas        | —                                   |
| [`GBMapFullscreenButton`](src/map/components/GBMapFullscreenButton.vue) | `/map`    | Pone el mapa, con sus widgets, a pantalla completa                           | —                                   |
| [`GBMapFeatureInfo`](src/map/components/GBMapFeatureInfo.vue) | `/map`    | Tarjeta con los atributos del elemento clicado, con plantilla por slot       | —                                   |
| [`GBMapSwipe`](src/map/components/GBMapSwipe.vue)                       | `/map`    | Cortinilla para comparar capas (antes y después de una crecida)              | —                                   |
| [`GBMapElevationProfile`](src/map/components/GBMapElevationProfile.vue) | `/map`    | Perfil de elevación de una línea dibujada, con alturas que aporta el proyecto | —                                   |
| [`GBMapExport`](src/map/components/GBMapExport.vue)                     | `/map`    | Descarga la vista del mapa como PNG, con leyenda, escala y atribución        | —                                   |
| [`GBMapMinimap`](src/map/components/GBMapMinimap.vue)                   | `/map`    | Mapa de situación con el recuadro de la vista; clic y arrastre para moverla  | —                                   |
| [`GBChart`](src/charts/components/GBChart.vue)                          | `/charts` | Gráfica cartesiana: líneas, barras, áreas, bandas y dispersión; 1–4 ejes Y, paneles | `echarts` o `chart.js` (a elegir) |
| [`GBHydrographChart`](src/charts/components/GBHydrographChart.vue)      | `/charts` | Hidrograma: precipitación, caudal (y entrada/salida), volumen y nivel, observado y previsto, umbrales | el motor de `GBChart`               |
| [`GBPrecipitationChart`](src/charts/components/GBPrecipitationChart.vue) | `/charts` | Precipitación observada y prevista en mm/h o mm, con el acumulado de cada serie | el motor de `GBChart`               |
| [`GBReservoirChart`](src/charts/components/GBReservoirChart.vue)        | `/charts` | Embalse: el año hidrológico en curso frente a la banda mín–máx y la media históricas, con la capacidad | el motor de `GBChart` |
| [`GBSeasonalChart`](src/charts/components/GBSeasonalChart.vue)          | `/charts` | Estacional: el año hidrológico en curso frente a bandas de percentiles y la mediana históricas, de cualquier variable | el motor de `GBChart` |
| [`GBClimogramChart`](src/charts/components/GBClimogramChart.vue)        | `/charts` | Climograma: precipitación mensual en barras y temperatura en línea, con la escala de Gaussen y el periodo seco opcionales | el motor de `GBChart` |
| [`GBAnomalyChart`](src/charts/components/GBAnomalyChart.vue)            | `/charts` | Anomalía: barras divergentes frente a la normal (diferencia o %), con media móvil opcional | el motor de `GBChart` |
| [`GBFlowDurationChart`](src/charts/components/GBFlowDurationChart.vue) | `/charts` | Caudales clasificados: el caudal que se supera cada % del tiempo, en eje logarítmico, con Q10/Q50/Q90 y curvas para comparar | el motor de `GBChart` |
| [`GBRatingCurveChart`](src/charts/components/GBRatingCurveChart.vue) | `/charts` | Curva de gasto: curvas nivel–caudal con su vigencia, aforos con su desvío, banda de tolerancia y nivel actual | el motor de `GBChart` |
| [`GBWindRoseChart`](src/charts/components/GBWindRoseChart.vue) | `/charts` | Rosa de vientos: frecuencia por rumbo y clase de velocidad, con las calmas en el centro | el motor de `GBChart` |
| [`GBCalendarChart`](src/charts/components/GBCalendarChart.vue) | `/charts` | Calendario de calor: una casilla por día del color de su clase (umbrales redondos, fijos o niveles de aviso) | el motor de `GBChart` |
| [`GBSparkline`](src/charts/components/GBSparkline.vue)                  | `/charts` | Serie pequeña sin ejes para tablas y tarjetas (SVG puro, sin motor)          | —                                   |
| [`GBAppShell`](src/layout/components/GBAppShell.vue)                    | `/layout` | Layout de aplicación de mapa: barra, iconos, panel de sección y de detalle; escritorio y móvil | —                  |
| [`GBAppTopBar`](src/layout/components/GBAppTopBar.vue)                  | `/layout` | Barra superior corporativa (marca, buscador, acciones)                       | —                                   |
| [`GBAppRail`](src/layout/components/GBAppRail.vue)                      | `/layout` | Barra vertical de iconos de sección                                          | —                                   |
| [`GBAppPanelHeader`](src/layout/components/GBAppPanelHeader.vue)        | `/layout` | Cabecera de panel: título y botón de cerrar con flecha                       | —                                   |
| [`GBAppBrand`](src/layout/components/GBAppBrand.vue)                    | `/layout` | Logos, nombre y subtítulo de la aplicación en la barra                       | —                                   |
| [`GBAppSearch`](src/layout/components/GBAppSearch.vue)                  | `/layout` | Buscador de la barra (sobre `GBSearchInput`)                                 | —                                   |
| [`GBAppUserMenu`](src/layout/components/GBAppUserMenu.vue)              | `/layout` | Avatar con el menú del usuario: tema, idioma y cerrar sesión                 | —                                   |
| [`GBAppDrawer`](src/layout/components/GBAppDrawer.vue)                  | `/layout` | Panel de sección de escritorio que empuja el contenido o lo tapa             | —                                   |
| [`GBAppDetailPanel`](src/layout/components/GBAppDetailPanel.vue)        | `/layout` | Panel de detalle que entra por la derecha                                    | —                                   |
| [`GBAppBottomPanel`](src/layout/components/GBAppBottomPanel.vue)        | `/layout` | Panel inferior para una tabla o una serie larga: abierto, plegado o cerrado  | —                                   |
| [`GBAppBottomSheet`](src/layout/components/GBAppBottomSheet.vue)        | `/layout` | Panel móvil que sube desde abajo, con asa para ampliarlo                     | —                                   |
| [`GBAppMobileMenu`](src/layout/components/GBAppMobileMenu.vue)          | `/layout` | Menú de secciones del móvil, encima de la barra                              | —                                   |
| [`GBMenu`](src/forms/components/GBMenu.vue)                             | `/forms`  | Botón que despliega un menú de acciones, casillas y radios                   | —                                   |
| [`GBButton`](src/forms/components/GBButton.vue)                         | `/forms`  | Botón primary / secondary / ghost / danger, con icono y estado de carga      | —                                   |
| [`GBIconButton`](src/forms/components/GBIconButton.vue)                 | `/forms`  | Botón cuadrado solo con icono; opcionalmente interruptor (`v-model:pressed`) | —                                   |
| [`GBInput`](src/forms/components/GBInput.vue)                           | `/forms`  | Campo de texto o número: iconos, unidad, borrar, coma decimal                | —                                   |
| [`GBSelect`](src/forms/components/GBSelect.vue)                         | `/forms`  | Desplegable con búsqueda, selección múltiple con chips y grupos              | —                                   |
| [`GBCheckbox`](src/forms/components/GBCheckbox.vue)                     | `/forms`  | Casilla booleana o de grupo, con estado indeterminado                        | —                                   |
| [`GBSwitch`](src/forms/components/GBSwitch.vue)                         | `/forms`  | Interruptor de encendido y apagado                                           | —                                   |
| [`GBRadioGroup`](src/forms/components/GBRadioGroup.vue)                 | `/forms`  | Opciones de selección única                                                  | —                                   |
| [`GBDatePicker`](src/forms/components/GBDatePicker.vue)                 | `/forms`  | Fecha (y hora opcional): se escribe o se elige en un calendario              | —                                   |
| [`GBDateRangePicker`](src/forms/components/GBDateRangePicker.vue)       | `/forms`  | Periodo con atajos (últimas 24 h, año hidrológico...) y calendario           | —                                   |
| [`GBSearchInput`](src/forms/components/GBSearchInput.vue)               | `/forms`  | Buscador con sugerencias asíncronas (`fetchSuggestions`)                     | —                                   |
| [`GBSlider`](src/forms/components/GBSlider.vue)                         | `/forms`  | Slider (range nativo) con el valor formateado (`format`)                     | —                                   |
| [`GBCollapsible`](src/forms/components/GBCollapsible.vue)               | `/forms`  | Sección plegable con título, contador y acciones (`v-model:open`)            | —                                   |
| [`GBTreeList`](src/forms/components/GBTreeList.vue)                     | `/forms`  | Árbol con selección (capas, estaciones, escenarios), opacidad y acciones     | —                                   |
| [`GBFormField`](src/forms/components/GBFormField.vue)                   | `/forms`  | Etiqueta, ayuda y error enlazados a cualquier control                        | —                                   |
| [`GBDetailHeader`](src/detail/components/GBDetailHeader.vue)            | `/detail` | Cabecera de una ficha: título, etiquetas y cerrar, fija arriba               | —                                   |
| [`GBCard`](src/detail/components/GBCard.vue)                            | `/detail` | Tarjeta con título, acciones, esqueleto de carga y texto sin datos           | —                                   |
| [`GBStatusBadge`](src/core/components/GBStatusBadge.vue)              | `/detail` | Píldora de un nivel de aviso (normal, amarillo, naranja, rojo)               | —                                   |
| [`GBAlertStatus`](src/detail/components/GBAlertStatus.vue)              | `/detail` | Nivel de aviso actual (observado) o previsto (máximo de las previsiones)     | —                                   |
| [`GBObservedSummary`](src/detail/components/GBObservedSummary.vue)      | `/detail` | Último valor y máximo observados, con su fecha y su nivel                    | —                                   |
| [`GBThresholdSummary`](src/detail/components/GBThresholdSummary.vue)    | `/detail` | Superaciones de umbral por serie y nivel                                     | —                                   |
| [`GBValueMatrix`](src/detail/components/GBValueMatrix.vue)              | `/detail` | Tabla de valores por intervalo (mín./media/máx.) teñida por nivel            | —                                   |
| [`GBThresholdLegend`](src/detail/components/GBThresholdLegend.vue)      | `/detail` | Umbrales con su valor; resalta uno (p. ej. en el hidrograma)                 | —                                   |
| [`GBTable`](src/table/components/GBTable.vue)                          | `/table`  | Tabla de datos: orden, selección, teclado, columnas fijas y redimensionables, tarjetas | —                                   |
| [`GBTableToolbar`](src/table/components/GBTableToolbar.vue)            | `/table`  | Barra de una tabla: búsqueda, filtros, recuento, columnas visibles y exportar | —                                   |
| [`GBTablePagination`](src/table/components/GBTablePagination.vue)      | `/table`  | Paginación de una tabla: rango de filas, botones de página y filas por página | —                                   |
| [`GBIcon`](src/core/components/GBIcon.vue)                              | raíz      | Icono de cualquier librería: trazado (`@mdi/js`), componente o nombre (`provideIcons`) | —                                   |

Los widgets de control `GBMap*` no dependen de ninguna librería de mapas; las dependencias de la última columna son motores opcionales que el proyecto instala solo si los usa (ver [Motores opcionales](#motores-opcionales)).

## Componentes del dominio `map`

- **[`GBMap`](src/map/components/GBMap.vue)**: contenedor de mapa. Instancia Leaflet o MapLibre GL JS (a elección) y muestra un mapa base de OpenStreetMap por defecto. Su slot por defecto aloja los widgets posicionados sobre el mapa, y su slot `#popup`, el popup de las capas con el contenido que quieras. Ver [Popup de las capas](#popup-de-las-capas).
- **[`GBMapTimeControls`](src/map/components/GBMapTimeControls.vue)**: reproducción de una línea de tiempo (play/pause, paso a paso y slider). Se personalizan el color del manejador (`accent-color`), el de la barra (`track-color`) y los formatos de la fecha, la hora y los límites (`date-format`, `time-format`, `limits-format`): un preset (`'date'`), opciones de `Intl` o un patrón (`{ pattern: 'EEE d MMM' }`); `:time-format="false"` oculta la hora.
- **[`GBMapTimeRangeControls`](src/map/components/GBMapTimeRangeControls.vue)**: selección de un **rango** de tiempo con dos manejadores sobre un slider doble. Los colores y los formatos se personalizan con las mismas props que `GBMapTimeControls`.
- **[`GBMapDayIntervalControls`](src/map/components/GBMapDayIntervalControls.vue)**: selector de intervalos horarios agrupados por día (p. ej. bloques de 6h × 3 días), coloreados según avisos/severidad.
- **[`GBMapBasemapsSelector`](src/map/components/GBMapBasemapsSelector.vue)**: selector de mapa base con miniaturas.
- **[`GBMapScale`](src/map/components/GBMapScale.vue)**: escala del mapa (regla graduada o razón numérica).
- **[`GBMapLegend`](src/map/components/GBMapLegend.vue)**: leyenda de las capas dinámicas, generada por tipo de capa. La de las capas vectoriales sale de su `LayerConfig.style` (ver [Leyenda y mapas temáticos](#leyenda-y-mapas-temáticos)).
- **[`GBMapButtonToggle`](src/map/components/GBMapButtonToggle.vue)**: grupo de botones de selección única.
- **[`GBMapLocateButton`](src/map/components/GBMapLocateButton.vue)**: botón «mi ubicación», de encendido y apagado. Lleva el mapa a la posición del usuario (volando o saltando) y la pinta con su círculo de precisión; con `follow`, la sigue mientras está activo. Otro clic lo apaga. Ver [Mi ubicación](#mi-ubicación) y [Popup del punto](#popup-del-punto).
- **[`GBMapGoToCoordinates`](src/map/components/GBMapGoToCoordinates.vue)**: botón que abre un panel con un campo para la latitud y otro para la longitud. Los valida al vuelo, lleva el mapa hasta ellas (volando o saltando) y deja un marcador. Ver [Ir a unas coordenadas](#ir-a-unas-coordenadas) y [Popup del punto](#popup-del-punto).
- **[`GBMapReverseGeocode`](src/map/components/GBMapReverseGeocode.vue)**: «¿qué hay aquí?». Activa un modo en el que un clic en el mapa enseña la dirección del punto y sus coordenadas, con botones para copiarlas e ir al punto. Ver [¿Qué hay aquí?](#qué-hay-aquí).
- **[`GBMapAddressSearch`](src/map/components/GBMapAddressSearch.vue)**: buscador de direcciones flotante. Lista los resultados (nombre y tipo) y, al elegir uno, vuela a su extensión o a su punto, deja un marcador y enseña sus coordenadas con botones para copiarlas y volver. Ver [Buscar una dirección](#buscar-una-dirección).
- **[`GBMapMeasure`](src/map/components/GBMapMeasure.vue)**: barra de medida con línea, polígono, rectángulo y círculo. Enseña en vivo la longitud, el perímetro, la superficie y el radio, medidos sobre la esfera, en unidades métricas o imperiales. Ver [Medir](#medir).
- **[`GBMapZoomControls`](src/map/components/GBMapZoomControls.vue)**: acercar, alejar y vista inicial con el estilo de la librería, para sustituir a los botones nativos del motor. En MapLibre añade una brújula que lo devuelve al norte. Ver [Zoom y vista](#zoom-y-vista).
- **[`GBMapCoordinates`](src/map/components/GBMapCoordinates.vue)**: coordenadas del cursor en vivo (grados o decimales) y el zoom. Un clic las fija con un marcador y deja copiarlas. Ver [Coordenadas del cursor](#coordenadas-del-cursor).
- **[`GBMapFullscreenButton`](src/map/components/GBMapFullscreenButton.vue)**: pone el mapa, con sus widgets, a pantalla completa. Ver [Pantalla completa](#pantalla-completa).
- **[`GBMapFeatureInfo`](src/map/components/GBMapFeatureInfo.vue)**: tarjeta con los atributos del elemento clicado en las capas que elijas, cada una con su título y sus atributos, escritos según su tipo y con el elemento marcado como seleccionado en su capa. La plantilla se cambia por slots. Ver [Información del elemento](#información-del-elemento).
- **[`GBMapSwipe`](src/map/components/GBMapSwipe.vue)**: cortinilla para comparar capas, p. ej. antes y después de una crecida. Una barra que se arrastra deja ver unas capas a un lado y otras al otro. Ver [Cortinilla](#cortinilla).
- **[`GBMapElevationProfile`](src/map/components/GBMapElevationProfile.vue)**: perfil de elevación a lo largo de una línea que se dibuja en el mapa (o que da el proyecto), con las alturas de una función del proyecto. Ver [Perfil de elevación](#perfil-de-elevación).
- **[`GBMapExport`](src/map/components/GBMapExport.vue)**: botón que descarga la vista del mapa como PNG, con la leyenda, una escala gráfica, la atribución de las capas y un título opcional. Ver [Exportar el mapa](#exportar-el-mapa).
- **[`GBMapMinimap`](src/map/components/GBMapMinimap.vue)**: mapa de situación pequeño, con menos zoom, que enseña la vista como un recuadro. Un clic centra ahí el mapa y arrastrar el recuadro lo mueve. Ver [Mapa de situación](#mapa-de-situación).

### Tamaño de los botones

Los widgets que son botones (`GBMapZoomControls`, `GBMapMeasure`, `GBMapLocateButton`, `GBMapGoToCoordinates`, `GBMapReverseGeocode`, `GBMapAddressSearch`, `GBMapElevationProfile`, `GBMapFullscreenButton`, `GBMapExport`, `GBMapMinimap` y `GBMapButtonToggle`) tienen tres tamaños con la prop `size`: `'sm'` (32 px), `'md'` (40 px, por defecto) y `'lg'` (48 px). El icono va en proporción; en `GBMapButtonToggle` cambian el texto y su margen, y en `GBMapMinimap`, el botón de plegar.

```vue
<GBMap :zoom-control="false">
  <GBMapZoomControls size="lg" />
  <GBMapFullscreenButton size="lg" />
</GBMap>
```

### Por qué es agnóstica del mapa

Ningún widget de control importa una librería de mapas: solo `GBMap`, el sistema de capas y los adaptadores de motor (`src/map/adapters/`) lo hacen, y de forma opcional (ver más abajo). El resto son componentes **controlados**: reciben sus datos (línea de tiempo, rango, avisos...) como props ya resueltas y emiten eventos (`update:*`, `*-changed`). El proyecto consumidor decide qué hacer con ellos (p. ej. actualizar los parámetros de una capa temporal en su propio store). Ninguno depende de Pinia, Vuex ni ningún store.

### Adaptador del mapa

`GBMap` provee a los widgets de su slot un `MapAdapter` con el que, sin saber qué motor hay debajo, mueven la vista, pintan sus gráficos y piden un modo de interacción. Funciona igual con Leaflet y con MapLibre, y sobrevive a recrear el mapa (cambiar de motor o de basemap). Para un widget fuera del mapa, `GBMap` lo expone como `adapter` (pásalo con la prop `map-adapter`):

```ts
const adapter = useMapAdapter() // dentro de un widget en el slot de GBMap

// Volar a un punto o encuadrar una extensión (sin animación si el sistema pide reducir movimiento).
adapter.flyTo?.({ center: { lat: 40.4168, lng: -3.7038 }, zoom: 15 })
adapter.flyTo?.({ bounds: { north: 40.6, south: 40.3, east: -3.5, west: -3.9 }, padding: 24 })

// Gráficos propios (GeoJSON, [lng, lat]), por encima de las capas. Cada widget usa su id.
adapter.setGraphics?.('mi-widget', [
  { id: 'punto', geometry: { type: 'Point', coordinates: [-3.7038, 40.4168] } },
])

// Modo de interacción: cursor, doble clic y clics solo para el widget (GBMap deja de emitir map-click).
adapter.setInteraction?.('mi-widget', { cursor: 'crosshair', doubleClickZoom: false, captureClicks: true })
const stop = adapter.onPointer?.('click', ({ latlng }) => console.log(latlng))

// Píxeles de una coordenada dentro del mapa (null sin mapa), p. ej. para colocar un popup encima.
adapter.project?.({ lat: 40.4168, lng: -3.7038 }) // { x: 512, y: 300 }

// El elemento bajo el puntero (solo cuando cambia; null al salir), y señalarlo desde fuera,
// p. ej. al pasar por su fila en una tabla. Lo mismo que el evento feature-hovered de GBMap.
const stopHover = adapter.onFeatureHovered?.((event) => console.log(event?.properties))
adapter.setHoveredFeature?.({ layerId: 'estaciones', feature, properties: {}, coordinates: [0, 0] })

// Recortar una capa a un rectángulo de la pantalla (lo que hace GBMapSwipe); null lo quita.
adapter.setLayerClip?.('orto-crecida', { x: 0, y: 0, width: 300, height: 400 })

// La vista como imagen, con capas y gráficos pero sin widgets (lo que usa GBMapExport).
const image = await adapter.captureImage?.() // { canvas, width, height, pixelRatio, attribution }

// Un minimapa del mismo motor en un elemento (lo que usa GBMapMinimap); se recrea con el mapa.
const minimap = adapter.createMinimap?.(element, { zoomOffset: 5, minZoom: 0, maxZoom: 18 })
minimap?.destroy()
```

`onPointer` admite `click`, `dblclick`, `pointermove`, `pointerleave` (el cursor sale del mapa) y `contextmenu`.

El mismo vuelo está en el ref de `GBMap`: `mapRef.value.flyTo(target)`.

### Estilo de las capas

Las capas vectoriales (`geojson`, `topojson`, `kml`, `wfs` y `mvt`) se pintan con `LayerConfig.style`, un `LayerStyle`. Es un objeto JSON, sin funciones, que se aplica igual en Leaflet y en MapLibre, así que se puede guardar o mandar desde un backend. Sin `style`, la capa usa el color primario del tema.

```ts
import type { LayerConfig } from '@pedrocalasblasco/geoblocks/map'

const estaciones: LayerConfig = {
  id: 'estaciones',
  name: 'Estaciones',
  type: 'geojson',
  visible: true,
  options: { data: '/datos/estaciones.geojson' },
  style: {
    color: 'var(--gb-data-cat-1)',
    point: {
      radius: { property: 'caudal', interpolate: [[0, 4], [500, 14]] },
      stroke: { color: '#ffffff', width: 2 },
    },
    line: { width: { zoom: [[6, 1], [14, 4]] }, dash: [2, 1] },
    polygon: { fillOpacity: 0.3 },
    rules: [
      { label: 'En aviso', filter: ['in', 'nivel', ['naranja', 'rojo']], style: { color: 'var(--gb-alert-rojo)' } },
    ],
  },
}
```

- **Por geometría**:
  - `point`: un círculo, con `radius`, `color`, `opacity` y `stroke`; o un marcador o un icono (ver abajo).
  - `line`: `color`, `width`, `opacity`, `dash`, `cap` y `join`.
  - `polygon`: `fill`, `fillOpacity` y `stroke` (con `dash`).
  - `label`: etiqueta de texto (ver abajo).
  - `color` es el común: lo usa todo lo que no tenga uno propio.
- **Valores calculados**: cualquier propiedad visual puede ser un valor fijo o depender de los datos o del zoom.
  - Por categoría: `{ property, match: { valor: resultado }, default }`.
  - Por clases: `{ property, steps: [[umbral, resultado]], default }`.
  - Una rampa: `{ property, interpolate: [[valor, resultado]] }`. Los colores se interpolan en RGB.
  - Por zoom: `{ zoom: [[zoom, resultado]] }`.
- **Reglas** (`rules`): cada elemento usa la primera cuyo `filter` cumple. Su `style` se mezcla sobre el de la capa, y los que no cumplen ninguna usan el estilo de la capa.
  - Filtros: `['==', prop, valor]`, `!=`, `>`, `>=`, `<`, `<=`, `in`, `!in`, `has`, `!has`, y para combinarlos `all`, `any` y `!`.
  - Las comparaciones de orden solo se cumplen con números.
- **Tema**:
  - Los colores admiten tokens (`var(--gb-data-cat-3)`, `var(--gb-alert-rojo)`), que `GBMap` resuelve con el tema del mapa.
  - Al cambiar de tema, repinta las capas sin volver a pedir sus datos.
- **Estados** y **tooltip**: ver abajo.

**Marcadores e iconos**: con `point.type: 'marker'`, cada punto es una forma (`shape`: `pin`, `circle`, `square` o `diamond`) con un icono dentro; con `'icon'`, solo el icono, recoloreable y con `stroke` como contorno.

```ts
import { mdiGauge, mdiWaves } from '@mdi/js'

style: {
  point: {
    type: 'marker',
    shape: 'pin',
    size: 30,
    color: { property: 'nivel', match: { rojo: 'var(--gb-alert-rojo)' }, default: 'var(--gb-alert-normal)' },
    icon: { property: 'tipo', match: { aforo: mdiGauge, embalse: mdiWaves }, default: mdiGauge },
    rotation: { property: 'viento', interpolate: [[0, 0], [360, 360]] },
  },
}
```

- `icon`: un trazado SVG de 24 × 24 (el formato de `@mdi/js`) o un nombre (`'mdi:waves'`) que traduce el resolvedor de `provideIcons` a `{ path }`. Fijo o por categorías o clases. Un nombre que no dé un trazado se queda sin icono y avisa una vez en consola.
- `size` (ancho en píxeles; 28 en los marcadores y 24 en los iconos), `iconColor` (blanco por defecto), `rotation` (grados, en el sentido de las agujas del reloj) y `anchor` (`'bottom'` en el pin, `'center'` en el resto).
- Los colores y el borde de un marcador no pueden depender del zoom: solo el tamaño, el giro y la opacidad.
- Leaflet los pinta como SVG en un `L.divIcon` (cada marcador es un elemento HTML, así que con miles conviene usar círculos), y MapLibre como imágenes que dibuja la primera vez que las necesita. El seleccionado crece, gana un borde blanco y brilla.

**Etiquetas**: `label` pone un texto en cada elemento: junto al punto, en el centro de cada línea (girado con ella y nunca boca abajo) o en el polo de inaccesibilidad de cada polígono (el punto interior más alejado del borde).

```ts
style: {
  label: { text: '{nombre} ({caudal} m³/s)', decimals: 1, minZoom: 8 },
  rules: [
    { label: 'Aviso rojo', filter: ['==', 'nivel', 'rojo'], style: { label: { bold: true } } },
  ],
}
```

- `text`: las propiedades van entre llaves. Los números salen en el formato del idioma de `provideLocale` (`decimals`, 2 por defecto), y `GBMap` repinta las etiquetas al cambiar de idioma. Si una propiedad falta, queda vacía; si el texto entero queda vacío, el elemento no lleva etiqueta.
- `size` (12), `color` (texto del tema), `halo` (`{ color, width }`, del color de superficie y 1,5 px; `false` para quitarlo) y `bold`. Los tres primeros admiten valores calculados.
- En los puntos, `position` (`'bottom'` por defecto, también `top`, `left`, `right` y `center`) y `offset`. Por defecto, `offset` deja libre el círculo o el marcador más 3 px.
- `minZoom` y `allowOverlap`: por defecto, las etiquetas que chocan con otra ya colocada se ocultan.
- En una regla, `label` cambia solo lo que indica, y `label: false` quita la etiqueta. Una regla que solo cambia la etiqueta no sale en la leyenda.
- MapLibre dibuja el texto con las fuentes del sistema: el estilo del mapa no necesita `glyphs`. Leaflet pinta las etiquetas en HTML, en un pane propio, y vuelve a decidir cuáles caben al terminar cada movimiento. Las capas MVT en Leaflet no tienen etiquetas.

**Estados**: el elemento bajo el puntero (`hover`) y el seleccionado (`selected`) se resaltan a partir de su propio estilo, y con `dimmed` el resto se atenúa mientras hay selección. En los dos motores se ve igual.

```ts
style: {
  states: {
    hover: { color: 'var(--gb-color-primary)', glow: true },
    selected: { strokeWidth: 3 },
    dimmed: true,
  },
  tooltip: '{nombre} · {caudal} m³/s',
}
```

- Por defecto, el señalado crece 1 px y se perfila en blanco, y el seleccionado crece 2 px, se perfila en blanco y brilla con su color. No se atenúa nada.
- Cada estado admite `grow` (px que crece; el doble en los marcadores), `color`, `opacity`, `fillOpacity` (lo que se suma al relleno de los polígonos), `strokeColor`, `strokeWidth` y `glow` (`true` con el color del elemento, o un color). Sus campos se mezclan sobre los valores por defecto, y `false` quita el estado. `dimmed: true` atenúa al 35 %.
- Prioridad: seleccionado, señalado y atenuado. El seleccionado nunca se atenúa, y el señalado tampoco, salvo con `hover: false`.
- Las etiquetas solo siguen al atenuado.
- `GBMap` emite `feature-hovered` (el elemento, o `null` al salir de todos) solo cuando cambia, y su adaptador lo da a los widgets (`onFeatureHovered`). `setHoveredFeature` señala un elemento desde fuera. Solo hay uno señalado y uno seleccionado en todo el mapa.
- `tooltip`: un texto junto al puntero, con las propiedades entre llaves como en `label` y los números en el idioma activo. Se aparta de los bordes y no sale mientras un widget se queda los clics (p. ej. midiendo).
- Las capas WFS sin `editable` no reaccionan al puntero. Las capas MVT en Leaflet avisan del puntero y del clic, pero no pintan estados.

**Grupos de puntos**: con `cluster`, los puntos cercanos se juntan en un círculo con su número. Para capas con cientos o miles de puntos.

```ts
style: {
  point: { color: 'var(--gb-data-cat-1)' },
  cluster: {
    radius: 60,
    aggregate: { peorNivel: ['max', 'nivelNum'] },
    color: {
      property: 'peorNivel',
      steps: [[1, 'var(--gb-alert-amarillo-strong)'], [3, 'var(--gb-alert-rojo-strong)']],
      default: 'var(--gb-alert-normal-strong)',
    },
    donut: { property: 'tipo', colors: { aforo: 'var(--gb-data-cat-1)', embalse: 'var(--gb-data-cat-5)' } },
  },
}
```

- `cluster: true` usa los valores por defecto: se agrupan los puntos a menos de 50 px (`radius`), hasta el zoom 14 (`maxZoom`) y desde 2 puntos (`minPoints`). Un clic en un grupo acerca el mapa hasta que se separa (`zoomOnClick: false` para evitarlo).
- El círculo: `size` (radio en px; por defecto crece con los puntos), `color` (el color común de la capa si es fijo), `opacity` (0,9), `stroke` (`{ color, width }`, blanco de 2 px) y `count` (`{ color, size, bold }` del número, o `false`). El número se acorta: `850`, `1,5k`, `15k`, en el idioma activo.
- `size` y `color` pueden depender de `point_count` o de un agregado, pero no del zoom. `aggregate` resume una propiedad numérica de los puntos de cada grupo (`'sum'`, `'max'` o `'min'`); los valores que no son números no cuentan.
- `donut`: un anillo con cuántos puntos hay de cada categoría de `property`, con el color de `colors` y el resto en `default` (gris).
- La capa solo pinta sus puntos: las líneas y los polígonos se quedan fuera. Los grupos no se seleccionan ni se señalan; los puntos sueltos, sí, con sus estados y etiquetas.
- En Leaflet hace falta `supercluster@^9.1` (ver [Motores opcionales](#motores-opcionales)); MapLibre agrupa por su cuenta. Las capas MVT no se agrupan.

**Mapa de calor**: con `heatmap`, los puntos se pintan como una mancha que se colorea según cuántos hay cerca (o cuánto pesan).

```ts
style: {
  point: { color: 'var(--gb-data-cat-1)' },
  heatmap: {
    weight: { property: 'lluvia', interpolate: [[0, 0], [50, 1]] },
    radius: { zoom: [[6, 10], [12, 30]] },
    maxZoom: 12,
  },
}
```

- `heatmap: true` usa los valores por defecto: `radius` 20 px, `weight` 1, `intensity` 1, `opacity` 0,8 y la rampa secuencial del tema, que empieza transparente.
- `weight` puede depender de los datos (los negativos cuentan como 0); `radius`, `intensity` y `opacity`, solo del zoom.
- `colors`: la rampa como pares `[densidad, color]`, de 0 a 1. La densidad se calcula como en MapLibre: cada punto suma una campana que se apaga en su radio, multiplicada por su peso y la intensidad.
- `maxZoom`: desde ese zoom la capa deja el mapa de calor y se pinta con el resto del estilo (y vuelve a admitir clics). Sin él, la capa es siempre mapa de calor: solo sus puntos, sin líneas, polígonos, etiquetas ni clics.
- Con muchos puntos juntos, usa pesos pequeños o un radio menor: si no, todo llega a la densidad máxima.
- No se combina con `cluster`. MapLibre usa su capa `heatmap`; Leaflet lo dibuja en un canvas, sin dependencias. Las capas MVT solo tienen mapa de calor en MapLibre.

**Líneas**: además de `color`, `width`, `opacity`, `dash`, `cap` y `join`, una línea admite borde, flechas y degradado.

```ts
style: {
  line: {
    width: 5,
    casing: { color: 'var(--gb-color-surface)', width: 1.5 },
    arrows: { color: '#ffffff', size: 10, spacing: 60 },
    gradient: [[0, 'var(--gb-data-div-cool-3)'], [1, 'var(--gb-data-div-warm-3)']],
  },
}
```

- `casing`: otra línea debajo que sobresale `width` px a cada lado (1,5 por defecto), del color `color` (el de superficie). Crece y se atenúa con la línea en cada estado, y va siempre continua. `casing: true` usa los valores por defecto.
- `arrows`: flechas en el sentido en que está dibujada la línea (del primer vértice al último), cada `spacing` px de pantalla (100). `size` (12 px) admite valores calculados; `color` (el de la línea) puede depender de los datos, pero no del zoom. `reverse: true` les da la vuelta.
- `gradient`: pares `[posición, color]` a lo largo de la línea, de 0 a 1 en orden creciente. Sustituye a `color` (también al color de los estados) y no admite `dash`. Las capas MVT no guardan la longitud de cada línea: ahí se pinta con `color`.
- MapLibre usa una capa `line` para el borde, una `symbol` para las flechas y `line-gradient`. Leaflet pinta el borde y el degradado (en trozos) como trazados debajo de la línea, y las flechas como marcadores que vuelve a colocar al terminar cada movimiento. Las capas MVT en Leaflet no tienen borde ni flechas.

**Polígonos**: además de `fill`, `fillOpacity` y `stroke`, un polígono admite una trama encima del relleno o una extrusión 3D.

```ts
style: {
  polygon: {
    fill: 'var(--gb-data-cat-1)',
    fillOpacity: 0.35,
    pattern: { kind: 'diagonal', color: 'var(--gb-color-text)' },
    // o, en vez de la trama:
    // extrusion: { height: { property: 'altura', interpolate: [[0, 0], [100, 5000]] } },
  },
}
```

- `pattern`: `kind` es una de las tramas comunes con las gráficas (`diagonal`, `diagonal-reverse`, `horizontal`, `vertical`, `grid`, `dots`) o `'none'`, y puede depender de los datos, pero no del zoom. `color` (el del relleno) es el de las rayas o los puntos, tampoco por zoom. Los estados cambian el fondo (el color y `fillOpacity` del estado), nunca la trama. Las capas MVT en Leaflet se pintan con el relleno liso.
- `extrusion`: `height` y `base` (0) en metros, con valores calculados; `color` (el del relleno, y el de los estados) y `opacity` (0,9). Solo MapLibre, y solo se ve con el mapa inclinado (`pitch`): Leaflet, que es 2D, pinta el polígono plano. No se combina con `pattern`.
- MapLibre usa una capa `fill` con `fill-pattern` encima del relleno, con la tesela dibujada la primera vez que se pide (`gb-pattern|<trama>|<color>`), y una capa `fill-extrusion` que sustituye al relleno. Leaflet rellena el trazado con un `<pattern>` SVG en el mismo SVG de la capa, así que también sale al exportar el mapa.

**Capas ráster**: en las capas WMS, de teselas, WMTS y COG, `raster` ajusta el color de la imagen. Las capas vectoriales lo ignoran.

```ts
style: { raster: { saturation: -1, contrast: 0.2, resampling: 'nearest' } }
```

- `brightness`, `contrast` y `saturation` van de -1 a 1 (0 por defecto). El brillo positivo aclara los oscuros y el negativo oscurece los claros; la saturación -1 deja la imagen en grises.
- `hueRotate`: giro del tono en grados (180 cambia cada color por su opuesto).
- `resampling`: `'nearest'` amplía los píxeles sin suavizarlos, para datos por categorías.
- MapLibre usa sus propiedades `raster-*`. Leaflet pone al pane de la capa un filtro SVG con la misma cuenta que el shader de MapLibre, así que los dos motores dan el mismo color, también al exportar el mapa.

Un COG de una banda se colorea con `options.colorScale`: una rampa continua entre `min` y `max` o, con `breaks`, clases de color fijo. `colors` es una lista de `#rrggbb` o una rampa con nombre: `'seq'`, `'div'`, `'precipitacion'`, `'temperatura'` o `'elevacion'` (`RASTER_RAMPS`). Las rampas no cambian con el tema: un dato ráster se ve igual en claro y en oscuro.

```ts
options: {
  url: 'https://example.com/precipitacion.tif',
  colorScale: { min: 0, max: 200, colors: 'precipitacion', breaks: [5, 20, 50, 100] },
}
```

Una capa WMS acepta `sldBody`: un SLD completo que se manda con cada petición (`SLD_BODY`) en vez de un estilo guardado en el servidor, y la leyenda (`GetLegendGraphic`) sale del mismo SLD.

**Animaciones**: tres efectos animados, cada uno en su simbolizador, así que una regla puede limitarlos a unos elementos.

```ts
style: {
  line: { width: 4, flow: { speed: { property: 'caudal', interpolate: [[0, 0.3], [500, 2]] } } },
  rules: [
    { label: 'En aviso', filter: ['==', 'nivel', 'rojo'], style: { point: { pulse: true } } },
  ],
  animation: { speed: 1, paused: false },
}
```

- `line.flow`: trazos que avanzan a lo largo de la línea, en el sentido en que está dibujada (`reverse: true` les da la vuelta). `color` (el de superficie), `speed` en patrones por segundo (1; puede depender de los datos, no del zoom, y se reparte en 8 niveles iguales en los dos motores), `dash` en múltiplos del grosor de los trazos (`[2, 3]`) y `width` como fracción del grosor de la línea (0,5).
- `point.pulse`: un disco que sale del borde del punto, crece `radius` px (12) y se desvanece en `period` segundos (1,5), del color `color` (el del punto). Pensado para pocos puntos: en Leaflet cada uno se repinta en cada fotograma.
- `line.waves`: oleaje, `count` ondas (3) separadas `spacing` px (6) que salen del borde de la línea hacia `side` (`'right'` o `'left'`, según el sentido en que está dibujada), se alejan y se desvanecen; cada una tarda `period` segundos (2) en llegar al sitio de la siguiente. `width` (1,5 px) y `color` (el de la línea). Para costas y avisos costeros.
- `animation`, a nivel de capa: `speed` multiplica la velocidad de todos sus efectos y `paused: true` los deja quietos.
- Todos los efectos de un mapa van con un solo reloj, que se para con la pestaña oculta o el mapa fuera de la vista. Con movimiento reducido (`prefers-reduced-motion`), con la prop `animations="off"` de `GBMap` o al exportar, se pintan en su versión quieta: el patrón sin moverse, el halo a medio crecer y las ondas a media vuelta.
- MapLibre cambia en cada fotograma el `line-dasharray` de una capa del flujo, el radio y la opacidad de una capa `circle` del pulso y el `line-offset` de una capa por onda. Leaflet mueve el `stroke-dashoffset` de un trazado por línea y el radio de un círculo por punto, y como no tiene `line-offset`, desplaza la línea en píxeles para cada onda. Las capas MVT en Leaflet no tienen animaciones.

**Campos de vectores**: una capa `'vectorfield'` pinta partículas que siguen un campo de vectores (viento, corrientes), con código propio en un canvas y sin dependencias. `options` lleva solo los datos; el aspecto va en `style.particles`.

```ts
{
  id: 'viento',
  type: 'vectorfield',
  options: { data: 'https://example.com/viento.json', attribution: 'NOAA GFS' },
  style: {
    particles: {
      color: { property: 'speed', interpolate: [[0, 'var(--gb-data-seq-200)'], [15, 'var(--gb-data-seq-700)']] },
      density: 30,
    },
  },
}

// Oleaje junto a la costa: dirección en grados, color por altura
{
  id: 'oleaje',
  type: 'vectorfield',
  options: {
    data: { bbox, width, height, values: { dir, hs } },
    direction: { band: 'dir', convention: 'from', magnitude: 'hs' },
    mask: { coast: tierra, width: 8000 },
  },
  style: { particles: { color: { property: 'hs', interpolate: [[1, 'var(--gb-data-seq-300)'], [4, 'var(--gb-data-seq-700)']] } } },
}
```

- `data`: la URL de un JSON o los datos ya resueltos. Puede ser una rejilla `{ bbox, width, height, u, v }` (filas desde el norte; `null` sin dato), los dos registros de grib2json (u y v) o un PNG codificado `{ image, bbox, u: [min, max], v: [min, max] }`, con rojo = u, verde = v y transparente = sin dato.
- `values`: más bandas por celda en la rejilla (`{ hs: [...], depth: [...] }`), o una en el canal azul del PNG (`blue: { band, range }`).
- `direction: { band, convention: 'from' | 'to', magnitude? }`: la dirección sale de una banda de grados en vez de `u` y `v` («de dónde viene» para viento y oleaje, «hacia dónde va» para corrientes).
- `mask`: dónde vale el campo. `inside` / `outside` (polígonos: solo el cauce, solo el mar), `coast` con `width` en metros (franja de costa; con polígonos de tierra, solo del lado del mar) y `threshold: { band, min?, max? }` (p. ej. calado > 5 cm). Las partículas ni nacen ni entran en lo tapado.
- `particles.color`: fijo o según la velocidad (`property: 'speed'`, en las unidades de los datos) o una banda (`property: 'hs'`); por defecto, el color del texto del tema. `width`: grosor en px (1,5). `density`: partículas por cada 100 × 100 px (30). `trail`: lo que queda de la estela en cada fotograma, de 0 a menos de 1 (0,9). `speed`: multiplica el avance (1).
- Va con el reloj de las animaciones: `animation` vale igual y, quieto, pinta unas estelas cortas que enseñan hacia dónde va el campo. La leyenda sale del color de las partículas, como la de una línea.
- Leaflet pinta un canvas en el pane de la capa y lo recoloca al terminar cada movimiento. MapLibre usa una fuente `canvas` con una capa `raster`, que se estira con el mapa mientras se mueve.

**Crestas de oleaje**: `style.crests` cambia las partículas por olas que llegan a la costa. Mar adentro van rectas; en la franja somera junto a `mask.coast` frenan, giran hacia la orilla, se juntan y rompen en espuma. Una capa pinta partículas o crestas: para ver las dos, usa dos capas con los mismos datos.

```ts
{
  id: 'oleaje',
  type: 'vectorfield',
  options: {
    data: { bbox, width, height, values: { dir, hs, tp } },
    direction: { band: 'dir', convention: 'from', magnitude: 'hs' },
    mask: { coast: tierra, width: 15000 },
  },
  style: { crests: { height: 'hs', period: 'tp' } },
}
```

- `mode`: `'both'` (textura y líneas, por defecto), `'texture'` o `'lines'`. `color`: fijo o por banda (blanco). `width`: grosor de las líneas en px (1,5).
- `height`: banda de la altura de ola (`'speed'`). `period`: periodo en segundos o banda (10). `spacing`: px de separación por segundo de periodo (6). `speed`: multiplica el ritmo (1).
- `shallow`: metros de la franja somera donde giran (el `width` de `mask.coast`, o 2000). `foam`: espuma al romper (`true`).

**Flechas, barbas y líneas de corriente**: la versión quieta de un campo. Se pintan una vez por vista (sirven para exportar e imprimir) y una capa pinta una sola cosa: para partículas con flechas debajo, usa dos capas con los mismos datos. Las líneas de corriente pueden moverse con `flow`.

```ts
{ id: 'viento', type: 'vectorfield', options: { data: viento }, style: { barbs: { spacing: 42, units: 'm/s' } } }
{ id: 'corrientes', type: 'vectorfield', options: { data: corrientes }, style: { arrows: { spacing: 30 } } }

// Flujo subterráneo: el campo sale del gradiente del nivel piezométrico
{
  id: 'acuifero',
  type: 'vectorfield',
  options: { data: { bbox, width, height, values: { head } }, gradient: { band: 'head', scale: 1000 } },
  style: { streamlines: { spacing: 22 } },
}
```

- `arrows`: `spacing` (30 px), `color`, `width` (1,5) y `length` (`'speed'`, del 35 % al 95 % de la separación sin pintar las muy flojas, o un largo fijo en px). Van ancladas al mapa: al arrastrarlo no se mueven sobre el terreno.
- `barbs`: barbas de viento de la OMM en nudos (media barba 5, barba 10, banderín 50, círculo en calma). `spacing` (42 px), `color`, `width` (1,3) y `units` de los datos (`'m/s'`, `'kt'` o `'km/h'`). En el hemisferio sur, las barbas al otro lado del asta.
- `streamlines`: líneas repartidas a la misma distancia (`spacing`, 22 px), con `color`, `width` (1,5; crece con la velocidad) y `arrows` (puntas de flecha, `true`).
- `streamlines.flow` (`true` o `{ speed }`, 1): la línea queda tenue y por ella viajan ráfagas con estela, más deprisa donde el campo es más fuerte. Lo mueve el reloj del mapa; con movimiento reducido, `animations="off"`, en pausa o al exportar, se pintan quietas con sus puntas.
- El color de los tres, por defecto el del texto del tema, puede ser fijo o depender de `'speed'` o de una banda.
- `gradient: { band, toward?, scale? }` en `options`: el campo es el gradiente de una banda escalar, hacia lo bajo (`'lower'`, por defecto) o lo alto; el módulo es la pendiente por metro por `scale`. No se combina con `direction`.

**Nubes, calima y ceniza**: `style.clouds` pinta un velo cuya densidad sale de una banda (cobertura nubosa, concentración de polvo) y cuya textura avanza con el viento de cada punto. La banda es una foto; lo que se mueve es la textura de dentro.

```ts
{ id: 'nubes', type: 'vectorfield', options: { data: nubosidad }, style: { clouds: { band: 'cover', range: [0, 100] } } }
{ id: 'calima', type: 'vectorfield', options: { data: polvo }, style: { clouds: { look: 'haze', band: 'dust' } } }
```

- `look`: `'clouds'` (nubes blancas con grumos y bordes, que tapan más cielo cuanta más densidad, con sombra) o `'haze'` (velo ocre sin bordes, estirado en el sentido del viento; con otro `color`, ceniza o humo).
- `band` y `range`: la banda de la densidad y sus valores de densidad 0 y 1 (por defecto, el mínimo y el máximo de los datos). Sin banda, el velo cubre todo el campo.
- `color` (fijo, igual en los dos temas), `opacity` (0,9 / 0,85), `scale` (tamaño de los grumos en px, 38 / 34), `speed` (1) y `shadow` (solo con `'clouds'`). Quieto (movimiento reducido, `animations="off"`, pausa, exportación) se pinta la misma textura parada.
- La leyenda es un relleno del color y la opacidad del velo.

**Lluvia y nieve**: `style.precipitation` pinta gotas o copos que caen donde una banda dice que llueve, inclinados por el viento de cada punto. Con una cota de nieve, cada punto decide si llueve o nieva.

```ts
{ id: 'lluvia', type: 'vectorfield', options: { data: precipitacion }, style: { precipitation: { band: 'rate', range: [0.5, 40] } } }
{ id: 'parte', type: 'vectorfield', options: { data: precipitacion }, style: { precipitation: { band: 'rate', snow: { band: 't2m', below: 1 } } } }
```

- `look`: `'rain'` (trazos rápidos e inclinados) o `'snow'` (copos blancos con borde que caen despacio y se mecen).
- `band` y `range`: la intensidad y sus valores sin precipitación y máxima (por defecto, 0 y el máximo de los datos). Más intensidad, más gotas, más largas y más marcadas. Sin banda, precipita en todo el campo.
- `snow: { band, below }`: nieva donde esa banda (p. ej. la temperatura) baja de `below` y llueve en el resto; manda sobre `look`.
- `color` (por defecto, el azul de `--gb-data-seq-600` para la lluvia y blanco para la nieve), `density` (1) y `speed` (1). Quieto (movimiento reducido, `animations="off"`, pausa, exportación) se pinta la precipitación parada.
- La leyenda es una línea para la lluvia y un punto para la nieve; con cota de nieve, las dos («Lluvia» y «Nieve»).

**Campos que cambian en el tiempo**: en vez de `data`, `options.times` trae los instantes de una pasada de modelo (`{ time, data }`, con la misma rejilla y las mismas bandas) y `options.current` el que se ve. Como la capa `'frames'`, es controlada: la reproducción la lleva `GBMapTimeControls`, enlazado a `current`, y cambiarlo no recarga la capa. El campo pasa del instante anterior al nuevo en `style.time.transition` ms (1500), interpolando `u`, `v` y las bandas celda a celda, y cualquier efecto (partículas, nubes, lluvia, símbolos...) lo sigue sin volver a empezar.

```vue
<GBMap :center="center" :zoom="6" :layers="[{ id: 'viento', type: 'vectorfield', options: { times: pasada, current: instante }, style: { time: { transition: 1800 } } }]">
  <GBMapTimeControls v-model:current-time-index="instante" v-model:is-playing="reproduciendo" :timeline="pasada.map((p) => new Date(p.time))" :step-ms="2000" />
</GBMap>
```

- Con la transición parecida al paso de los controles (`step-ms`), el campo parece avanzar sin saltos; con `transition: 0`, el instante nuevo entra de golpe, y también con movimiento reducido, `animations="off"`, en pausa o al exportar.
- Los colores por velocidad o por banda se reparten con el rango de todos los instantes, así que no cambian de significado al avanzar.
- La interpolación es lineal: si entre dos instantes algo se desplaza más que su propio tamaño (una borrasca pequeña en 6 horas), a medio camino se ven dos medio apagadas. Con instantes más seguidos no pasa.

**Fotogramas (radar, satélite)**: una capa `'frames'` enseña uno de sus fotogramas (`options.current`) y funde con el siguiente al cambiarlo. Es controlada: la reproducción la lleva `GBMapTimeControls`, enlazado al índice.

```vue
<GBMap :center="center" :zoom="7" :layers="[radar]">
  <GBMapTimeControls v-model:current-time-index="current" v-model:is-playing="isPlaying" :timeline="times" />
</GBMap>
```

```ts
const radar = computed<LayerConfig>(() => ({
  id: 'radar',
  type: 'frames',
  visible: true,
  options: {
    frames: times.map((time) => ({ time: time.toISOString(), url: `https://radar.example.com/${time.getTime()}/{z}/{x}/{y}.png` })),
    current: current.value,
  },
  style: { frames: { fade: 300, preload: 2 } },
}))
```

- Cada fotograma es `{ time, url }` (teselas XYZ), `{ time, image, bbox }` (una imagen georreferenciada) o `{ time }` con `options.wms` (un WMS temporal, con `TIME` = `time`). Todos del mismo tipo.
- Cambiar `current` no recarga la capa: tiene cargados `style.frames.preload` fotogramas a cada lado (2), en como mucho `2 × preload + 1` capas del motor que reutiliza al avanzar. `fade` es el fundido en ms (300); con movimiento reducido, `animations="off"` o al exportar, el cambio es inmediato.
- `style.raster` ajusta el color de todos los fotogramas. La capa es temporal (`capability-detected`).
- Leyenda: unas teselas o imágenes no dicen qué significa cada color, así que se declara en `options.legend` (filas `LegendItem`, p. ej. un cuadrado por clase de lluvia). Sus colores `#rrggbb` se ajustan con `style.raster`, como los fotogramas. Sin ella, la leyenda es la del WMS si los fotogramas son de un WMS, y si no, no hay leyenda.
- Cualquier otro cambio del `LayerConfig` recarga la capa. Cada capa puede aplicar algunos cambios en el sitio con `RenderedLayer.update`, y `GBMap` lo intenta antes de recargar.

`evaluateStyleValue` y `matchesFilter` evalúan valores y filtros fuera del mapa, por ejemplo para una tabla con los mismos colores. La vista **Estilos** del playground (`npm run dev` → `#styles`) permite probar cualquier estilo en vivo con los dos motores.

> `options.style`, `options.pointToLayer` (funciones de Leaflet) y el `options.style` de MVT están obsoletos: MapLibre los ignora. Si una capa no tiene `LayerConfig.style`, Leaflet los sigue usando.

### Leyenda y mapas temáticos

`GBMapLegend` saca la leyenda de las capas vectoriales de su `LayerConfig.style`, así que siempre coincide con el mapa:

- **Una fila por regla** (su `label`) y una «Otros» para los elementos que no cumplen ninguna.
- **Un grupo por cada valor que dependa de los datos**: las categorías de un `match`, las clases de un `steps` («Menos de 10 mm», «10 mm – 50 mm»...), una rampa para un color `interpolate` y tres tamaños con valores redondos para un radio o un grosor `interpolate`.
- **Marcadores**: se dibujan con su forma, su icono y sus colores. Los iconos por categoría tienen su grupo; si el color y el icono dependen de la misma propiedad, van juntos en cada fila.
- **Líneas**: la muestra lleva su borde y su degradado; las flechas no salen.
- **Polígonos**: la muestra lleva la trama si es fija; si depende de los datos, no sale. La extrusión no cambia la muestra.
- **Etiquetas**: no salen en la leyenda, y una regla que solo cambia la etiqueta tampoco.
- **Mapa de calor**: una rampa de la densidad, de «Baja» a «Alta» (`legend.title` para cambiar «Densidad»). Sin `maxZoom`, es lo único que sale.
- **COG**: una rampa, o una fila por clase si `colorScale` tiene `breaks`, con los colores ajustados por `raster` como en el mapa.
- **Campos de vectores**: las partículas (o las crestas, flechas, barbas o líneas de corriente) como una línea, con su color: una rampa o unas clases si dependen de la velocidad o de una banda; si no, una fila con el nombre de la capa.
- **Fotogramas**: la leyenda del WMS (`GetLegendGraphic`) si los fotogramas son de un WMS; con teselas o imágenes, ninguna.
- **Grupos de puntos**: un grupo para su color si depende de los datos (p. ej. el peor aviso) y otro con las categorías del anillo, salvo que los puntos ya usen los mismos colores. Con `cluster`, la leyenda solo dibuja puntos.
- **Sin nada de eso**, el símbolo de la capa con su nombre. Si la capa mezcla geometrías, una fila por geometría.
- Cada valor calculado acepta `legend: { title, unit, labels }` para el título del grupo, la unidad y el texto de cada categoría. Las etiquetas salen en el idioma de `provideLocale`.

Para los mapas temáticos de siempre hay ayudantes que devuelven un `LayerStyle` normal (JSON, igual en los dos motores):

```ts
import { choropleth, proportionalSymbols, styleByCategory } from '@pedrocalasblasco/geoblocks/map'

// Coropletas: clases por cuantiles, intervalos iguales o cortes naturales (Jenks), con la rampa del tema.
style: choropleth('precipitacion', { data: cuencas, classes: 5, method: 'jenks', legend: { unit: 'mm' } })

// Un color por categoría, con la paleta categórica en orden (de la 9.ª en adelante, «Otros»).
style: styleByCategory('tipo', ['aforo', 'pluviometro', 'embalse'], { legend: { title: 'Tipo' } })

// Círculos con el área (no el radio) proporcional al valor.
style: proportionalSymbols('caudal', { data: estaciones, maxRadius: 24, legend: { unit: 'm³/s' } })
```

`legendFromStyle(style, { label })` devuelve las filas de la leyenda fuera de `GBMapLegend`, y `classify(valores, método, clases)` los umbrales de una clasificación.

### Geocodificación

Los widgets de búsqueda de direcciones y de «¿qué hay aquí?» usan **Nominatim** (OpenStreetMap) por defecto. El servidor se elige con `provideGeocoder` en la raíz de la app, o por widget con la prop `geocoder`:

```ts
import { createNominatimGeocoder, provideGeocoder } from '@pedrocalasblasco/geoblocks/map'

// Nominatim propio (sin límite de peticiones y con autocompletado)...
provideGeocoder(createNominatimGeocoder({ baseUrl: 'https://nominatim.mi-dominio.es' }))
// ...o un servicio compatible con parámetros propios (p. ej. LocationIQ).
provideGeocoder(createNominatimGeocoder({ baseUrl: 'https://eu1.locationiq.com/v1', params: { key: '…' } }))
```

Para cualquier otro servicio, implementa la interfaz `Geocoder` (`search` y `reverse`). Con el servidor público, la librería respeta sus [condiciones de uso](https://operations.osmfoundation.org/policies/nominatim/): como mucho una petición por segundo (compartida entre todos los widgets), caché de respuestas, nada de buscar mientras se escribe y la atribución «© OpenStreetMap contributors».

### Mi ubicación

`GBMapLocateButton` pide la posición a la Geolocation API, que el navegador solo ofrece en páginas seguras (HTTPS o localhost). Fuera de ellas, el botón sale deshabilitado y explica por qué. Con una función `locate` propia (un GPS externo, una app nativa, una posición simulada) no depende del navegador:

```vue
<GBMap v-model:center="center" v-model:zoom="zoom">
  <!-- navigation="goTo" salta sin animar; por defecto vuela (flyTo). -->
  <GBMapLocateButton
    v-model:following="following"
    navigation="goTo"
    :zoom="17"
    @located="({ coordinates, accuracy }) => save(coordinates, accuracy)"
    @locate-error="({ code }) => notify(code)"
  />
</GBMap>
```

- Para no hacer esperar, vuela con la primera posición que da el navegador (rápida, sin GPS) y, con `highAccuracy`, la afina después en segundo plano: el punto y el círculo se actualizan sin volver a volar. El vuelo dura `flyDuration` (1,5 s).
- El vuelo no pasa de `zoom`, y se aleja si el círculo de precisión no cabe (una posición por wifi puede tener kilómetros de incertidumbre).
- Con `follow` (por defecto), el punto sigue la posición mientras el botón está activo y el mapa se recentra conservando el zoom que haya puesto el usuario.
- Con `locate`, el seguimiento la vuelve a llamar cada `followInterval` ms.
- `locate-error` da el motivo: `denied`, `unavailable`, `timeout`, `insecure` o `unsupported`.

### Ir a unas coordenadas

`GBMapGoToCoordinates` abre un panel compacto con un campo para la latitud y otro para la longitud (`GBInput` de `/forms`). Cada uno acepta cuatro formas, con punto o coma decimal:

| Forma                  | Latitud   | Longitud        |
| ---------------------- | --------- | --------------- |
| Decimal con signo      | `-40.4`   | `-3.7`          |
| Decimal con hemisferio | `40.4S`   | `3.7O` o `3.7W` |
| Grados con signo       | `-30°20'` | `-3°42'`        |
| Grados con hemisferio  | `30°20'S` | `3°42'W`        |

También valen `º` en lugar de `°`, los segundos (`40°25'0.5"N`) y el hemisferio delante (`S 40.4`).

```vue
<GBMap v-model:center="center" v-model:zoom="zoom">
  <!-- navigation="goTo" salta sin animar; por defecto vuela (flyTo). -->
  <GBMapGoToCoordinates
    v-model:open="isPanelOpen"
    navigation="goTo"
    :zoom="17"
    @go-to="({ coordinates }) => save(coordinates)"
    @invalid="({ errors }) => track(errors)"
  />
</GBMap>
```

- En cuanto los dos campos son válidos, el panel enseña dónde caen («Irás a 40° 25′ 0,5″ N, 3° 42′ 13,7″ O»).
- El error de un campo no sale hasta salir de él o intentar ir; desde ahí se actualiza con cada tecla. Va unido al campo con `aria-invalid` y `aria-describedby`, y al intentar ir el foco va al primer campo que falla.
- El hemisferio tiene que ser del eje (N/S en la latitud, E/O/W en la longitud), y no se mezcla con el signo: `-40.4S` es ambiguo y se rechaza. Con minutos hace falta el `°`: `40 3` parece un par pegado en un solo campo.
- `order` decide qué campo va primero (`lat-lng` por defecto).
- `invalid` da lo escrito y el motivo de cada campo que falla: `{ latitude, longitude, errors: { latitude?, longitude? } }`, con `empty`, `format`, `hemisphere` o `range`.
- Al ir, el panel se cierra, el foco vuelve al botón y un `aria-live` anuncia la llegada. Con `showMarker` (por defecto) deja un marcador, que se quita desde el panel o con el método expuesto `clear()`.

### ¿Qué hay aquí?

`GBMapReverseGeocode` es un botón que activa un modo: el cursor pasa a cruz y un clic en el mapa pide la dirección de ese punto al geocodificador (Nominatim por defecto, ver [Geocodificación](#geocodificación)). La tarjeta enseña la dirección, sus coordenadas y dos acciones: copiar las coordenadas e ir al punto.

```vue
<GBMap>
  <GBMapReverseGeocode
    v-model:active="isPicking"
    navigation="goTo"
    popup="coordinates"
    @address-found="({ coordinates, result }) => save(coordinates, result.label)"
    @geocode-error="({ reason }) => notify(reason)"
  />
</GBMap>
```

- Estados de la tarjeta: esperando un clic, buscando, con dirección, sin dirección (`geocode-error` con `reason: 'not-found'`) y error (`reason: 'failed'`, con el `error`).
- «Copiar coordenadas» copia decimales con punto y signo (`40.416800, -3.703800`), lo que entiende cualquier herramienta (y el campo de `GBMapGoToCoordinates`).
- «Ir al punto» vuela o salta según `navigation`, a `zoom` como mínimo: si ya estás más cerca, lo conserva.
- Con teclado, «Consultar el centro del mapa» hace lo mismo que un clic en el centro. Esc o el botón salen del modo y quitan el marcador. Mientras está activo, `GBMap` no emite `map-click`.
- Si el geocodificador trae `attribution` (Nominatim: «© OpenStreetMap contributors»), la tarjeta la enseña junto a la dirección.
- Con `popup`, el marcador tiene el mismo popup que los otros widgets (ver [Popup del punto](#popup-del-punto)), con la dirección de la tarjeta: no se pide dos veces.

### Buscar una dirección

`GBMapAddressSearch` es un botón que abre una caja de búsqueda. Al enviar (Intro o «Buscar»), lista los resultados del geocodificador (Nominatim por defecto, ver [Geocodificación](#geocodificación)) con su nombre y su tipo. Al elegir uno, el mapa vuela a su extensión (o a su punto), deja un marcador y una tarjeta enseña sus coordenadas con dos acciones: copiarlas y volver al lugar.

```vue
<GBMap>
  <GBMapAddressSearch
    :country-codes="['es']"
    :max-results="5"
    popup="address"
    @result-selected="({ result }) => save(result)"
    @geocode-error="({ query, reason }) => notify(query, reason)"
  />
</GBMap>
```

- Cada resultado enseña su nombre corto («Puerta del Sol») y, debajo, su tipo traducido (calle, municipio, punto de interés…) y el resto de la dirección.
- Un resultado con extensión (una ciudad, un río) se encuadra entero, sin pasar de `zoom`; uno sin ella (un portal) va a su punto a ese `zoom`. Vuela o salta según `navigation`.
- Teclado: ↑/↓ recorren los resultados, Intro elige y Esc cierra la lista, luego vacía la caja y por último cierra el panel (el foco vuelve al botón).
- Por defecto solo busca al enviar. Con `autocomplete` busca mientras se escribe, salvo que el geocodificador lo prohíba (`allowsAutocomplete: false`, como el Nominatim público): entonces avisa en consola y sigue buscando al enviar.
- `viewbox` y `countryCodes` sesgan la búsqueda hacia una zona o unos países.
- Eventos: `search` al lanzar cada búsqueda, `result-selected` al elegir, `geocode-error` sin resultados (`reason: 'not-found'`) o si falla (`'failed'`, con el `error`), y `cleared` al vaciar la caja, que quita el marcador y la tarjeta. Cerrar el panel deja el marcador.
- «Copiar coordenadas» copia lo mismo que en `GBMapReverseGeocode` (`40.416800, -3.703800`).
- Con `popup`, el marcador tiene el popup de los otros widgets (ver [Popup del punto](#popup-del-punto)), con la dirección del resultado: no se vuelve a pedir.

### Medir

`GBMapMeasure` es una barra con cuatro herramientas: línea, polígono, rectángulo y círculo. Con una activa, el cursor pasa a cruz y cada clic en el mapa pone un vértice. La medida se ve en vivo hasta el cursor: la longitud de la línea; el perímetro y la superficie del polígono, el rectángulo y el círculo, y además el radio del círculo.

```vue
<GBMap>
  <GBMapMeasure
    v-model:tool="tool"
    :tools="['line', 'polygon']"
    units="metric"
    multiple
    @measure-completed="({ geometry, length, area }) => save(geometry, length ?? area)"
  />
</GBMap>
```

- **Terminar**: doble clic, Intro o «Terminar» acaban la línea y el polígono; el rectángulo (dos esquinas opuestas) y el círculo (centro y borde) acaban con el segundo clic.
- **Teclado**: Retroceso quita el último vértice; Esc cancela la figura a medias y, sin figura, suelta la herramienta. «Añadir el centro del mapa» pone un vértice en el centro, para medir sin ratón. Las teclas no se tocan mientras se escribe en un campo.
- **Medidas geodésicas**, sobre la esfera y no en píxeles de Web Mercator: valen igual en cualquier latitud. Las unidades se eligen solas (m y km; m², ha y km²) y `units="imperial"` las da en ft y mi; ft², ac y mi².
- `measure-changed` llega con cada vértice y cada movimiento del cursor, con `{ tool, geometry, length?, perimeter?, area?, radius?, center? }` (la figura en GeoJSON, EPSG:4326); con `null`, ya no hay medida en curso. `measure-completed` llega al terminar.
- Sin `multiple`, empezar una medida borra la anterior. Soltar la herramienta deja las medidas en el mapa; la papelera de la barra (o el método `clear()`) las borra y emite `cleared`.
- Mientras hay herramienta activa, el doble clic no hace zoom y `GBMap` no emite `map-click`.

### Zoom y vista

`GBMapZoomControls` sustituye a los botones nativos de Leaflet y MapLibre, que no siguen el tema: acercar, alejar, vista inicial y, si el mapa gira, una brújula. Quita los nativos con `:zoom-control="false"`:

```vue
<GBMap :zoom-control="false">
  <GBMapZoomControls :home-view="{ center: { lat: 40.4, lng: -3.7 }, zoom: 6 }" />
</GBMap>
```

- Acercar y alejar suben o bajan `zoomStep` niveles (1 por defecto) y se desactivan en el zoom máximo y mínimo.
- «Vista inicial» vuelve a `homeView`, que puede ser un centro con zoom o unos límites (`{ bounds }`). Sin ella, vuelve a la vista con la que se montó.
- `compass`: con `'auto'` la brújula sale solo si el mapa gira (MapLibre); con `'always'` sale también en Leaflet, siempre al norte; con `'never'`, nunca. La aguja gira con el mapa y un clic lo devuelve al norte. Su nombre accesible dice el rumbo («Orientar al norte (rumbo actual: 330°)»).
- `navigation` y `flyDuration` funcionan como en `GBMapLocateButton`: con `'goTo'` salta, y con movimiento reducido nunca anima.
- `orientation="horizontal"` pone los botones en fila.
- Eventos: `zoom-in` y `zoom-out` (`{ zoom }`, el de destino), `home` (`{ target }`) y `north-reset`.

### Coordenadas del cursor

`GBMapCoordinates` enseña en vivo las coordenadas del cursor y el zoom. Con el cursor fuera del mapa, enseña las del centro (un icono dice cuál es cuál).

```vue
<GBMap>
  <GBMapCoordinates v-model:pinned="pinned" format="decimal" />
</GBMap>
```

- `format`: `'dms'` (grados, minutos y segundos, por defecto), `'decimal'` (con hemisferio) o `'signed'` (con signo). Los números y los hemisferios siguen el idioma activo.
- Un clic en el mapa fija las coordenadas, con un marcador (`showMarker`), y aparece el botón de copiar. Lo copiado es lo mismo que en `GBMapReverseGeocode` (`40.416800, -3.703800`). El botón del alfiler fija lo que se ve (con teclado, el centro) o lo suelta.
- `v-model:pinned` da las coordenadas fijadas (o `null`). Sin él, el widget lleva su propio estado. `pinOnClick: false` deja solo el botón.
- Mientras otro widget se queda los clics (`GBMapMeasure` midiendo, `GBMapReverseGeocode` activo), un clic no fija. Los widgets lo saben por `MapAdapter.isCapturingClicks()`.

### Pantalla completa

`GBMapFullscreenButton` pone el mapa a pantalla completa con todo lo que hay dentro de `GBMap`, widgets incluidos, y lo devuelve. El mapa se ajusta solo al nuevo tamaño y conserva el centro.

```vue
<GBMap>
  <GBMapFullscreenButton target="#visor" @fullscreen-changed="isFullscreen = $event" />
</GBMap>
```

- `target` (un elemento o un selector) amplía otra cosa: el mapa con su panel lateral, la página entera.
- Los navegadores que no ponen elementos a pantalla completa (Safari en iPhone) ocupan la ventana con CSS y ocultan el scroll de la página. Esc también sale. Con `windowFallback: false`, el botón no sale en ellos.
- `fullscreen-changed` llega al entrar y al salir, también si sale el navegador (Esc). `fullscreen-error` llega si el navegador lo rechaza (p. ej. dentro de un `iframe` sin `allowfullscreen`).
- Expone `enter()`, `exit()` y `toggle()`.

### Información del elemento

`GBMapFeatureInfo` es una tarjeta, anclada en una esquina, con los atributos del elemento clicado en una capa del mapa. Se abre con cada clic en un elemento de las capas que elijas (el mismo que da `feature-selected` en `GBMap`), marca el elemento como seleccionado en su capa y se cierra con su botón, con Esc o con un clic en un sitio sin elementos.

Con `layers` se dice qué capas abren la tarjeta y, de cada una, el título y los atributos:

```vue
<script setup lang="ts">
import type { FeatureInfoLayer } from '@pedrocalasblasco/geoblocks/map'

const infoLayers: FeatureInfoLayer[] = [
  {
    id: 'reservoirs',
    title: 'Embalse de {name}',
    fields: [
      { key: 'volume', label: 'Volumen', unit: 'hm³', maximumFractionDigits: 1 },
      { key: 'updated', label: 'Actualizado' },
    ],
  },
  { id: 'gauges', title: 'Estación {code} · {river}' },
]
</script>

<template>
  <GBMap :layers="layers">
    <GBMapFeatureInfo v-model:feature="selected" :layers="infoLayers">
      <template #actions="{ feature }">
        <GBButton @click="openStation(feature.properties.id)">Ver ficha</GBButton>
      </template>
    </GBMapFeatureInfo>
  </GBMap>
</template>
```

- **Capas** (`layers`): solo las de la lista abren la tarjeta; un clic en otra no hace nada. Sin `layers`, la abren todas, con el título y los atributos automáticos.
- **Título** (`title`): un texto con atributos entre llaves. Los números salen con el formato del idioma. Si ninguno de esos atributos tiene valor, o la capa no tiene `title` y no hay ningún `name`, `nombre`, `title`, `titulo` o `label`, el título es el nombre de la capa (`LayerConfig.name`). El nombre de la capa sale también bajo el título (`showLayerName`).
- **Atributos** (`fields`): cuáles, en qué orden y cómo (`label`, `unit`, `maximumFractionDigits`, `type`). Sin `fields`, todos menos los que ya salen en el título.
- **Formato** según el tipo (`type: 'auto'` por defecto): los números, con el formato del idioma y su unidad; `true`/`false`, como Sí/No; las fechas ISO, como fecha u hora local; las URL `http(s)`, como enlace (nunca otro esquema, p. ej. `javascript:`); y sin valor, «—».
- **Slots**: `default` sustituye la lista de atributos, `value` el valor de cada uno y `actions` añade acciones al pie. Todos reciben `{ feature, rows, title, layerName, close }` (`value`, `{ row, feature }`).
- **Seleccionado en su capa** (`highlight`, `true` por defecto): el propio elemento se ilumina y crece un poco (el marcador, con un brillo alrededor y por encima de los demás; la línea, más gruesa; el polígono, con el borde más grueso y más relleno), sin dibujar nada encima. Lo pinta la capa, con `MapAdapter.setSelectedFeature(event | null)`, que el proyecto también puede usar para marcar un elemento sin la tarjeta. Funciona en las capas GeoJSON, TopoJSON, KML y WFS de los dos motores, y en MVT con MapLibre si las teselas traen `id`. `highlight: false` no lo marca.
- `showFooter: false` oculta el pie con las acciones del slot `actions` (sin ese slot no hay pie), y `closeOnMapClick: false` no cierra la tarjeta con un clic en vacío.
- Con `v-model:feature` el proyecto sabe qué elemento se enseña, y puede abrir la tarjeta con uno (p. ej. al elegirlo en una lista), aunque su capa no esté en `layers`: entonces sale con todo automático. Sin `v-model`, el widget lleva su propio estado.
- La tarjeta no se sale del mapa: con muchos atributos, su cuerpo hace scroll. La selección le llega por el adaptador (`MapAdapter.onFeatureSelected`), así que no hay que conectar el evento de `GBMap`. Mientras otro widget se queda los clics (midiendo, por ejemplo), no se abre.

### Cortinilla

`GBMapSwipe` compara capas del mapa con una barra que se arrastra: a un lado se ven `leftLayers` y al otro `rightLayers` (ids de `LayerConfig`). Las capas que no están en ninguna lista, como el mapa base, se ven enteras.

```vue
<script setup lang="ts">
const position = ref(0.5)
</script>

<template>
  <GBMap :layers="layers">
    <GBMapSwipe
      v-model="position"
      :left-layers="['orto-2023', 'cauce']"
      :right-layers="['orto-crecida', 'inundacion']"
      left-label="Antes"
      right-label="Después"
    />
  </GBMap>
</template>
```

- **Posición** (`v-model`): de 0 a 1 (0,5 por defecto). Sin `v-model`, el widget lleva su propio estado.
- **Orientación** (`orientation`): `'vertical'` (izquierda y derecha) u `'horizontal'` (arriba y abajo: `leftLayers` es la parte de arriba).
- **Etiquetas** (`leftLabel`, `rightLabel`): opcionales, junto a la barra, cada una en su lado.
- **Teclado**: la barra es un `slider`. Se enfoca con Tab y se mueve con las flechas, RePág/AvPág, Inicio y Fin.
- **Recorte en el motor**: cada capa se recorta en el propio motor (`MapAdapter.setLayerClip`), así que funciona con capas ráster (WMS, teselas, WMTS, COG, campos de vectores, fotogramas) y vectoriales (GeoJSON, TopoJSON, KML, WFS y MVT). La parte recortada de una capa tampoco recibe clics. En Leaflet se recorta el pane de las capas de teselas, y los trazos y marcadores de las vectoriales. En MapLibre, que pinta todas las capas en un solo canvas, se encierran las capas de estilo entre dos capas `custom` que activan y desactivan el *scissor* de WebGL.
- El recorte se guarda por capa: una capa que carga después, o que se vuelve a cargar al cambiar de motor, sale ya recortada.
- **Limitación**: con relieve 3D (`terrain` de MapLibre) el recorte no se aplica, porque MapLibre pinta las capas en texturas aparte.

### Perfil de elevación

`GBMapElevationProfile` dibuja el perfil de elevación de una línea. Con su botón se dibuja la línea en el mapa: clic para cada vértice; doble clic o Intro para terminar, Esc para cancelar y Retroceso para quitar el último vértice. También la puede dar el proyecto con `v-model:line`, p. ej. el eje de un río. El perfil sale en una franja abajo, a todo el ancho, con la longitud, las alturas mínima y máxima y los desniveles positivo y negativo.

Las alturas las aporta el proyecto con la prop `elevation`: una función que recibe todos los puntos del perfil de una vez (`[lng, lat][]`, para pedirlos en un solo lote) y un `AbortSignal`, y devuelve la altura de cada uno en metros (`null` donde no haya dato). Si la línea cambia antes de que responda, la petición se aborta.

```vue
<script setup lang="ts">
import type { ElevationProvider } from '@pedrocalasblasco/geoblocks/map'

const line = ref<[number, number][] | null>(null)

const elevation: ElevationProvider = async (points, signal) => {
  const response = await fetch('/api/alturas', {
    method: 'POST',
    body: JSON.stringify(points),
    signal,
  })
  return response.json()
}
</script>

<template>
  <GBMap>
    <GBMapElevationProfile v-model:line="line" :elevation="elevation" :samples="200" />
  </GBMap>
</template>
```

- **Puntos** (`samples`, 100 por defecto): se reparten a la misma distancia a lo largo de la línea, con los dos extremos. La distancia se mide sobre la esfera.
- **Unidades** (`units`): `'metric'` (m y km) o `'imperial'` (ft y mi).
- **Gráfica propia**: un SVG sencillo, sin motor de gráficas. Al pasar el puntero o al recorrerla con las flechas (es un `slider`; Inicio, Fin, RePág y AvPág también sirven), se marca el punto en el mapa y se ven su distancia y su altura.
- **Slot `chart`**: sustituye la gráfica, p. ej. por un `GBChart` del entry `/charts`. El dominio `map` no puede importar de `charts`, así que la integración la hace el proyecto. Recibe `{ profile, activeIndex, setActiveIndex }`: con `setActiveIndex` el punto se marca en el mapa.
- **Eventos**: `update:line`, `profile-changed` (el perfil `{ points, stats }`, o `null`) y `profile-error` (la función falló o devolvió otro número de alturas).

### Exportar el mapa

`GBMapExport` es un botón que descarga la vista del mapa como PNG: las capas y los gráficos de los widgets (una medición, un perfil) tal como se ven, más lo que el mapa enseña en HTML y ningún motor incluye en su imagen:

- **Leyenda** de `layers` (el mismo array que la prop `layers` de `GBMap`): las capas visibles con leyenda, como en `GBMapLegend`. Va en la esquina inferior derecha del mapa o, si encima no cabe, a su derecha.
- **Escala gráfica**, en `units` (`'metric'` o `'imperial'`), medida en el centro de la vista.
- **Atribución** de las capas, al pie: la que enseña el control de atribución del mapa.
- **Título** (`title`), en una banda encima del mapa.

Cada pieza se quita con `show-legend`, `show-scale` y `show-attribution`. La imagen tiene la densidad de la pantalla (el doble de píxeles en una pantalla retina) y los paneles salen con los colores del tema del widget.

```vue
<GBMap :layers="layers">
  <GBMapExport
    :layers="layers"
    title="Crecida del Tajo en Aranjuez"
    file-name="crecida-aranjuez"
    @exported="(png) => subirAlInforme(png)"
  />
</GBMap>
```

- **Eventos**: `exported` (el PNG, como `Blob`) y `export-error` (sin mapa todavía, o el navegador no deja leer una imagen).
- **Sin descargar**: el ref del componente expone `exportImage()`, que devuelve el PNG, y `download()`.
- **CORS**: el navegador no deja leer desde un canvas las imágenes de otro origen que no se sirven con CORS. MapLibre siempre pide con CORS, y `GBMap` también lo hace con las teselas de Leaflet (mapa base, Tiles, WMTS y WMS). Por eso un servidor de teselas sin CORS no se ve en ninguno de los dos motores. Las imágenes de otro origen que no se piden con CORS (p. ej. el icono de un marcador) se ven en Leaflet, pero no salen en la imagen.
- **Leaflet** no pinta en un único canvas: la imagen se recompone con sus teselas, el SVG de las capas vectoriales y los iconos de los marcadores, con su opacidad y el recorte de `GBMapSwipe`. Los popups, los tooltips y los iconos HTML (`divIcon`) no salen.

### Mapa de situación

`GBMapMinimap` es un mapa pequeño, con un zoom `zoom-offset` niveles menor (5 por defecto), que sigue la vista y la enseña como un recuadro. Es una segunda instancia del mismo motor que el mapa: si `GBMap` cambia de motor o de basemap, el minimapa se recrea con él.

```vue
<GBMap>
  <GBMapMinimap v-model:collapsed="isMinimapCollapsed" :zoom-offset="4" accent-color="#16a34a" />
</GBMap>
```

- **Puntero**: un clic centra ahí el mapa (sin animación si el sistema pide reducir el movimiento); arrastrar el recuadro mueve el mapa en vivo.
- **Teclado**: enfocado, las flechas mueven el mapa media vista y `+` y `−` cambian su zoom.
- **Capa base**: la activa del mapa o una propia con `basemap` (`{ tileLayer }` o, en MapLibre, `{ style }`), p. ej. un mapa más sencillo.
- **Recuadro**: del color primario del tema o de `accent-color` (un color concreto, porque lo pinta el motor). Con MapLibre girado o inclinado, el recuadro es el trozo de terreno que se ve.
- **Plegar**: su botón lo pliega y despliega (`v-model:collapsed`; `collapsible` lo quita). Plegado, el minimapa se destruye.
- **Tamaño**: `width` × `height` (200 × 150 por defecto, sin contar su marco), en la esquina de `position` (`'bottom-right'`).

### Popup de las capas

El slot `#popup` de `GBMap` pinta un popup sobre el elemento que se clica en cualquier capa, con el contenido que quiera el proyecto: componentes propios, gráficas, botones... Lo pinta Vue, no el motor, así que es igual en Leaflet y en MapLibre.

```vue
<GBMap :center="[40.77, -3.72]" :zoom="10" :layers="layers">
  <template #popup="{ layer, properties, coordinates, close }">
    <ReservoirCard
      v-if="layer.id === 'reservoirs'"
      :reservoir="properties"
      @center="flyTo(coordinates)"
      @done="close"
    />
    <p v-else-if="layer.id === 'rivers'">{{ properties.name }}</p>
  </template>
</GBMap>
```

El slot recibe:

| Prop | Contenido |
| --- | --- |
| `feature` | El elemento (GeoJSON) |
| `properties` | Sus atributos |
| `layer` | Su capa, tal como está en `layers` (para elegir qué pintar con `layer.id`) |
| `coordinates` | El punto al que apunta, en `[lng, lat]`: el propio punto o, en líneas y polígonos, el sitio del clic |
| `close` | Cierra el popup |

- **Por capa**: si el slot no pinta nada para un elemento (como la cuenca del ejemplo, sin rama en el `v-if`), no sale popup. Una capa oculta o quitada se lleva el suyo.
- **Cuándo se abre** (`popup-trigger`): con `'click'` (por defecto), al hacer clic. Se queda abierto para usar lo que tenga dentro y se cierra con su botón, con Esc, con `close()` o con un clic fuera de cualquier elemento. Mientras está abierto, el elemento se marca con el aspecto de seleccionado de su capa. Con `'hover'`, sale al pasar el puntero y solo informa: no recibe clics.
- **Colocación**: encima del elemento, con una flecha que apunta a él, o debajo si no cabe. Cerca de los bordes se desplaza hacia dentro y, si no cabe ni encima ni debajo, se ajusta al hueco mayor y su contenido hace scroll. Sigue al elemento al mover el mapa.
- **Aspecto**: la superficie del tema (`--gb-color-surface`, `--gb-color-border`), clara u oscura según `provideTheme`. El ancho máximo (320 px) se cambia con `--gb-map-popup-max-width`, y el alto máximo del contenido (360 px), con `--gb-map-popup-max-height`.
- Es un `role="dialog"` con el nombre de la capa, y el botón de cerrar lleva su `aria-label`.

Para una tarjeta de atributos ya hecha, sin escribir el contenido, está `GBMapFeatureInfo`; para un texto corto junto al puntero, el `tooltip` del estilo de la capa.

### Popup del punto

`GBMapLocateButton`, `GBMapGoToCoordinates`, `GBMapReverseGeocode` y `GBMapAddressSearch` pueden enseñar un popup al pasar el ratón por encima de su punto (en táctil, al tocarlo; otro toque fuera lo cierra). La prop `popup` dice qué lleva:

| `popup`         | Contenido                                                       |
| --------------- | --------------------------------------------------------------- |
| `'none'`        | Sin popup (por defecto)                                         |
| `'coordinates'` | Las coordenadas, en grados (y la precisión, en la ubicación)    |
| `'address'`     | La dirección, del geocodificador                                |
| `'both'`        | La dirección y las coordenadas                                  |

```vue
<GBMap>
  <GBMapLocateButton popup="both" />
  <GBMapGoToCoordinates popup="address" :geocoder="myGeocoder" />
</GBMap>
```

- La dirección sale de la prop `geocoder`, de `provideGeocoder` o, si no hay ninguno, de Nominatim (ver [Geocodificación](#geocodificación)).
- Solo se pide cuando hace falta: al abrir el popup o, para anunciarla, al llegar. Se guarda por posición (unos 10 m dan la misma) y la petición anterior se cancela, así que un punto que se mueve con `follow` no lanza una petición por segundo.
- Mientras llega, el popup dice «Buscando dirección…»; si no la hay o falla, «Dirección no disponible».
- Con dirección, también se anuncia por `aria-live` al llegar, para quien no usa el ratón («… Dirección: Puerta del Sol, Madrid»).
- El popup sale encima del punto y, si no cabe, debajo. Acompaña al punto cuando el mapa se mueve.

### Utilidades geográficas

Funciones puras, también para tu propio código:

```ts
import { distance, polygonArea, circleRing, parseCoordinates, parseCoordinate, formatCoordinates } from '@pedrocalasblasco/geoblocks/map'

distance(madrid, barcelona) // 505096.36… (metros, sobre la esfera)
polygonArea(anillo) // m²; también lineLength, polygonPerimeter, circleArea, rectangleRing...
parseCoordinates('40°25'0.5"N 3°42'13.7"O') // { ok: true, value: { lat: 40.4168, lng: -3.7038 } }
parseCoordinate("30°20'S", 'latitude') // { ok: true, value: -30.3333… } (una latitud o longitud suelta)
formatCoordinates({ lat: 40.4168, lng: -3.7038 }, { format: 'dms' }) // { lat: '40° 25′ 0,5″ N', lng: '3° 42′ 13,7″ O' }
```

## Gráficas (`@pedrocalasblasco/geoblocks/charts`)

- **[`GBChart`](src/charts/components/GBChart.vue)**: gráfica cartesiana genérica (líneas, barras, áreas, bandas y dispersión sobre un eje temporal, numérico o de categorías), de barras polares con `polar` o un calendario de calor con `calendar`.
- **[`GBHydrographChart`](src/charts/components/GBHydrographChart.vue)**: hidrograma, con la precipitación arriba (barras, eje invertido) y el caudal o nivel abajo. La precipitación puede ir alineada en su propio panel (`precipitation-layout="panel"`, por defecto) o superpuesta al caudal con su eje a la derecha (`"overlay"`), colgando desde arriba o no (`precipitation-inverted`). Nombre y estilo de cada serie (observada o prevista) con su `name` y su `style` (ver abajo). Cualquier serie generada (eje, estilo, leyenda…) se retoca con `seriesOverrides` por su id, y los ejes con `yAxisOverrides`. Distingue observado y previsto, admite varias fuentes de previsión con bandas de percentiles p10–p90 y p25–p75, y marca los umbrales de aviso y la línea "ahora". **Para qué sirve**: ¿cuánto lleva el río ahora, cómo ha respondido a la lluvia y qué va a pasar en las próximas horas? Es la gráfica de trabajo de la vigilancia de avenidas y de la explotación de embalses en crecida.

**Dos motores con los mismos props**, igual que `GBMap` con Leaflet y MapLibre. Se elige con `chart-library` y se instala solo el que se use:

```bash
npm install echarts                     # chart-library="echarts" (por defecto)
npm install chart.js chartjs-plugin-annotation chartjs-plugin-zoom chartjs-adapter-date-fns   # "chartjs"
```

Todo se ajusta por props:
- de 1 a 4 ejes Y (`yAxes`), con unidad, lado, eje invertido o logarítmico;
- paneles apilados con el eje X compartido (`panels`);
- umbrales e intervalos como anotaciones (`annotations`), coloreados por nivel de aviso;
- línea "ahora" (`now`);
- nombre y color de cada serie (`series[i].name` / `.color`; también `'var(--gb-data-cat-N)'`) y en qué eje va (`series[i].yAxis`);
- barra de herramientas (`toolbar`), igual en los dos motores: restablecer zoom, descargas (PNG, SVG, CSV) y pantalla completa, más elementos propios del proyecto;
- tramas en los rellenos (`patterns`) para no depender del color;
- leyenda arriba, abajo o a un lado (`legend="bottom"`), con los valores bajo el cursor si se activa `legend-values` (con `:tooltip="false"`, en vez del tooltip);
- `tooltip`, `legend`, `zoom`, `height` y `animation`;
- coordenadas polares (`polar`), para rosas de vientos y otras barras alrededor de un círculo;
- un calendario de calor (`calendar`), con una casilla por día;
- `nativeOptions`, como vía de escape a las opciones propias del motor.

Colores, textos y formatos salen de los tokens y del idioma activo: claro/oscuro y español de España por defecto.

```vue
<GBChart
  :series="[{ id: 'q', name: 'Caudal', type: 'line', data: caudal }]"
  :y-axes="[{ id: 'q', label: 'Caudal', unit: 'm³/s' }]"
  :annotations="{ y: [{ value: 120, level: 'rojo', label: 'Umbral rojo' }] }"
  now
/>

<GBHydrographChart
  :discharge="{
    observed: [{ id: 'saih', name: 'Observado', values: caudal }],
    forecasts: [{ id: 'eps', name: 'EPS', values: mediana, percentiles }],
  }"
  :precipitation="{ observed: [{ id: 'saih', name: 'Lluvia', values: lluvia }] }"
  :thresholds="[{ value: 90, level: 'amarillo' }, { value: 130, level: 'naranja' }]"
/>
```

**Coordenadas polares.** Con `polar`, las categorías del eje X van alrededor del círculo (la primera arriba, en el sentido de las agujas del reloj) y el primer eje Y es el radio, como en una rosa de vientos. Solo se dibujan barras (las series con el mismo `stack` se apilan hacia fuera; sin él, cada una ocupa su parte del sector), en un único panel y sin zoom ni anotaciones. `polar: { centerLabel }` escribe un texto en el centro (cada `\n` empieza una línea) y deja un hueco para él (`hole`, en fracción del radio: 0,26 por defecto con texto). El tooltip, la leyenda, las tramas, la exportación, la tabla y el CSV son los mismos que en cartesianas. Los dos motores la dibujan igual: ECharts con su sistema polar y Chart.js con un plugin de la librería, a partir de la misma geometría.

```vue
<GBChart
  polar
  :x-axis="{ type: 'category' }"
  :y-axes="[{ id: 'frecuencia', unit: '%' }]"
  :series="[
    { id: 'flojo', name: '0–4 m/s', type: 'bar', stack: 'viento', data: [['N', 3], ['NE', 4] /* ... */] },
    { id: 'fuerte', name: '> 4 m/s', type: 'bar', stack: 'viento', data: [['N', 1], ['NE', 2] /* ... */] },
  ]"
/>
```

**Calendario de calor.** Con `calendar`, cada punto es un día y su casilla toma el color de su serie: para colorear por tramos de valor, una serie por tramo (`GBCalendarChart` lo hace por ti). Cada año es una fila, con las semanas en columnas, los días de la semana hacia abajo y una línea entre meses (`orient: 'vertical'` pone cada año en una columna, para pantallas estrechas; `'auto'`, el de por defecto, elige la que deja las casillas más grandes). `calendar: { startMonth: 10 }` empieza cada fila en octubre (años hidrológicos), y `firstDay` fija el primer día de la semana (por defecto, el del idioma: lunes en `es` y `en`, domingo en `en-US`). Un único panel, sin zoom ni anotaciones, y el tooltip, el de cada casilla. La leyenda (que oculta una serie), las tramas, la exportación, la tabla, el CSV y el teclado son los mismos que en el resto de gráficas. Los dos motores lo dibujan igual: ECharts con su calendario nativo y Chart.js con un plugin de la librería, a partir de la misma geometría.

```vue
<GBChart
  :calendar="{ startMonth: 10 }"
  :y-axes="[{ id: 'lluvia', label: 'Lluvia', unit: 'mm' }]"
  :series="[
    { id: 'debil', name: '0,1–5 mm', type: 'bar', color: 'var(--gb-data-seq-300)', data: [[new Date(2025, 9, 3), 2.4] /* ... */] },
    { id: 'fuerte', name: '≥ 5 mm', type: 'bar', color: 'var(--gb-data-seq-600)', data: [[new Date(2025, 9, 8), 12.5] /* ... */] },
  ]"
/>
```

**Forma de cada variable.** `discharge`, `inflow`, `outflow`, `volume`, `level` y `precipitation` tienen la misma forma (`HydroVariable`): una lista de **observados** y otra de **previsiones**, y cada serie lleva su `id`, su `name` y su `style`:

```ts
{
  observed: [
    { id: 'saih', name: 'SAIH', values: caudal, style: { color: '#2a78d6' } },
    { id: 'aforos', name: 'Aforos manuales', values: aforos, style: { color: '#6250d6', type: 'dotted' } },
  ],
  forecasts: [
    { id: 'harmonie', name: 'Harmonie', values: harmonie, style: { color: '#eb6834' } },
    { id: 'eps', name: 'EPS', values: mediana, percentiles, style: { type: 'dashdot' }, bandStyle: { 'p10-p90': { opacity: 0.1 } } },
  ],
  unit: 'm³/s',
}
```

Puede haber varios observados por variable (p. ej. la estación SAIH y los aforos manuales del mismo punto). El primero lleva el color de la variable y los siguientes, otros de la paleta: con varios, conviene darles `color`.

**Leyenda del hidrograma.** La precipitación va en su propia línea de la leyenda, con su título ("Precipitación", o su `label`), debajo de las series del caudal. Sus series se llaman "Precipitación · <nombre>" en el tooltip, la tabla y el CSV, así que una lluvia "Observado" no se confunde con el caudal "Observado" y cada una se oculta por separado. Con `legend-values`, los valores de la lluvia salen también en esa segunda línea.

**Embalses y otras magnitudes en la misma gráfica.** Además de `discharge`, el panel principal admite:

| Prop      | Qué es             | Eje                                  | Unidad por defecto            |
| --------- | ------------------ | ------------------------------------ | ----------------------------- |
| `inflow`  | Caudal de entrada  | el del caudal (compartido)           | `m³/s`                        |
| `outflow` | Caudal de salida   | el del caudal (compartido)           | `m³/s`                        |
| `volume`  | Volumen embalsado  | propio                               | `hm³`                         |
| `level`   | Nivel o cota       | propio                               | `m` (`unit: 'msnm'` para cotas) |

Todas son `HydroVariable` (observado y previsiones con percentiles, como `discharge`), y `discharge` es opcional: una gráfica de embalse puede llevar solo entrada, salida, volumen y nivel. Volumen y nivel colocan su eje en el lado con menos ejes, sin forzar el 0; cada variable tiene un color fijo (que no cambia al ocultar previsiones) y sus previsiones se llaman "Variable · Fuente". Los umbrales van al eje de su `variable`:

```vue
<GBHydrographChart
  :inflow="{
    observed: [{ id: 'saih', name: 'Entrada', values: entrada }],
    forecasts: [{ id: 'eps', name: 'EPS', values: entradaEps }],
  }"
  :outflow="{ observed: [{ id: 'saih', name: 'Salida', values: salida }] }"
  :volume="{ observed: [{ id: 'saih', name: 'Volumen', values: volumen }] }"
  :level="{ observed: [{ id: 'saih', name: 'Cota', values: cota }], unit: 'msnm' }"
  :thresholds="[
    { value: 826, level: 'amarillo', variable: 'volume', label: 'Resguardo' },
    { value: 649.9, level: 'rojo', variable: 'level', label: 'Cota máxima' },
  ]"
/>
```

**Estilo de cada serie.** Cada observado y cada previsión lleva su `style` (`HydroLineStyle`), con `color`, `width` (px) y `type`, que puede ser `'solid'` (continua), `'dashed'` (discontinua), `'dotted'` (puntos) o `'dashdot'` (punto y raya). Por defecto, el observado es continuo y las previsiones discontinuas, de 2 px. El color de una previsión tiñe también sus bandas de percentiles y sus barras de lluvia; en la precipitación (barras) solo cuenta el color.

```vue
<GBHydrographChart
  :discharge="{
    observed: [{ id: 'saih', name: 'Observado', values: caudal, style: { color: '#2a78d6', width: 3 } }],
    forecasts: [
      { id: 'harmonie', name: 'Harmonie', values: harmonie, style: { color: '#eb6834', type: 'dashed' } },
      { id: 'eps', name: 'EPS', values: eps, percentiles, style: { color: '#05a873', width: 2, type: 'dashdot' } },
    ],
  }"
/>
```

**Percentiles (bandas de incertidumbre).** Una previsión por conjuntos (p. ej. EPS) puede traer, además de su mediana en `values`, cuatro percentiles en `percentiles`. Se dibujan como dos bandas sombreadas debajo de la línea:

| Banda       | Entre                 | Qué indica                              | Opacidad por defecto |
| ----------- | --------------------- | --------------------------------------- | -------------------- |
| `'p10-p90'` | `p10` y `p90`         | el 80 % de los miembros (más ancha)     | 0,15                 |
| `'p25-p75'` | `p25` y `p75`         | el 50 % central (más estrecha y marcada) | 0,3                  |

- **Datos**: cada percentil es una serie `[instante, valor]` como `values`, y cada par (p10 con p90, p25 con p75) tiene que ir en los mismos instantes. Si falta uno del par, esa banda no se dibuja.
- **Cuáles se ven**: la prop `bands` (`['p10-p90', 'p25-p75']` por defecto; `[]` las oculta), que el botón "Percentiles" de la barra cambia con `v-model:bands`.
- **Aspecto**: `bandStyle` de la previsión, por banda (`HydroBandStyle`): `color` (por defecto, el de la línea de la previsión), `opacity`, `name` y `legend`.
- **Leyenda**: cada banda tiene su entrada ("EPS p10–p90"), con su color y su opacidad; al pulsarla se oculta. `legend: false` la quita de la leyenda.
- **Tooltip, tabla y CSV**: cada banda sale con su inferior y su superior.

```vue
<GBHydrographChart
  :discharge="{
    observed: [{ id: 'saih', name: 'Observado', values: caudal }],
    forecasts: [
      {
        id: 'eps',
        name: 'EPS',
        values: mediana,
        percentiles: { p10, p25, p75, p90 },
        style: { color: '#05a873', type: 'dashdot' },
        bandStyle: {
          'p10-p90': { opacity: 0.1, name: 'EPS (80 % de los miembros)' },
          'p25-p75': { color: '#047857', opacity: 0.35 },
        },
      },
    ],
  }"
/>
```

**Unidades.** Cada variable lleva su `unit`, que sale en el título del eje, el tooltip, la tabla y el CSV. La precipitación usa `mm` por defecto (acumulada en cada intervalo); para intensidad, `unit: 'mm/h'`. En un panel bajo, si el título completo ("Precipitación (mm/h)") no cabe, el eje muestra solo la unidad ("mm/h").

Con precipitación, caudal, volumen y nivel se llega a los 4 ejes Y que admite `GBChart`. Los ids de las series siguen el patrón `<variable>-observed-<id>`, `<variable>-<fuente>` y `<variable>-<fuente>-p10-p90` (para `seriesOverrides`), y los ejes son `'precipitation'`, `'discharge'`, `'volume'` y `'level'` (para `yAxisOverrides`).

### Precipitación: `GBPrecipitationChart`

Precipitación observada (telemetría, precipitación areal...) y prevista (WRF, ECMWF...) en el eje izquierdo, y el **acumulado** de cada serie que lo pida en el derecho (mm). Por defecto, el tooltip solo da la fecha y los valores van en la leyenda, con los acumulados en su propia línea.

**Para qué sirve.** ¿Cuánto ha llovido, con qué intensidad y cuánto más va a caer? Sigue un episodio de lluvia antes de que llegue al río: intensidades frente a umbrales de lluvia intensa, acumulados del episodio (observado y previsto en una sola curva) y el pluviómetro frente a la precipitación areal de la cuenca y varios modelos.

```vue
<GBPrecipitationChart
  v-model:show-cumulative="verAcumulados"
  toolbar
  :series="[
    { id: 'tr', name: 'P. TR', values: telemetria, input: 'intensity', intervalMinutes: 10, cumulative: true },
    { id: 'areal', name: 'P. Areal', values: areal },
    { id: 'wrf', name: 'WRF', kind: 'forecast', values: wrf, cumulative: { name: 'Acumulat', style: { color: '#14b554' } } },
  ]"
/>
```

**mm o mm/h: `input` y `rate`.** Cada serie dice cómo llegan sus valores y la gráfica qué muestra; la librería convierte en los dos sentidos:

| `input` de la serie | `rate` de la gráfica       | Qué se hace                                              |
| ------------------- | -------------------------- | -------------------------------------------------------- |
| `'depth'` (defecto) | `'intensity'` (defecto)    | mm del intervalo ÷ horas del intervalo → mm/h            |
| `'intensity'`       | `'depth'`                  | mm/h × horas del intervalo → mm                          |
| igual               | igual                      | se ordena y los negativos pasan a 0                      |

- `'depth'` son los mm caídos en el intervalo que **termina** en cada instante (lo habitual en SAIH y en las salidas de los modelos).
- La duración del intervalo es la distancia al punto anterior; el primer punto usa el intervalo típico de la serie (la mediana), así que no hay una caída falsa a 0 al principio. Con huecos, fija la duración con `intervalMinutes`.
- El acumulado se calcula siempre en mm, aunque la serie llegue en mm/h.
- Las conversiones se exportan como funciones puras: `toIntensity`, `toDepth`, `convertPrecipitation`, `toCumulative`, `cumulativeAt`, `intervalHours` y `sortByTime`.

**Acumulados** (`cumulative: true` o `PrecipitationCumulative`): uno por serie, del color de su serie (o el de su `style`), en el eje derecho.

- **La previsión continúa el observado**: arranca donde acaba el acumulado del primer observado que lo tenga, enlazada con su último punto (el total del episodio en una sola curva). `continueFrom: '<id>'` elige otra serie y `continueFrom: false` empieza en 0.
- `from` empieza a sumar en un instante; `name` y `style` los personalizan.
- Con `toolbar`, un botón muestra u oculta todos (`v-model:show-cumulative`); cada uno también se oculta desde la leyenda.

**Dibujo por defecto: un hietograma.** Columnas separadas, cada una del intervalo que termina en su instante y con su contorno, así que series con intervalos distintos (telemetría cada 10 min, previsión horaria o cada 3 h) mantienen cada una su ancho en vez de quedar como hilos. La separación es solo de dibujo: el tooltip, la tabla y el CSV llevan los datos reales.

**Intervalo común** (`interval`, en minutos; p. ej. `60`): el Δt de un hietograma clásico. Cada serie de intervalo igual o más fino suma sus mm a ese intervalo (alineado a la medianoche local) y todas sus columnas miden igual, así que en `rate="depth"` las alturas se comparan entre series. Las series más gruesas (una previsión cada 3 h con `interval: 60`) se quedan como están: repartir su lluvia sería inventar cómo cayó. El acumulado no cambia. También se exporta como función pura, `aggregateDepth`.

 Las observadas, casi opacas (0,85) y las previstas, semitransparentes (0,5), para que se vean las que se solapan; se cambia con `opacity`. Puede haber **varias observadas y varias previstas a la vez** (p. ej. pluviómetro y precipitación areal; WRF y ECMWF), y cada previsión continúa el acumulado observado. `display: 'line' | 'area'` las pasa a línea o área (la prevista en área, con **degradado**: `gradient`), con su `style`. Umbrales de intensidad o de acumulado con `thresholds` (`axis: 'rate' | 'cumulative'`).

**Selector de modelo** (como en los visores con WRF y ECMWF): un `select` propio de la barra; la gráfica no pide datos, el proyecto cambia la serie al recibir `toolbar-change`:

```vue
<GBPrecipitationChart
  :series="series"
  :toolbar="{ items: [{ type: 'select', id: 'modelo', label: 'Modelo', value: modelo, showCount: true,
    options: [{ value: 'WRF', label: 'WRF (3 días)' }, { value: 'ECMWF', label: 'ECMWF (7 días)' }] }] }"
  @toolbar-change="({ value }) => (modelo = value)"
/>
```

### Embalse: `GBReservoirChart`

El volumen del año hidrológico en curso frente a la banda mínimo–máximo y la media de los años anteriores, con la capacidad como línea. El histórico va en gris de contexto y el año actual, en la línea más marcada.

**Para qué sirve.** ¿Cómo está el embalse comparado con otros años en esta misma fecha? Es la gráfica de la reserva de agua de organismos de cuenca y juntas de explotación, de los indicadores de escasez y sequía, y del «estamos al X % frente al Y % de media» de los boletines.

```vue
<GBReservoirChart :capacity="835" :history="volumenes" previous-year />
```

- **Datos** (en hm³, puntos `[fecha, valor]`):
  - `history`: una serie larga de varios años, diaria o semanal. De ella salen la banda y la media (sin el año que se dibuja), el año anterior y, si falta `current`, el actual.
  - `current`: los volúmenes del año que se dibuja, si llegan aparte.
  - `statistics`: el mínimo, el máximo y la media por día del año (`{ month, day, min, max, mean }`), si ya los da el servidor. Mandan sobre `history`.
- **Año**: el año hidrológico empieza en octubre (`year-start` cambia el mes) y se nombra "2025-26". Por defecto se dibuja el de la última lectura; `year` elige otro (el año en que empieza). `statistics-years` (`{ from, to }`) acota los años de la banda, p. ej. una normal de 30 años.
- **Unidad**: `display="volume"` (hm³) o `"percent"` (% de la capacidad, para comparar embalses de tamaños distintos). La leyenda da siempre el último volumen y su llenado: "2025-26: 319,6 hm³ (38 %)".
- **Año anterior** (`previous-year`): una línea fina con los volúmenes del año pasado sobre las fechas de este. `true` lo saca de `history`; o se pasan sus puntos.
- **Funciones puras**: `reservoirStatistics` calcula la banda y la media como la gráfica: pasa la serie a diaria (la media de cada día, interpolando las lecturas semanales, sin rellenar huecos de más de un mes) y compara cada día con el mismo día de los demás años. También `hydroYearOf`, `hydroYearLabel`, `hydroYearPoints`, `placeStatistics`, `shiftYears` y `statisticsYears`.
- Las series generadas son `'range'`, `'mean'`, `'previous'` y `'current'` (para `series-overrides`), y el eje, `'volume'`. Todo sale en el CSV, la tabla accesible y la descripción, y la banda admite trama con `patterns`.

### Estacional: `GBSeasonalChart`

El año hidrológico en curso frente a bandas de percentiles y la mediana de los años anteriores, día a día: ¿va el caudal, el nivel o la nieve por encima o por debajo de lo normal? El histórico va en gris de contexto, con las bandas anchas más claras, y el año actual, en la línea más marcada.

**Para qué sirve.** ¿Va este año por encima o por debajo de lo normal para la época? Sitúa el valor de hoy dentro de la climatología del día: seguimiento de la sequía hidrológica («el caudal está en el percentil 25 para la época»), nieve, acuíferos o temperatura.

```vue
<GBSeasonalChart :history="caudales" log-scale previous-year />
```

- **Variable**: `variable` da el título del eje y la unidad: `'flow'` (m³/s, la de por defecto), `'level'` (m), `'volume'` (hm³), `'snow'` (equivalente en agua de nieve, mm) o `'precipitation'` (mm). Para cualquier otra, `label` y `unit`.
- **Bandas** (`bands`): pares de percentiles, `[[10, 90], [25, 75]]` por defecto; 0 es el mínimo y 100 el máximo (`[[0, 100]]` es el mínimo–máximo). `median` (activada por defecto) añade la mediana como línea discontinua.
- **Escala logarítmica** (`log-scale`): del estiaje a una avenida hay varios órdenes de magnitud. Los valores ≤ 0 no se dibujan.
- **Datos, año y año anterior**: como en `GBReservoirChart`: `history` (diaria o semanal; varias lecturas de un día cuentan como su media), `current`, `statistics` (`{ month, day, percentiles: { 10: 2.1, 50: 4.8, 90: 12.3 } }`, con los percentiles de `bands` y, con `median`, el 50), `year`, `year-start`, `statistics-years` y `previous-year`.
- **Funciones puras**: `seasonalStatistics` calcula los percentiles por día del año como la gráfica, y `percentile` interpola como NumPy por defecto (tipo 7). `dailyValuesByDay` da los valores de cada día tal cual, para otras estadísticas.
- Las series generadas son una por banda (`'band-10-90'`, `'band-25-75'`...), `'median'`, `'previous'` y `'current'` (para `series-overrides`), y el eje, `'value'`. Todo sale en el CSV, la tabla accesible y la descripción, y las bandas admiten trama con `patterns`.

### Climograma: `GBClimogramChart`

La precipitación de cada mes en barras (eje izquierdo) y la temperatura media en línea (eje derecho), con la banda de las medias de máximas y mínimas si los meses las traen.

```vue
<GBClimogramChart :months="normales" gaussen />
```

- **Datos** (`months`): los 12 meses ya calculados, una normal climatológica: `{ month, precipitation, temperature, temperatureMax?, temperatureMin? }` en mm y °C. Un mes que falte deja un hueco. Con los doce, la leyenda da el total anual y la temperatura media.
- **Escala de Gaussen** (`gaussen`): el eje de precipitación vale el doble que el de temperatura (10 °C a la altura de 20 mm), con las marcas de los dos ejes alineadas, y se sombrean los meses secos, en los que la precipitación queda por debajo de la curva de temperatura (P < 2T).
- **Primer mes** (`year-start`): enero por defecto; con 10 empieza en octubre, el año hidrológico.
- **Función pura**: `climateNormals({ precipitation, temperature, temperatureMax?, temperatureMin? }, { from, to })` calcula los 12 meses desde series diarias: la media en los años de la precipitación total y de la temperatura media de cada mes. Un mes de un año solo cuenta si está completo: sin ningún día sin dato en la precipitación y con 10 días sin dato como mucho en la temperatura (regla de la OMM).
- Las series generadas son `'precipitation'`, `'temperature'`, `'temperature-range'` y `'dry'` (para `series-overrides`), y los ejes, `'precipitation'` y `'temperature'`. Todo sale en el CSV, la tabla accesible y la descripción, y las barras y las bandas admiten trama con `patterns`.

### Anomalía: `GBAnomalyChart`

Cada periodo (mes o año) como una barra que sube o baja desde la normal, en color cálido o frío según el signo, con media móvil opcional.

**Para qué sirve.** ¿Cuánto se separa cada mes o cada año de su normal? Es la gráfica de los balances climáticos mensuales y anuales («noviembre, un 90 % más seco de lo normal») y, con una media móvil, de tendencias como el calentamiento o una racha seca.

```vue
<GBAnomalyChart :values="temperaturasAnuales" :normal="15.2" :running-mean="10" />
```

- **Datos**: `values` (`[fecha, valor]` de cada mes o año) y `normal`, un valor (p. ej. la media de 1991-2020) o 12 valores mensuales de enero a diciembre. O las anomalías ya calculadas en `anomalies`, que mandan.
- **Modo** (`mode`): `'difference'` (valor menos normal, en la unidad de la variable; por defecto) o `'percent'` (esa diferencia en % de la normal: +20 % es un 20 % por encima).
- **Variable** (`variable`): `'temperature'` (°C, la de por defecto; por encima de la normal, en rojo), `'precipitation'` (mm) o `'flow'` (m³/s), las dos con lo de por encima en azul (más húmedo). Para cualquier otra, `label`, `unit` y `polarity` (`'warm-positive'` o `'cool-positive'`).
- **Media móvil** (`running-mean`): cuántos periodos entran en cada media (los últimos hasta cada punto), en línea sobre las barras.
- Las fechas se escriben como años en una serie anual y como meses en una mensual, también en el tooltip. Una línea marca la normal en el cero.
- **Funciones puras**: `anomalies(values, normal, mode)` y `runningMean(points, window)`.
- Las series generadas son `'above'`, `'below'` y `'running-mean'` (para `series-overrides`), y el eje, `'anomaly'`. Todo sale en el CSV, la tabla accesible y la descripción, y las barras admiten trama con `patterns`.

### Caudales clasificados: `GBFlowDurationChart`

Para cada % del tiempo, el caudal que se supera durante ese tiempo, con los caudales característicos marcados y otras curvas para comparar.

**Para qué sirve.** ¿Qué caudal se puede esperar durante qué parte del tiempo? Resume el régimen de un río en una curva: caudales ecológicos y concesiones (Q90, Q95), el caudal de diseño de una central hidroeléctrica y la comparación de periodos (antes y después de una presa), años secos y húmedos o estaciones.

```vue
<GBFlowDurationChart
  :values="caudalesDiarios"
  :compare="[{ id: 'seco', name: '2023', values: caudales2023 }]"
/>
```

- **Datos**: `values`, una serie de caudales (`[fecha, m³/s]`). Cada valor pesa lo mismo, así que conviene una serie regular, como la media diaria; los nulos no cuentan. La curva va del 0 al 100 % del tiempo, con pasos más finos en los extremos.
- **Comparar** (`compare`): otras curvas (`{ id, name?, values, color? }`): otro periodo, un año seco, otra estación. Cada una toma el siguiente color de la paleta categórica. Una curva sin `name` se llama por los años que abarca ("2023", "1991–2020").
- **Caudales característicos** (`quantiles`): `[10, 50, 90]` por defecto, como % del tiempo en que se supera cada uno (Q10 es un caudal alto; Q90, uno de estiaje). Se marcan sobre la curva principal con un punto y una línea vertical con su valor ("Q90: 1,2 m³/s"); `[]` no marca ninguno.
- **Eje de caudal**: logarítmico por defecto, para leer a la vez las avenidas y el estiaje; `:log-scale="false"` lo pasa a lineal. Los caudales ≤ 0 no se dibujan en el eje logarítmico. `label` y `unit` (`'m³/s'` por defecto) para otras variables.
- **Funciones puras**: `flowDurationCurve(values)` (los puntos `[% del tiempo, caudal]`) y `flowQuantile(values, p)`.
- Las series generadas son `'curve'`, `'compare-<id>'` y `'quantiles'` (para `series-overrides`), y el eje, `'flow'`. Todo sale en el CSV, la tabla accesible y la descripción.
- `GBChart` gana `x-axis.unit` para los ejes X numéricos: formatea las marcas, el tooltip y la tabla con `formatUnit` ("50 %") y va en la cabecera del CSV.

### Curva de gasto: `GBRatingCurveChart`

El caudal en X y el nivel en Y, con las curvas de gasto de una estación, su vigencia y los aforos.

```vue
<GBRatingCurveChart :curves="curvas" :gaugings="aforos" :current="1.32" :tolerance="10" />
```

- **Curvas** (`curves`): cada una con sus tramos `{ a, h0, b, from?, to? }` (Q = a·(h − h0)^b entre los niveles `from` y `to`, la forma habitual de los organismos de cuenca) y su vigencia (`validFrom`, incluida; `validTo`, excluida). La más reciente (o `active-curve`) va continua y más gruesa; las demás, discontinuas. Una curva sin `name` se llama por su vigencia ("Desde mar 2021").
- **Aforos** (`gaugings`): `{ date, level, discharge }`. Cada uno toma el color de la curva vigente en su fecha, y el tooltip da su desvío respecto a ella ("desvío +4,2 %"). Los de fuera de toda vigencia, en gris.
- **Tolerancia** (`tolerance`): una banda de ±N % del caudal alrededor de la curva resaltada (hasta 90), para ver qué aforos se salen.
- **Nivel actual** (`current`): un punto sobre la curva resaltada y una línea con el nivel y su caudal ("Ahora: 1,32 m · 18,4 m³/s").
- **Ejes**: lineales por defecto; `log-scale` pone los dos en logarítmica (cada tramo se acerca a una recta), con las curvas desde una décima del menor caudal aforado. `discharge-unit`/`discharge-label` y `level-unit`/`level-label` para otras unidades. El tooltip muestra por defecto el elemento señalado (`{ mode: 'item' }`).
- **Funciones puras**: `ratingDischarge(segments, level)`, `ratingLevel(segments, discharge)`, `gaugingDeviation(gauging, segments)`, `curveAt(curves, date)` y `fitRatingCurve(gaugings, { h0? })`, que ajusta un tramo por mínimos cuadrados en logaritmos (buscando h0 si no se da).
- Las series generadas son `'curve-<id>'`, `'gaugings-<id>'`, `'gaugings-other'`, `'tolerance'` y `'current'` (para `series-overrides`), y el eje Y, `'level'`. Todo sale en el CSV, la tabla accesible y la descripción, y la banda admite trama con `patterns`.
- `GBChart` gana `x-axis.scale: 'log'` para los ejes X numéricos y `notes` en una serie: un texto por punto que el tooltip añade tras su valor. En Chart.js, un tooltip de modo item muestra ya el punto señalado aunque el cursor no esté justo en su X.

### Rosa de vientos: `GBWindRoseChart`

En cada rumbo (N, NNE…; el norte arriba), una barra con el % del tiempo en que el viento viene de ahí, repartida en clases de velocidad apiladas hacia fuera, y el % de calmas en el centro. Es `GBChart` en coordenadas polares (`polar`), así que funciona con los dos motores.

```vue
<GBWindRoseChart :observations="viento" />
<GBWindRoseChart :observations="viento" :sectors="8" unit="km/h" :speed-classes="[0, 10, 20, 40]" />
```

- **Datos**: `observations`, `{ direction, speed }` (la dirección de procedencia en grados desde el norte y la velocidad en `unit`), de las que se calcula la rosa; o `table`, la rosa ya calculada (`{ frequencies, calm? }`: % de cada clase en filas y de cada rumbo en columnas, desde el norte en sentido horario), que manda sobre las observaciones y cuyas columnas fijan los rumbos.
- **Rumbos** (`sectors`): 16 por defecto, u 8. En inglés, O es W (WNW, WSW…).
- **Clases de velocidad** (`speed-classes`): el límite inferior de cada una; la última no tiene tope ("10 m/s o más"). Por defecto 0, 2, 4, 6, 8 y 10 m/s, o 0, 10… 50 km/h con `unit="km/h"`. Cada clase toma un paso de la paleta secuencial: más oscura, más velocidad.
- **Calmas** (`calm`): por debajo de esta velocidad (0,5 m/s o 2 km/h por defecto) el viento no cuenta en ningún rumbo. Su % va en el centro, la tabla de datos, el CSV y la descripción.
- **Escala**: anillos de paso redondo (5, 10, 15… %). Para comparar varias rosas con la misma escala, `:y-axis-overrides="{ frequency: { max: 20 } }"`.
- **Funciones puras**: `windRoseTable(observations, { sectors, speedClasses, calm })`, que devuelve `{ frequencies, calm, count }`, además de `windSector(direction, sectors)` y `speedClassIndex(speed, classes)`.
- Las series generadas son `'class-<i>'`, una por clase desde la 0 (para `series-overrides`), y el eje es `'frequency'`. `x-click` y `point-click` dan en `x` el nombre del rumbo.
- `GBChart` gana `polar.center` (`{ label, value }`): un valor en el centro que se escribe en el hueco con el formato del primer eje Y y sale en la tabla de datos, el CSV y la descripción. Los anillos polares tienen ahora paso redondo, y una línea fina separa los sectores apilados. `var(--gb-data-seq-N)` (N de 100 a 700, de 50 en 50) ya vale como color de serie.

### Calendario de calor: `GBCalendarChart`

Un año por fila (o por columna), con las semanas en columnas y una casilla por día del color de su clase. Es `GBChart` con `calendar`: funciona con los dos motores.

```vue
<GBCalendarChart :values="lluvia" unit="mm" :start-month="10" />
<GBCalendarChart :values="lluvia" unit="mm" :thresholds="[1, 10, 30]" />
<GBCalendarChart
  :values="caudal"
  aggregate="max"
  unit="m³/s"
  :classes="[{ from: 0, level: 'normal' }, { from: 120, level: 'amarillo' }, { from: 250, level: 'rojo' }]"
/>
```

- **Datos**: `values`, puntos `[instante, valor]`. Si hay varios en un día (datos horarios o diezminutales), `aggregate` los junta: `'sum'` (por defecto, para la lluvia), `'mean'`, `'max'` o `'min'`. Los días son días naturales en hora local, y `null` no cuenta.
- **Clases por umbrales**: `thresholds` son los límites entre clases (`[1, 10]` da "Menos de 1", "1 – 10" y "10 o más"). Por defecto, umbrales redondos (1, 2 o 5 por una potencia de 10) sacados de los cuantiles de los valores positivos, para que cada clase tenga días aunque los datos estén sesgados, como la lluvia. Cada clase toma un paso de la paleta secuencial: más oscura, más valor.
- **Clases con nombre y color propios**: `classes`, `{ from, level?, name?, color? }`, cada una desde `from` hasta la siguiente (la primera recoge también lo que quede por debajo). `level` le da el nombre y el color de un nivel de aviso (`var(--gb-alert-<nivel>)`). Mandan sobre `thresholds`.
- **Calendario**: `start-month` (1 por defecto; 10 para años hidrológicos), `first-day` (por defecto, el del idioma) y `orient` (`'auto'`, `'horizontal'` o `'vertical'`), como en el `calendar` de `GBChart`.
- **Funciones puras**: `dailyValues(values, aggregate)`, `calendarThresholds(values, count?)` y `roundThreshold(value)`, además de `buildCalendar`.
- Las series generadas son `'class-<i>'`, una por clase desde la 0 (para `series-overrides`), y el eje es `'value'`. Todos los días salen en el CSV y en la tabla accesible, y las casillas admiten `pattern` con `patterns`. `x-click` y `point-click` dan el día en `x`.
- `GBChart` resuelve ahora `var(--gb-alert-<nivel>)` (y sus variantes `-text` y `-strong`) como color de serie, en claro y en oscuro.

### Props, eventos y métodos

Las dos gráficas comparten nombres, tipos y valores por defecto: `GBHydrographChart` es una configuración de `GBChart`, y todo lo que no es propio del hidrograma se le pasa tal cual.

| Prop                         | `GBChart`                     | `GBHydrographChart`        | Para qué                                                    |
| ---------------------------- | ----------------------------- | -------------------------- | ----------------------------------------------------------- |
| `chart-library`              | `'echarts'`                   | `'echarts'`                | Motor: `'echarts'` o `'chartjs'`            |
| `series` / `discharge`, `precipitation` | obligatoria        | `discharge` obligatoria    | Datos                                                       |
| `x-axis`                     | `{ type: 'time' }`            | siempre temporal           | Título, formato de fechas y límites del eje X               |
| `y-axes` / `extra-y-axes`    | un eje automático             | los del hidrograma         | De 1 a 4 ejes Y                                             |
| `annotations`                | —                             | —                          | Umbrales e intervalos (en el hidrograma, además de `thresholds`) |
| `now`                        | `false`                       | **`true`**                 | Línea "Ahora" (`true` = la hora actual, o una fecha)        |
| `current-time`               | —                             | —                          | Línea del instante seleccionado (`v-model:current-time`)    |
| `sync-group`                 | —                             | —                          | Comparte cursor, tooltip y zoom con otras gráficas          |
| `tooltip`                    | `true`                        | `true`                     | Tooltip: `true` (fecha y valores), `'time'` (solo la fecha), `false` o `{ mode: 'shared' \| 'item', content: 'values' \| 'time' }` |
| `legend`, `legend-values`    | automática, `false`           | automática, `false`        | Leyenda y valores bajo el cursor                            |
| `zoom`                       | `false`                       | `false`                    | Zoom horizontal (y barra en ECharts)                        |
| `toolbar`, `file-name`       | solo "Restablecer zoom" con zoom, `'grafica'` | igual      | descargas, pantalla completa, elementos propios y, en el hidrograma, sus acciones |
| `patterns`                   | `false`                       | `false`                    | Tramas para daltonismo                                      |
| `aria-label`, `description`  | generadas                     | generadas                  | Nombre y descripción accesibles                             |
| `data-table`                 | `true`                        | `true`                     | Tabla oculta para lectores de pantalla                      |
| `height`                     | `320`                         | **`420`** (dos paneles)    | Alto en px o CSS                                            |
| `animation`, `loading`, `empty-text`, `error`, `theme`, `native-options` | iguales | iguales | Estados, tema y vía de escape al motor               |

**Eventos** (los mismos en las dos): `point-click` `{ seriesId, x, y }`, `x-click` `{ x }`, `time-select` `{ time }`, `update:current-time`, `range-change` `{ start, end }` y `ready` `{ library, instance }`.

**Métodos** (con `ref`, tipo `ChartExposed`, los mismos en las dos): `exportImage(format?)`, `exportData(options?)`, `download(format)`, `toggleFullscreen()`, `resetZoom()`, `getInstance()` y `refresh()`.

### Rendimiento

Probado con **5 series de 100 000 puntos** (`npm run perf:charts`):

| 5 × 100 000 puntos       | ECharts | Chart.js |
| ------------------------ | ------: | -------: |
| Montar y primer dibujo   |  0,9 s  |   0,9 s  |
| Mover el cursor (paso)   |  33 ms  |   33 ms  |
| Exportar CSV (5 MB)      |  1,1 s  |   1,4 s  |

Para series grandes, pasa los datos en un `shallowRef`: con `ref`, montar tarda el doble.

### Sparkline: `GBSparkline`

Una serie pequeña sin ejes, para tablas, tarjetas y fichas. Es **SVG puro, sin motor de gráficas**: cabe en cada fila de una tabla larga y no necesita ni ECharts ni Chart.js.

```vue
<GBSparkline :values="caudales24h" :format="(v) => formatUnit(v, 'm³/s')" area />
```

- `values` es `(number | null)[]`: un `null` corta la línea.
- `min` y `max` fijan la escala, para comparar varias series (por defecto, cada serie usa la suya).
- `width` y `height` (96 × 24 px), `color` (`--gb-data-cat-1` por defecto), `area` y `showLast` (un punto en el último valor).
- Para lectores de pantalla es una imagen con un resumen traducido: último valor, mínimo, máximo y tendencia ("al alza", "a la baja" o "estable"). `format` da formato a sus valores, y `label` lo sustituye.
- Sin `theme`, sigue el esquema de color de lo que lo rodea (la tabla, la tarjeta), como `GBChart`.
- Se exportan también las funciones puras `sparklineGeometry` y `sparklineTrend`.

### Barra de herramientas

Con `toolbar`, la gráfica muestra a la derecha, como iconos con su nombre accesible y tooltip:
- "Restablecer zoom" (si hay `zoom`);
- un menú "Descargar" con PNG, SVG y CSV;
- pantalla completa.

Un objeto elige cuáles: `:toolbar="{ svg: false, fullscreen: false }"`. Con `downloadMenu: false`, las descargas son un botón por formato. Los archivos se llaman como diga `file-name` (por defecto, `grafica`).

**Elementos propios** (`toolbar.items`), a la izquierda, para lo que cada visor necesite. Son controlados: la barra emite `toolbar-action` y `toolbar-change`, y el proyecto actualiza su estado y los items.

| `type`   | Qué es                                                                 | Evento                                   |
| -------- | ---------------------------------------------------------------------- | ---------------------------------------- |
| `button` | Botón (solo icono si lleva `icon`); con `pressed`, interruptor          | `toolbar-action` `{ id }`                |
| `select` | Menú de casillas (`multiple`, con `selectAll` y `showCount`) o de radios | `toolbar-change` `{ id, value }`         |
| `menu`   | Menú de acciones; las opciones con `pressed` se ven marcadas            | `toolbar-action` `{ id, itemId }`        |
| `chip`   | Etiqueta (p. ej. la fecha de la simulación), `tone: 'primary'` la destaca | —                                      |
| `info`   | Datos destacados: pares etiqueta / valor con unidad, con el formato del idioma | —                                 |

Todo elemento admite `disabled` y `disabledReason` (el tooltip que explica por qué). Para lo que no encaje, los slots `#toolbar-start` y `#toolbar-end`.

```vue
<GBHydrographChart
  :discharge="caudal"
  :toolbar="{
    items: [
      { type: 'chip', id: 'simulacion', label: '20 oct, 06:00', tone: 'primary' },
      { type: 'select', id: 'lluvia', label: 'Lluvia', icon: mdiCloudOutline, value: lluvia, showCount: true,
        options: [{ value: 'harmonie', label: 'Harmonie' }, { value: 'eps', label: 'EPS' }] },
    ],
  }"
  @toolbar-change="({ id, value }) => id === 'lluvia' && (lluvia = value)"
/>
```

**Acciones propias del hidrograma.** Con `toolbar`, `GBHydrographChart` añade tres, que solo aparecen si tienen sentido con los datos y se desactivan una a una (`focusThreshold`, `forecastSelector` y `bandsToggle`, a `false`):
- **Enfocar umbral**: cada pulsación deja solo un umbral, de menor a mayor, y el eje se ajusta a los datos y a ese umbral. Tras el último, vuelve a todos (evento `threshold-focus`).
- **Previsiones**: casillas para elegir las fuentes que se ven, en los dos paneles (`v-model:visible-forecasts`). Ocultar una no cambia el color de las demás.
- **Percentiles**: muestra u oculta las bandas (`v-model:bands`).

Funcionan sin escribir nada; con `v-model`, el proyecto conoce y controla su estado. El ejemplo completo está en el playground, en "GBHydrographChart: barra a medida".

### Exportar

Las descargas de la barra también se pueden hacer desde fuera, con una `ref` (tipo `ChartExposed`). Sirve igual para `GBChart` y para `GBHydrographChart`:

```ts
const chart = ref<ChartExposed>()
const png = await chart.value!.exportImage() // data URL; también 'svg'
const csv = chart.value!.exportData() // texto CSV
await chart.value!.download('csv') // descarga el archivo
await chart.value!.toggleFullscreen()
```

- Las imágenes llevan la leyenda encima y respetan las series ocultas desde ella. El SVG es vectorial en ECharts. Chart.js solo dibuja en canvas, así que su SVG contiene la imagen de cada panel.
- El CSV trae todas las series: una columna por serie, o dos en las bandas (inferior y superior), con la unidad en la cabecera. Usa los separadores del idioma, para que Excel lo abra con doble clic: en español, `;` entre columnas y coma decimal.
  - Las fechas van en hora local, como `2026-10-18 06:00`.
  - Al descargarlo se añade el BOM UTF-8, para que Excel no estropee las tildes ni `m³/s`.
  - Un texto que empiece por `=`, `+`, `-` o `@` se escapa, para que Excel no lo ejecute como fórmula.
  - `exportData({ separator, decimalSeparator })` cambia los separadores.

### Accesibilidad

Sin configurar nada:

- **Nombre y descripción generados**. El nombre recoge el tipo y las series: "Gráfica de líneas y barras: Caudal, Lluvia". La descripción da el rango del eje X, el mínimo y el máximo de cada serie (con el instante del máximo) y los umbrales con nombre. `aria-label` y `description` los sustituyen.
- **Teclado**. El área de datos recibe el foco con Tab:
  - Las flechas ← → recorren los valores, Re Pág / Av Pág saltan de 10 en 10 e Inicio / Fin van al primero y al último.
  - Intro elige ese instante (emite `time-select`, como un clic) y Esc quita el cursor.
  - Cada paso se anuncia al lector de pantalla ("18/10/2026, 06:00: Caudal 69,2 m³/s, Lluvia 0,8 mm") y mueve también el cursor de las gráficas de su `sync-group`.
- **Tabla de datos alternativa**: oculta a la vista, pero accesible a los lectores de pantalla. Con más de 500 filas se recorta (el CSV las lleva todas). Se desactiva con `:data-table="false"`.
- **Grupos en la leyenda** (`legendGroup` en cada serie): las series de un grupo van en su propia línea, con el nombre del grupo como título; las que no tienen grupo, primero. `legendLabel` es el texto en la leyenda si debe ser más corto que `name` (el nombre completo se sigue anunciando y sale en el tooltip y el CSV).
- **Áreas en columnas** (`columns` en una serie `area`): un hietograma; cada valor, una columna separada del intervalo que termina en su punto (`gap`: hueco entre columnas; `width`: ancho fijo). Solo cambia el dibujo: el tooltip, la leyenda, la tabla y el CSV siguen con los puntos reales.
- **Áreas con degradado** (`gradient` en una serie `area`): de la opacidad `from` junto a la línea a `to` en la base (por defecto 0,5 → 0,05), igual en los dos motores; con `patterns`, manda la trama.
- **Tooltip con solo la fecha** (`tooltip="time"`): útil con `legend-values`, que ya muestra los valores en la leyenda.
- **Tramas para daltonismo** (`patterns`, opcional): cada relleno (barras, áreas y bandas) lleva una trama distinta además del color, y la misma trama aparece en la leyenda y en las imágenes exportadas. Las líneas se distinguen por la leyenda y por `lineStyle` (`'solid'`, `'dashed'`, `'dotted'` o `'dashdot'`). Con barras muy estrechas (p. ej. lluvia horaria de varios días) la trama apenas se ve: ahí ayuda más el zoom.

El contraste se comprueba en los dos temas: las tramas, contra su relleno (`patterns.spec.ts`), y los textos de la barra, contra la superficie y el fondo de los botones al pasar el ratón (`tokens.spec.ts`).

### Enlazar gráficas, mapa y controles de tiempo

Las gráficas temporales se integran con el resto de la librería con tres piezas:

- **`current-time`**: dibuja una línea vertical en ese instante. Al hacer clic en la gráfica se emite **`time-select`** (`{ time: Date }`) y `update:current-time`, así que admite `v-model:current-time`.
- **`sync-group`**: las gráficas con el mismo nombre de grupo comparten cursor, tooltip y zoom, aunque usen motores distintos. Vale para varias `GBChart` o `GBHydrographChart` sueltas en un panel.
- **`nearestTimeIndex(timeline, time)`** (en el paquete raíz): convierte una fecha en el índice del instante más cercano. `GBMapTimeControls` trabaja con índices y las gráficas con fechas.

El patrón completo: al seleccionar una feature del mapa se muestra su serie, y la gráfica y el slider de tiempo van a la par.

```vue
<script setup lang="ts">
import { computed, ref } from 'vue'
import { nearestTimeIndex } from '@pedrocalasblasco/geoblocks'
import { GBMap, GBMapTimeControls, type FeatureSelectedEvent } from '@pedrocalasblasco/geoblocks/map'
import { GBChart } from '@pedrocalasblasco/geoblocks/charts'

const timeline: Date[] = /* instantes de la capa temporal */ []
const index = ref(0)
const playing = ref(false)
const selected = ref<FeatureSelectedEvent | null>(null)
const currentTime = computed(() => timeline[index.value])

/** Clic en la gráfica: mover el slider al instante más cercano. */
const onTimeSelect = ({ time }: { time: Date }) => (index.value = nearestTimeIndex(timeline, time))
</script>

<template>
  <GBMap :layers="layers" @feature-selected="selected = $event">
    <GBMapTimeControls
      :timeline="timeline"
      v-model:current-time-index="index"
      v-model:is-playing="playing"
    />
  </GBMap>

  <template v-if="selected">
    <GBChart
      :series="[{ id: 'q', name: 'Caudal', type: 'line', data: caudalDe(selected) }]"
      :current-time="currentTime"
      sync-group="estacion"
      @time-select="onTimeSelect"
    />
    <GBChart
      :series="[{ id: 'p', name: 'Precipitación', type: 'bar', data: lluviaDe(selected) }]"
      :current-time="currentTime"
      sync-group="estacion"
      @time-select="onTimeSelect"
    />
  </template>
</template>
```

Para verlo funcionando, abre el compositor del playground (`#composer`). Activa la capa GeoJSON de ejemplo, coloca unos "Controles de tiempo" y pulsa una feature.

## Layout (`@pedrocalasblasco/geoblocks/layout`)

**`GBAppShell`** da la estructura de los visores de mapa: el contenido principal (el mapa) ocupa todo, con una **barra corporativa** arriba, una **barra de iconos** a la izquierda que abre el **panel de cada sección**, un **panel de detalle** que entra por la derecha y un **panel inferior** que sube bajo el mapa. Abre y cierra igual que los visores SAIH:

- **Panel de sección** (escritorio): junto a la barra de iconos, de 320 px, y **empuja** el mapa (no lo tapa; `GBMap` se reajusta solo). Con `drawer-mode="overlay"` entra **encima** del mapa, que no se mueve ni cambia de tamaño (útil si el reajuste molesta, p. ej. con capas pesadas o animaciones en curso); el panel lleva sombra y los controles del mapa que queden debajo se tapan mientras está abierto. Pulsar la sección abierta lo cierra; pulsar otra lo cierra y lo **vuelve a abrir con la nueva a los 280 ms** (`switch-delay`).
- **Detalle**: entra por la derecha y tapa el mapa **desde el borde de los menús**; si el panel de sección se abre o se cierra, se ajusta sin cerrarse. Siempre tiene botón de cerrar (`detail-close-button`), y por ahora su contenido es un slot vacío.
  - **Ancho**: por defecto lo tapa todo. Con `v-model:detail-width` (px) se pega a la derecha y el mapa se ve a su izquierda.
  - **Redimensionable** (`detail-resizable`): un asa en su borde izquierdo cambia el ancho arrastrando o con las flechas (Mayús, en pasos mayores); Fin lo lleva al mínimo (`detail-min-width`, 320 px) y doble clic o Inicio lo vuelve a ocupar todo. Funciona sin `v-model:detail-width`; enlázalo si quieres guardar el ancho del usuario.
  - En móvil siempre ocupa toda la pantalla.
- **Panel inferior** (`v-model:bottom-open`): sube desde abajo del contenido principal con el slot `#bottom`. Es el sitio habitual de una tabla de atributos, una serie temporal larga o un perfil.
  - Por defecto **empuja** el mapa, que se encoge y se reajusta. Con `bottom-mode="overlay"` lo tapa.
  - **Altura**: por defecto, el 40 % del contenido. `v-model:bottom-height` (px) la fija, y `bottom-resizable` añade un asa en su borde superior. El asa se arrastra o se mueve con las flechas: Inicio vuelve a la altura por defecto y Fin lleva al mínimo (`bottom-min-height`, 120 px). Nunca pasa de `bottom-max-height` (`'70%'` por defecto, o un número de px).
  - **Plegado**: solo se ve su cabecera, como una pestaña en el borde (`v-model:bottom-collapsed`, o con su botón). El slot `#bottom-header` cambia el título por pestañas o acciones propias. Los dos slots reciben `collapsed` y `close`.
  - **Ancho**: con `bottom-span="main"` (por defecto) llega hasta el detalle si este tiene ancho fijo, y el detalle sigue a toda altura. Con `bottom-span="full"` ocupa todo el ancho y el detalle se acorta por encima.
  - Escape con el foco dentro lo cierra.
  - En móvil sube como las secciones (ver abajo).
- **Móvil** (por debajo de `breakpoint`, 960 px, medido sobre el propio layout y no sobre la ventana):
  - la barra va abajo, al alcance del pulgar, respetando la zona segura del iPhone;
  - su botón ☰ despliega las secciones encima de ella;
  - cada sección sube desde abajo, al 60 % de alto, con un asa para ampliarla a pantalla completa;
  - el panel inferior sube por el mismo sitio, con su título (o `#bottom-header`) y su botón de cerrar, pero no se pliega. Gana el último que se abre: abrir una sección cierra el panel inferior (`update:bottomOpen` con `false`) y abrir el panel inferior cierra la sección (`update:activeSection` con `null`);
  - el detalle ocupa toda la pantalla;
  - el buscador se abre con un botón de la barra.
- **Teclado**: Escape cierra lo que esté encima (menú o buscador, luego el detalle y por último el panel; en móvil, el que haya subido). Los paneles cerrados son inertes.

```vue
<GBAppShell
  :sections="secciones"
  v-model:active-section="seccion"
  v-model:detail-open="detalle"
  v-model:bottom-open="tabla"
>
  <template #brand><GBAppBrand :logos="logos" title="Visor" /></template>
  <template #search>
    <GBAppSearch :fetch-suggestions="buscar" @select="abrirFicha" @suggestion-action="centrar" />
  </template>
  <template #actions><GBAppUserMenu :user="usuario" @logout="cerrarSesion" /></template>

  <template #section="{ section, close, mobile }">
    <GBAppPanelHeader :title="section.label" :direction="mobile ? 'down' : 'left'" @close="close" />
    <PanelCapas v-if="section.id === 'capas'" />
    <PanelMapasBase v-else-if="section.id === 'mapasbase'" />
  </template>

  <template #detail><!-- ficha de estación, gráficas... --></template>
  <template #bottom><TablaEstaciones /></template>

  <GBMap :layers="capas" @feature-selected="detalle = true" />
</GBAppShell>
```

Las secciones las decide cada proyecto (`AppSection[]`): cuántas, en qué orden y si van arriba o abajo de la barra (`position`). Cada una puede llevar un contador (`badge`), estar oculta (`hidden`) o deshabilitada con su motivo (`disabled`, `disabledReason`), y un tooltip propio (`tooltip`). El icono es cualquier [`IconValue`](#iconos):

```ts
import { mdiLayers } from '@mdi/js'
import { Map } from 'lucide-vue-next'

const secciones = computed<AppSection[]>(() => [
  { id: 'capas', label: 'Capas', icon: mdiLayers },
  { id: 'avisos', label: 'Avisos', icon: 'mdi:alert', badge: avisosActivos.value },
  {
    id: 'simulaciones',
    label: 'Simulaciones',
    icon: 'tabler:chart-dots',
    disabled: !esAdmin,
    disabledReason: 'Solo para administradores',
  },
  { id: 'mapasbase', label: 'Mapas base', icon: Map, position: 'bottom' },
])
```

Una sección deshabilitada sigue enfocable (con `aria-disabled`) y anuncia el motivo, pero no se abre. El contador forma parte de su nombre accesible ("Avisos (3)").

**Enlazarlo con la URL** (como en los visores SAIH): la sección va en la ruta y el detalle en un parámetro. Al cambiar de sección se conserva la query, para que no se cierre el detalle.

```ts
const route = useRoute()
const router = useRouter()
const seccion = computed({
  get: () => (route.path === '/' ? null : route.path.slice(1)),
  set: (id) => router.push({ path: id ? `/${id}` : '/', query: route.query }),
})
const detalle = computed({
  get: () => Boolean(route.query.station),
  set: (abierto) => {
    if (abierto) return
    const { station: _station, ...query } = route.query
    router.replace({ query })
  },
})
```

### Piezas

`GBAppShell` coordina piezas que también son componentes públicos, cada una con su entrada en el playground. Las equivalencias con el `MainLayout.vue` de los visores SAIH:

| Pieza | En los visores SAIH | Qué hace |
| --- | --- | --- |
| `GBAppTopBar` | `TopBar.vue` | Marco de la barra, con los slots `brand`, `search` y `actions` |
| `GBAppBrand` | logos de `TopBar.vue` | Logos (`{ src, alt, href?, hideOnMobile? }`), nombre y subtítulo; dentro del shell en móvil se reduce sola |
| `GBAppSearch` | autocompletado de `TopBar.vue` | `GBSearchInput` en forma de píldora, con etiquetas, acciones ("Centrar en el mapa") y avisos de no disponible por sugerencia |
| `GBAppUserMenu` | `UserMenu.vue` | Avatar con nombre y correo, tema oscuro, idioma, opciones propias y "Cerrar sesión" (solo emite `logout`) |
| `GBAppRail` | `DesktopRail.vue` | Barra de iconos de sección |
| `GBAppDrawer` | `SecondaryDrawer.vue` | Panel de sección que empuja el contenido |
| `GBAppDetailPanel` | `RightNavigation.vue` | Panel de detalle por la derecha, desde `offset` |
| `GBAppBottomPanel` | — | Panel inferior: empuja o tapa el contenido, se pliega a su cabecera y se puede redimensionar |
| `GBAppBottomSheet` | `MobileBottomDrawer.vue` | Panel móvil que sube desde abajo, con asa para ampliarlo |
| `GBAppMobileMenu` | menú móvil de `TopBar.vue` | Secciones encima de la barra móvil |
| `GBAppPanelHeader` | — | Cabecera de un panel de sección |

`GBAppUserMenu` cambia el tema y el idioma de `provideTheme` y `provideLocale`. Con `v-model:theme` y `v-model:locale`, los controla el proyecto (p. ej. para guardarlos). Las piezas de la barra saben si el shell está en móvil con `useAppShellContext()`.

Si un proyecto necesita otra estructura, las mismas piezas se montan a mano: el ejemplo "Layout montado pieza a pieza" de la entrada `GBAppShell` del playground muestra cómo. Lo habitual, de todas formas, es usar `GBAppShell`, que ya coordina la reapertura al cambiar de sección, Escape y el móvil.

**Color corporativo de cada proyecto**: la barra y la barra de iconos usan `--gb-app-chrome` (por defecto, el azul marino `#1d283a` de los visores SAIH) y los paneles, `--gb-app-panel-*`. Cada proyecto pone el suyo:

```css
:root {
  --gb-app-chrome: #00594f; /* el color de la marca */
}
```

Los textos e iconos de la barra tienen que seguir contrastando con el color nuevo: el test de `tokens.css` comprueba los valores por defecto.

## Formularios (`@pedrocalasblasco/geoblocks/forms`)

Primitivas de formulario sin framework de UI, todas **controladas** (`v-model`) y accesibles: etiqueta asociada, ayuda y error en `aria-describedby`, `aria-invalid`, foco visible y manejo completo con teclado. Toman los colores de los tokens, así que siguen el tema y la marca del proyecto.

```vue
<script setup lang="ts">
import { mdiFilter } from '@mdi/js'
import { GBButton, GBInput, GBSelect, GBCheckbox } from '@pedrocalasblasco/geoblocks/forms'
</script>

<template>
  <form @submit.prevent="aplicar">
    <GBSelect v-model="cuenca" label="Cuenca" :options="cuencas" searchable required :error="errores.cuenca" />
    <GBSelect v-model="estaciones" label="Estaciones" :options="porRio" multiple searchable clearable />
    <GBInput v-model="umbral" type="number" label="Umbral" unit="m³/s" :min="0" :step="10" />
    <GBCheckbox v-model="soloAvisos" label="Solo estaciones con aviso activo" />
    <GBButton type="submit" variant="primary" :icon="mdiFilter">Aplicar filtro</GBButton>
  </form>
</template>
```

- **Props comunes de los campos**: `label`, `hint`, `error` (texto, o `true` para marcarlo sin mensaje), `required`, `disabled`, `size` (`sm`/`md`/`lg`: 28, 36 y 44 px, tokens `--gb-control-height-*`), `id` (si no, se genera) y `theme`. En `GBInput` y `GBSelect`, `hide-label` oculta la etiqueta a la vista y la mantiene como nombre accesible (p. ej. en una barra de herramientas).
- **`GBInput` con `type="number"`** emite `number | null`, admite coma o punto decimal al escribir (no depende del idioma del navegador) y muestra el valor con el separador del idioma activo. ↑/↓ suman o restan `step` dentro de `min`/`max`.
- **`GBSelect`** sigue el patrón combobox de WAI-ARIA:
  - opciones sueltas o en grupos (`{ label, options }`);
  - `multiple` con chips (`max-chips` resume el resto en "+N");
  - `searchable` sin mayúsculas ni tildes, o con `filter` propio, y el evento `search` para pedir opciones al servidor;
  - teclado: ↑/↓, Inicio/Fin, RePág/AvPág, Intro, Escape (no cierra el panel que lo contiene), Tab y Retroceso. Sin búsqueda, escribir salta a la opción que empieza por esas letras.
- **`GBDatePicker`** se escribe con el formato corto del idioma (`dd/mm/aaaa`, o `dd/mm/aaaa hh:mm` con `with-time`) o se elige en un calendario (patrón "date picker dialog" de WAI-ARIA):
  - en la rejilla: flechas, Inicio/Fin, RePág/AvPág (con Mayús, año), Intro y Escape;
  - `min`/`max` deshabilitan los días de fuera;
  - lo escrito que no es fecha, o queda fuera de rango, no se emite y se marca como error.
- **`GBDateRangePicker`** emite `{ start, end }`:
  - periodos predefinidos que se aplican al pulsarlos (`presets`: `'today'`, `'last24h'`, `'last7d'`, `'last30d'`, `'hydroYear'` o propios `{ id, label, range: (now) => ({ start, end }) }`);
  - o inicio y fin en el calendario, con "Aplicar";
  - el año hidrológico empieza el 1 de octubre (`hydrologicalYearStart`);
  - sin hora, el periodo va de las 00:00 del primer día al final del último.
- **`GBSearchInput`** pide sugerencias a `fetchSuggestions(query, signal)`, la función que aporta el proyecto:
  - tras `debounce` ms y con `minChars` caracteres, o, con `search-on="submit"`, solo al pulsar Intro o llamar a `search()` (servicios que prohíben autocompletar, como el Nominatim público);
  - aborta la petición anterior con la `signal`, y una respuesta tardía nunca pisa a la nueva;
  - agrupa por `group`, resalta lo buscado y anuncia "Buscando…" y el número de resultados;
  - Intro sin sugerencia activa emite `submit` (búsqueda libre, p. ej. de direcciones);
  - cada sugerencia puede traer `tags` (texto y color; el texto se pone blanco u oscuro según el fondo), `actions` (botones de icono que emiten `suggestion-action`; Mayús + Intro ejecuta la primera) y `unavailable` con su motivo. Para un diseño libre, el slot `#suggestion`;
  - `hide-label` oculta la etiqueta a la vista sin quitarla como nombre accesible.

  ```ts
  const buscar: FetchSuggestions = async (q, signal) =>
    (await (await fetch(`/api/buscar?q=${encodeURIComponent(q)}`, { signal })).json()).map((r) => ({
      id: r.codigo, label: r.nombre, description: r.tipo, group: r.grupo, data: r,
    }))
  ```
- **`GBSlider`** es un `<input type="range">` nativo: `format` da el texto del valor, a la vista y en `aria-valuetext`; emite `update:modelValue` al moverlo y `change` al soltarlo.
- **Tema**: sin prop `theme` ni `provideTheme`, no fuerzan ninguno y heredan el del contenedor (un formulario en un panel oscuro se ve oscuro).
- **Controles propios**: `GBFormField` da a cualquier control la misma etiqueta, ayuda y error, y le pasa por el slot el `id` y el `aria-describedby`.

### Paneles de capas: `GBCollapsible` + `GBTreeList`

Para los paneles laterales (una sección de `GBAppShell`, un `GBAppDrawer`) o cualquier lista jerárquica con selección. Sin stores: todo por props y eventos.

```vue
<GBCollapsible title="Estaciones" :badge="visibles.length">
  <GBTreeList
    v-model="visibles"
    v-model:opacities="opacidades"
    :items="estaciones"
    label="Capas de estaciones"
    @node-action="onAccion"
  />
</GBCollapsible>
```

```ts
const estaciones: TreeNode[] = [
  {
    id: 'saih',
    label: 'Estaciones SAIH',
    children: [
      { id: 'AR', label: 'Aforo en río', swatch: '#2a78d6', badge: 42, opacity: true },
      { id: 'E', label: 'Embalses', icon: mdiWater, opacity: true },
      { id: 'piezo', label: 'Piezómetros', disabled: true, disabledReason: 'Sin datos' },
    ],
  },
  { id: 'eventos', label: 'Eventos pasados', children: [], emptyText: 'No hay eventos guardados' },
]
```

- **`v-model`** son los ids de las **hojas** seleccionadas; el estado de cada grupo (marcado, desmarcado o a medias) sale de ellas. `v-model:expanded` y `v-model:opacities` (de 0 a 1) son opcionales.
- **`selection`**: `'multiple'` (casillas; la de un grupo marca o desmarca sus hojas seleccionables), `'single'` (una hoja a la vez; pulsarla otra vez la quita, salvo `:deselectable="false"`) o `'none'` (solo lista: `node-click`).
- **Cada `TreeNode`** puede llevar `description`, `icon`, `swatch` (muestra de color), `badge`, `disabled` con `disabledReason`, `loading` (indicador en lugar de la casilla), `opacity` (slider bajo la hoja seleccionada) y `actions` (botones que emiten `node-action`). El evento `expand` sirve para cargar los hijos de un grupo al desplegarlo.
- **Teclado** (patrón *tree* de WAI-ARIA): ↑/↓ entre filas, → despliega o entra, ← pliega o sube al grupo, Inicio/Fin, Espacio selecciona e Intro despliega. Tab pasa al slider y los botones de la fila enfocada.
- **La lógica del proyecto** (stores, capas excluyentes entre grupos) va en el `get`/`set` de un `computed` que se pasa como `v-model`. Para calcular lo mismo fuera del componente, `leafIds`, `checkState`, `toggleNode`, `findNode` e `isGroup` se exportan.
- `GBCollapsible` sigue el patrón *disclosure* (botón con `aria-expanded` dentro de un encabezado `headingLevel`); cerrada, el contenido sigue montado pero inerte. Slot `#actions` para botones en la cabecera.

**Iconos.** Las props de icono aceptan cualquier [`IconValue`](#iconos). Para logos o SVG multicolor, los componentes tienen slots (`#icon`, `#prefix`, `#suffix`).

## Iconos

La librería no depende de ninguna librería de iconos: el proyecto elige la suya. Todas las props de icono (`icon`, `prefixIcon`, `AppSection.icon`, `SelectOption.icon`...) aceptan un `IconValue`, que puede ser:

- **Un trazado SVG** de 24 × 24 (`@mdi/js`). Funciona sin configurar nada, y el bundle solo lleva los iconos que se importan: `:icon="mdiLayers"`.
- **Un componente** de cualquier librería (Lucide, Font Awesome, Heroicons...), que recibe `width` y `height`: `:icon="Map"`. Si necesita props, se pasa como `{ component, props }`.
- **Un nombre** (`icon="mdi:layers"`), que traduce el resolvedor registrado con `provideIcons` en la raíz de la app:

```ts
// App.vue
import { Icon } from '@iconify/vue'
import { provideIcons } from '@pedrocalasblasco/geoblocks'

provideIcons((name) => {
  if (name.startsWith('mdi-')) return { class: `mdi ${name}` } // fuente @mdi/font (como en Vuetify)
  if (name.includes(':')) return { component: Icon, props: { icon: name } } // Iconify: 'mdi:…', 'tabler:…'
})
```

El resolvedor devuelve `{ path }`, `{ component, props? }` o `{ class }`. Si no conoce un nombre, `GBIcon` deja un hueco del mismo tamaño y avisa una vez en consola. Para pintar un icono suelto: `<GBIcon icon="tabler:map" :size="20" label="Mapa" />` (sin `label`, es decorativo).

En el playground, la entrada **GBIcon** muestra la misma barra con `@mdi/js`, Lucide, Iconify y `@mdi/font`, y los ejemplos de `provideIcons` para cada caso.

## Detalle (`@pedrocalasblasco/geoblocks/detail`)

Piezas para la ficha de una estación. Las tarjetas **no leen la API de ningún proyecto**: reciben las series y los umbrales ya preparados, y cada proyecto escribe un adaptador pequeño de su API a estos tipos.

```ts
import type { AlertThresholds, MeasureSeries } from '@pedrocalasblasco/geoblocks/detail'

const observado: MeasureSeries = {
  id: 'observado',
  label: 'Observado',
  unit: 'm³/s',
  data: api.historico.results.map((r) => [new Date(r.date), Number(r.value)]),
}
const umbrales: AlertThresholds = { amarillo: 90, naranja: 130, rojo: 180 }
```

```vue
<GBDetailHeader :title="estacion.codigo" :subtitle="estacion.nombre" :tags="etiquetas" @close="cerrar" />
<GBAlertStatus :series="[observado]" :thresholds="umbrales" />
<GBAlertStatus :series="[harmonie, eps]" :thresholds="umbrales" mode="max" />
<GBObservedSummary :series="[entrada, salida, volumen]" :thresholds="umbrales" v-model:active="vista" />
<GBThresholdSummary :series="[harmonie, eps]" :thresholds="umbrales" mode="forecast" />
<GBThresholdLegend :thresholds="umbrales" unit="m³/s" v-model:selected="umbral" />
<GBValueMatrix :series="[observado, harmonie, eps]" :thresholds="umbrales" v-model:aggregate="agregado" />
```

- **Niveles**: un valor está en el nivel más alto cuyo umbral alcanza, con el umbral incluido (`alertLevelOf`). Con varias series, manda la más grave. Una serie puede traer sus propios umbrales (p. ej. el volumen de un embalse), que mandan sobre los del componente.
- **Funciones puras** que también usan las tarjetas:
  - `summarizeSeries`: último valor, máximo y mínimo;
  - `exceedanceSegments`: tramos seguidos en un mismo nivel;
  - `aggregateByInterval`: mínimo, media y máximo por intervalo (si el intervalo divide el día, desde las 00:00 locales).
- **Colores de aviso** de los tokens `--gb-alert-*`, siempre con texto: el nivel nunca depende solo del color.
- **Matriz**:
  - cada celda anuncia su nivel a los lectores de pantalla;
  - debajo, una leyenda con los umbrales;
  - la zona de la tabla se enfoca para desplazarla con el teclado.
- **Enlace con el hidrograma**: `GBThresholdLegend` emite el umbral resaltado; el proyecto se lo pasa a `GBHydrographChart` (en el playground, la "Ficha de estación de ejemplo").

## Tablas (`@pedrocalasblasco/geoblocks/table`)

`GBTable` es una tabla de datos sobre un `<table>` nativo, sin dependencias. Cada columna dice **qué** es su dato, no cómo se pinta, y la tabla lo formatea con el idioma activo.

```ts
import { GBTable, useTableState, type TableColumn } from '@pedrocalasblasco/geoblocks/table'

const columns: TableColumn<Estacion>[] = [
  { id: 'nombre', label: 'Estación', field: 'nombre', sortable: true },
  { id: 'caudal', label: 'Caudal', field: 'caudal', format: { unit: 'm³/s' }, sortable: true },
  { id: 'fecha', label: 'Actualizado', value: (e) => e.lectura.fecha, format: 'datetime' },
]

// En el cliente, useTableState ordena las filas.
const { rows, sort } = useTableState(() => estaciones.value, { columns })
```

```vue
<GBTable
  :columns="columns"
  :rows="rows"
  row-key="id"
  caption="Estaciones de aforo"
  v-model:sort="sort"
  v-model:selection="seleccion"
  selection-mode="multiple"
  clickable-rows
  @row-clicked="abrirFicha"
  @row-hovered="resaltarEnMapa"
/>
```

- **Controlada**: pinta las filas tal como llegan y emite lo que pide el usuario (`update:sort`, `update:selection`, `row-clicked`, `row-hovered`, `row-action`). En el cliente, `useTableState` las ordena. Con los datos en un servidor, atiende `update:sort` y pasa las filas que devuelva el servidor.
- **Filas con tipo**: `GBTable` es genérico. `field` y `row-key` solo admiten propiedades de la fila, y `row-clicked` da la fila con su tipo.
- **Columnas**:
  - El dato sale de `field` (una propiedad de la fila) o de `value(fila)`.
  - `format` es `'number'`, `'date'`, `'datetime'`, `{ unit, decimals? }`, `{ decimals }` o `{ date }` (un preset, opciones de Intl o un patrón de date-fns). Sin él, se reconocen los números y las fechas.
  - Los números se alinean al final, y los valores que faltan salen como "—".
  - `width` y `align` son opcionales.
  - El slot `#cell-<id>` pinta una celda propia; recibe `row`, `column`, `value` y `formatted`.
- **Orden**: una cabecera ordenable pasa por ascendente, descendente y sin orden, con `aria-sort` y un anuncio para lectores de pantalla. `sortRows`, que usa `useTableState`, compara:
  - los números como números;
  - las fechas por su instante;
  - los textos con el idioma (`Intl.Collator`): "Ávila" junto a "Avilés", y "Estación 9" antes que "Estación 10".

  Los vacíos van siempre al final.
- **Selección** (`v-model:selection`, con las claves de `row-key`):
  - `selection-mode="single"` selecciona la fila al pulsarla.
  - `"multiple"` añade una casilla por fila y otra en la cabecera para todas las visibles. Las filas seleccionadas que no están a la vista siguen seleccionadas.
- **Teclado**: con selección, `clickable-rows` o una columna de acciones, la tabla pasa a `role="grid"`, con una sola parada de tabulador.
  - Las flechas se mueven por las celdas. En una celda de acciones, izquierda y derecha recorren antes sus botones.
  - Inicio y Fin van a los extremos de la fila, o de la tabla con Ctrl.
  - Re Pág y Av Pág saltan 10 filas.
  - Intro pulsa la fila y espacio la selecciona.
- **Estados**:
  - `loading`: sin filas, sale el slot `#loading`. Con filas, se quedan y la tabla se anuncia como ocupada.
  - `error`: el mensaje sustituye a las filas (slot `#error`).
  - Vacía: `empty-text` o el slot `#empty`.
- **Muchas filas**: con `virtual`, la tabla solo pinta las filas visibles más un margen, y pone huecos del mismo alto en lugar del resto, así la barra de scroll es la misma.
  - Necesita un alto limitado (`max-height` o un contenedor con alto) y filas de alto fijo: un slot de celda no debe hacer crecer su fila.
  - La tabla dice a los lectores de pantalla el total (`aria-rowcount`) y la posición de cada fila (`aria-rowindex`). El teclado llega a todas las filas: Av Pág o Ctrl+Fin hacen scroll hasta la fila antes de darle el foco.
  - La casilla de la cabecera selecciona todas las filas, pintadas o no. La búsqueda del navegador (Ctrl+F) solo encuentra las pintadas.

  Probado con **10 000 filas** y `useTableState` (`npm run perf:table`; `?virtual=0` mide sin virtualizar):

  | 10 000 filas                  | `virtual` | Sin    |
  | ----------------------------- | --------: | -----: |
  | Montar y primer dibujo        |   0,15 s  |  5,5 s |
  | Ordenar por columna numérica  |    85 ms  |  3,4 s |
  | Buscar                        |   120 ms  |  2,1 s |
  | Memoria                       |    21 MB  | 262 MB |
- **Espacios estrechos**: la tabla es tan ancha como pide su contenido, y al menos como su contenedor. Si no cabe, hace scroll horizontal en vez de apretar las celdas en varias líneas.
  - **Columnas fijas**: la primera columna queda a la vista al hacer scroll. `pinned: 'start'` o `'end'` fija otras columnas, y `pinned: false` en la primera la suelta. El borde de las fijas solo se marca cuando algo pasa por debajo.
  - **Redimensionar**: con `resizable` (o `resizable` en una columna), arrastra el borde de una cabecera para cambiar su ancho. Con el foco en él, ←/→ mueven 16 px (64 px con Mayús) e Inicio va al mínimo (`minWidth`, 64 px por defecto). Doble clic vuelve al ancho automático. Los anchos son un `v-model:column-widths` (px por `id` de columna), y `useTableState` los guarda en `columnWidths`. Una celda más estrecha que su texto lo corta con "…".
  - **Tarjetas**: con `cards-below` (px), cuando el **contenedor** es más estrecho, cada fila pasa a ser una tarjeta. La primera columna es el título, y el resto, pares etiqueta–valor en el orden de la `priority` de cada columna (de menor a mayor; las que no la tienen van detrás, en su orden). Un selector sustituye a las cabeceras ordenables, y la selección múltiple mantiene la casilla de "todas". La tabla sigue su propio ancho con un `ResizeObserver`, así que vale igual en un panel lateral que en un móvil. Las tarjetas no se virtualizan: pagina si hay muchas filas.

  ```vue
  <GBTable
    :columns="columns"
    :rows="rows"
    row-key="id"
    resizable
    v-model:column-widths="anchos"
    :cards-below="520"
  />
  ```
- **Celdas ricas**: `cell` dice cómo se pinta una columna. El valor sigue saliendo de `field` o `value`, y su texto de `format`.

  ```ts
  { id: 'rio', label: 'Río', field: 'rio', cell: 'badge' },
  { id: 'aviso', label: 'Aviso', field: 'nivel', cell: 'alert', sortable: true },
  { id: 'caudal', label: 'Caudal', field: 'caudal', format: { unit: 'm³/s' }, cell: 'bar' },
  { id: 'serie', label: 'Últimas 24 h', field: 'serie', format: { unit: 'm³/s' }, cell: 'sparkline' },
  { id: 'ficha', label: 'Ficha', field: 'nombre', cell: { type: 'link', href: (e) => e.url } },
  {
    id: 'acciones',
    label: 'Acciones',
    cell: {
      type: 'actions',
      actions: [
        { id: 'centrar', label: 'Centrar en el mapa', icon: mdiCrosshairsGps },
        { id: 'borrar', label: 'Borrar', icon: mdiDelete, disabled: (e) => e.bloqueada },
      ],
    },
  },
  ```

  - `'badge'`: el valor formateado en una píldora neutra.
  - `'alert'`: el valor es un nivel de aviso (`'normal'`, `'amarillo'`, `'naranja'`, `'rojo'`) y sale su nombre en la píldora de su color (`GBStatusBadge`, que ahora también se exporta desde la raíz). Ordena por gravedad. `{ type: 'alert', level: (fila) => ... }` pone en su lugar el valor formateado en la píldora del nivel de la fila (p. ej. el caudal, con el color de su aviso).
  - `'bar'`: el valor junto a una barra con el color secuencial de los datos (`--gb-data-seq-*`). La escala va de 0 (o del mínimo de la columna, si es negativo) al máximo de la columna en todas las filas; `{ type: 'bar', min, max }` la fija.
  - `'sparkline'`: el valor es una serie (`(number | null)[]`) y sale como `GBSparkline`. `{ type: 'sparkline', scale: 'column' }` da a todas las filas la misma escala; también `min`, `max`, `color` y `area`. Las columnas de sparkline no entran en la búsqueda ni en el CSV.
  - `'link'`: el valor es una URL. `{ type: 'link', href, external }` enlaza el valor formateado a `href(fila)`; `external` abre otra pestaña y lo anuncia a los lectores de pantalla. Solo se enlazan direcciones relativas, `http(s)`, `mailto` y `tel`. Pulsar un enlace no pulsa la fila.
  - `{ type: 'actions', actions }`: un botón por acción, que actúa sobre la fila. Con `icon`, un botón solo con el icono, cuyo `label` es su nombre accesible y su tooltip; sin él, un botón con el texto. `disabled(fila)` desactiva una acción y `hidden(fila)` la quita en esa fila. Pulsar uno emite `row-action` con el `id` de la acción y la fila, sin pulsar ni seleccionar la fila. La columna no tiene valor: no entra en la búsqueda ni en el CSV. En las tarjetas, las acciones van al pie.
  - Las celdas ricas también salen en las tarjetas. El slot `#cell-<id>` sigue teniendo prioridad sobre `cell`. Los tipos de celda (`TableCell`, `TableBarCell`, `TableActionsCell`, `TableRowAction`...) se exportan para tipar las columnas.
- **Aspecto**: la cabecera queda fija al hacer scroll (`max-height`). Hay también `density="compact"`, y `theme`, que se hereda de `provideTheme`.

### Barra, filtros y paginación

`GBTableToolbar` y `GBTablePagination` van encima y debajo de la tabla. También son controladas, y `useTableState` guarda todo el estado en el cliente:

```ts
import { downloadCsv } from '@pedrocalasblasco/geoblocks'
import { useTableState } from '@pedrocalasblasco/geoblocks/table'

const columns: TableColumn<Estacion>[] = [
  { id: 'nombre', label: 'Estación', field: 'nombre', sortable: true },
  { id: 'rio', label: 'Río', field: 'rio', filter: 'select' },
  { id: 'caudal', label: 'Caudal', field: 'caudal', format: { unit: 'm³/s' }, sortable: true },
]

const table = useTableState(() => estaciones.value, { columns, pageSize: 50 })
const { rows, total, sort, search, filters, filterOptions, hiddenColumns, visibleColumns, page, pageSize } = table
```

```vue
<GBTableToolbar
  v-model:search="search"
  v-model:filters="filters"
  v-model:hidden-columns="hiddenColumns"
  :columns="columns"
  :filter-options="filterOptions"
  :total="total"
  exportable
  @export="downloadCsv(table.toCsv(), 'estaciones')"
/>
<GBTable :columns="visibleColumns" :rows="rows" row-key="id" v-model:sort="sort" />
<GBTablePagination v-model:page="page" v-model:page-size="pageSize" :total="total" />
```

- **Búsqueda**: mira el texto que muestra la celda (el valor formateado) de las columnas visibles, sin distinguir mayúsculas ni acentos ("avila" encuentra "Ávila"). Tienen que aparecer todas las palabras. `searchable: false` deja fuera una columna.
- **Filtros**: una columna con `filter: 'select'` tiene un desplegable múltiple con sus valores distintos y cuántas filas tiene cada uno. Los recuentos tienen en cuenta la búsqueda y los demás filtros. `filters` es un `Record<idColumna, string[]>`.
- **Barra**: tiene además el recuento de filas (anunciado al cambiar), "Quitar filtros", un menú para mostrar u ocultar columnas (la última visible no se puede ocultar) y, con `exportable`, un botón de exportar que emite `export`. El slot `#actions` añade botones propios.
- **Paginación**: el rango visible ("1–50 de 12.500", anunciado), primera, anterior, siguiente y última página, y un selector de filas por página (`page-sizes`, `[25, 50, 100]` por defecto). `useTableState` vuelve a la página 1 al cambiar la búsqueda, los filtros, el orden o las filas por página, y mantiene la página dentro del rango cuando quedan menos filas. Sin `pageSize`, no pagina.
- **Las columnas ocultas** quedan fuera de la búsqueda, los filtros y el CSV. Ordenar por una columna oculta sigue funcionando.
- **CSV**: `tableToCsv(rows, columns, { locale })` y `toCsv()` de `useTableState` escriben los datos en bruto para que una hoja de cálculo los entienda: números sin separador de miles, fechas como `aaaa-mm-dd hh:mm` y la unidad en la cabecera ("Caudal (m³/s)"). En español, `;` entre columnas y coma decimal. Un texto que empieza como una fórmula (`=`, `+`, `-`, `@`) lleva delante `'`. `downloadCsv(csv, nombre)` (raíz) lo descarga con BOM para que Excel respete las tildes. Las gráficas usan las mismas piezas.
- **Con un servidor**: no se usa `useTableState`. Atiende `update:search`, `update:filters`, `update:sort` y `update:page`, y pasa la página de filas, el `total` y las `filter-options` que devuelva el servidor.
- Las funciones puras `filterRows`, `filterOptions`, `paginate`, `pageRange` y `tableToCsv` se exportan desde `/table`.

## Estructura

```
src/
├── index.ts          # Entry raíz: reexporta core
├── core/             # Tema, tokens (styles/tokens.css) y utilidades comunes. No depende de ningún dominio
├── map/              # Entry /map: components/, composables/, layers/, legend/, types/, utils/
├── charts/  layout/  forms/  detail/  table/   # Entries /charts, /layout, /forms, /detail y /table, con la misma forma interna
└── playground/       # App interactiva: galería de componentes + compositor de widgets sobre un mapa
    ├── registry.ts              # Registro único de componentes (galería + compositor)
    └── utils/widgetRegistry.ts  # Lista del compositor, derivada de registry.ts
scripts/check-entries.mjs        # Guardarraíl: cada entry solo alcanza sus dominios y paquetes permitidos
```

Cada dominio solo puede importar de los dominios que le permite `DOMAIN_DEPENDENCIES` en [eslint.config.js](eslint.config.js) (p. ej. `core` de ninguno, `map` de `core` y `forms`). ESLint lo comprueba en el código fuente y `npm run check:entries`, en el build.

## Sistema de temas

Todos los componentes se estilizan con variables CSS (`--gb-*`) definidas en [`src/core/styles/tokens.css`](src/core/styles/tokens.css), con valores de respaldo inline en cada componente, así que funcionan aunque no importes el CSS. La página [**Tokens de diseño**](https://pedrocalasblasco.github.io/geoblocks/#tokens) del playground explica paso a paso cómo usarlos, tiene un editor que genera tu `theme.css` y los muestra todos en ambos temas, con su contraste.

| Grupo | Tokens |
| --- | --- |
| Interfaz | `--gb-color-{primary,surface,surface-muted,text,text-muted,border,danger}` |
| Tipografía | `--gb-font-family`, `--gb-font-family-mono`, `--gb-font-size-{xs…3xl}`, `--gb-font-weight-*`, `--gb-line-height-*` |
| Espaciado y forma | `--gb-space-{1…16}` (múltiplos de `--gb-spacing-unit`), `--gb-radius-{sm,md,lg,full}`, `--gb-shadow-{sm,md,lg}` |
| Capas | `--gb-z-{base,map-control,dropdown,sticky,drawer,modal,toast,tooltip}` |
| Overlays sobre el mapa | `--gb-overlay-{bg,text,text-muted,surface-muted,border}`: paneles de los widgets `GBMap*` |
| Datos | `--gb-data-cat-{1…8}` (series), `--gb-data-seq-{100…700}` (magnitud), `--gb-data-div-*` (polaridad), `--gb-data-grid`, `--gb-data-axis` |
| Avisos | `--gb-alert-{normal,amarillo,naranja,rojo}` y sus variantes `-text` / `-strong` |

Todos los colores cumplen WCAG AA contra la superficie en claro y en oscuro (textos ≥ 4.5:1, marcas ≥ 3:1), y la paleta categórica está validada para daltonismo. Hay un test que lo comprueba.

Para personalizar, sobreescribe las variables en tu propio CSS, importado después del de la librería:

```ts
// main.ts
import '@pedrocalasblasco/geoblocks/style.css'
import './theme.css'
```

```css
/* theme.css */
:root {
  --gb-color-primary: light-dark(#15803d, #4ade80); /* tema claro, tema oscuro */
  --gb-radius: 4px;
}
```

Para cambiar entre claro y oscuro, llama a `provideTheme` una vez en la raíz de tu app. Todos los widgets lo heredan:

```ts
import { provideTheme } from '@pedrocalasblasco/geoblocks'

const { setMode, resolvedMode } = provideTheme('auto') // 'light' | 'dark' | 'auto' (sigue al sistema)
```

Si usas los tokens en tus propios estilos, pon además la clase del tema en la raíz, para que también cambien:

```vue
<div :class="resolvedMode === 'dark' ? 'gb-dark' : 'gb-light'">...</div>
```

Las librerías que no entienden `var(--x)` (motores de gráficas, canvas) reciben los valores ya resueltos con `readTokens()`, o con `useTokens()` para que se actualicen al cambiar el tema:

```ts
import { useTokens } from '@pedrocalasblasco/geoblocks'

const container = ref<HTMLElement | null>(null)
const { tokens } = useTokens(container)
watch(tokens, (t) => t && chart.setOption({ color: t.data.categorical }))
```

Cada widget acepta además una prop `theme` (`'dark' | 'light'`) que tiene prioridad sobre el tema global. Si no hay `provideTheme` ni prop, se usa `'dark'`. Los que lo admiten aceptan también `accentColor`, para tintar el widget con un color puntual (p. ej. el resultado de tu propia escala de color). Los botones de `GBMapLocateButton`, `GBMapGoToCoordinates`, `GBMapReverseGeocode`, `GBMapAddressSearch`, `GBMapMeasure`, `GBMapZoomControls`, `GBMapCoordinates`, `GBMapFullscreenButton`, `GBMapFeatureInfo`, `GBMapSwipe`, `GBMapElevationProfile`, `GBMapExport` y `GBMapMinimap` aceptan además `iconColor`, el color de su icono en reposo (cualquier color CSS, también `var()`). Activos o con marcador, el icono toma `accentColor` para que se vea el estado.

## Idioma y formatos

Los textos de los componentes (incluidas las etiquetas para lectores de pantalla) y el formato de números, fechas y unidades siguen el idioma de `provideLocale`. Por defecto es español; también se incluyen inglés británico e inglés de Estados Unidos:

```ts
import { provideLocale } from '@pedrocalasblasco/geoblocks'

const { setLocale } = provideLocale('es') // 'es' | 'en' | 'en-US'
```

`en` es inglés británico (`en-GB`: "centre", día antes que mes y reloj de 24 horas); `en-US` usa los mismos textos con ortografía americana ("center"), mes antes que día (`10/18/2026`), reloj de 12 horas y semanas que empiezan en domingo. Los dos traducen los términos hidrológicos siempre igual (caudal → *discharge*, aforo → *gauging station*, aviso → *warning*...). El glosario completo está al principio de los textos en inglés, en `src/core/i18n/messages.ts`.

Para otro idioma (catalán, euskera, gallego...), defínelo al proveerlo. Las claves que no traduzcas se muestran en español:

```ts
import { ca } from 'date-fns/locale'

provideLocale('ca', {
  locales: { ca: { intl: 'ca-ES', dateFns: ca, messages: { 'legend.title': 'Llegenda' } } },
})
```

Los textos que dependen de un número tienen una forma por categoría plural de `Intl.PluralRules` (`one`, `few`, `other`...; `other` siempre), y se elige la del idioma activo con el parámetro `count`, que además sale formateado ("12.500 resultados"). Un texto fijo sigue valiendo, y una categoría sin forma usa `other`:

```ts
messages: {
  'search.results': { one: '{count} resultat', other: '{count} resultats' },
}

t('search.results', { count: 1 }) // "1 resultat"
```

Para usar los textos de la librería fuera de un componente, `createTranslator(messages, intl)` devuelve la misma `t` sin Vue (por defecto, en español).

Los avisos de consola para el desarrollador (falta el CSS del motor, un icono sin resolver...) salen una sola vez, con el prefijo `[GeoBlocks]` para poder filtrarlos, y en el idioma del último `provideLocale`. Los errores que lanza la validación de los estilos siguen, de momento, en español.

Los mismos formateadores están disponibles para tu propio código, ligados al idioma activo con `useLocale()` o como funciones puras:

```ts
import {
  formatUnit,
  formatLength,
  formatArea,
  formatDate,
  formatDuration,
  formatNumber,
} from '@pedrocalasblasco/geoblocks'

formatUnit(12.4, 'm³/s') // "12,4 m³/s"  (también 'mm', 'hm³', 'm', 'km', 'm²', 'ha', 'km²', '%', '°C')
formatLength(12_345) // "12,3 km"  (m o km según el tamaño)
formatArea(25_000) // "2,5 ha"  (m², ha o km² según el tamaño)
formatLength(20_000, { units: 'imperial' }) // "12,4 mi"  (ft o mi; formatArea: ft², ac o mi²)
formatDate(fecha, 'datetime') // "18/10/2026, 06:00"  (presets, opciones de Intl o { pattern })
formatDuration(5_400_000) // "1 h 30 min"
formatNumber(12345.6) // "12.345,6"
```

## Scripts

| Script                     | Descripción                                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `npm run dev`              | Playground interactivo en modo desarrollo (importa el código fuente).                                         |
| `npm run build`            | Type-check + build de la librería (ESM + `.d.ts`, un entry por dominio) en `dist/`. Corre con 4 GB de memoria para Node: juntar los `.d.ts` de los seis entries no cabe en los ~2 GB por defecto. |
| `npm run check:entries`    | Tras el build: comprueba que cada entry solo alcanza sus dominios y paquetes permitidos, e imprime su tamaño. |
| `npm run check:types`      | Tras el build: comprueba que los `.d.ts` publicados compilan en un proyecto estricto sin `skipLibCheck`. |
| `npm run build:playground` | Build estático del playground en `dist-playground/`, con rutas relativas (se puede servir desde cualquier subruta). |
| `npm run lint`             | ESLint sobre todo el proyecto.                                                                                |
| `npm run lint:fix`         | ESLint con auto-fix.                                                                                          |
| `npm run format`           | Formatea con Prettier.                                                                                        |
| `npm run type-check`       | Chequeo de tipos con `vue-tsc` (sin emitir), de la app (`tsconfig.app.json`) y de las configs (`tsconfig.node.json`). |
| `npm run test`             | Tests (Vitest + @vue/test-utils + jsdom), co-locados como `*.spec.ts`.                                        |
| `npm run test:watch`       | Tests en modo vigilancia.                                                                                     |
| `npm run test:coverage`    | Tests con informe de cobertura en `coverage/`. Falla si `src/charts` baja del 80 %.                          |
| `npm run perf:charts`      | Prueba de rendimiento de las gráficas en el navegador.                                                              |
| `npm run perf:table`       | Prueba de rendimiento de las tablas en el navegador (10 000 filas).                                                 |

## Playground

Está publicado en **https://pedrocalasblasco.github.io/geoblocks/**: [`.github/workflows/pages.yml`](.github/workflows/pages.yml) lo despliega con cada cambio en `main`, así que enseña lo que hay publicado en npm. En local, `npm run dev` levanta una app en `http://localhost:5173` con cinco vistas, conmutables desde la barra superior: la galería, el compositor, los básicos, los tokens de diseño y el banco de estilos.

**Galería de componentes** (modo por defecto): todos los componentes y tipos de capa, agrupados por dominio (Mapa, Controles de mapa, Capas, Gráficas, Tablas, Detalle y Layout), cada uno con:

- **Selector de componentes** agrupado por categoría (barra lateral).
- **Editor de props en vivo**: cambia valores y ve el widget actualizarse al instante.
- **Documentación inline**: tabla de props (tipo/default) y eventos emitidos.
- **Log de eventos**: observa en tiempo real los eventos que emite el widget.
- **Código copiable**: snippet de plantilla Vue generado a partir del estado actual del editor.
- **Vista previa adaptada al tipo de componente**: los widgets de mapa, en su escenario; el resto, en un lienzo neutro redimensionable (Móvil 375 px, Tableta 768 px, Escritorio 1280 px o arrastrando la esquina) que muestra el ancho real, para probar el responsive.
- **Selector global de tema** (claro/oscuro/auto) **e idioma** (ES/EN) en la barra superior, que aplica a todas las vistas.

**Compositor sobre mapa** (`WidgetPlayground.vue`):

- **Panel izquierdo**: elige el motor de mapas (Leaflet/MapLibre, vía `GBMap`) y añade instancias de cualquier widget `GBMap*` registrado con `composer` en una esquina o borde central (`top-left`/`top-center`/`top-right`/`bottom-left`/`bottom-center`/`bottom-right`).
- **Centro** (`MapCanvas.vue`): el mapa con todos los widgets colocados, cada uno seleccionable con un click.
- **Panel derecho** (`WidgetPanel.vue`): lista de widgets colocados (seleccionar/eliminar), editor de props en vivo del seleccionado, código generado y monitor de eventos emitidos.
- Pensado para probar composiciones reales, p. ej. `GBMapTimeControls` + `GBMapDayIntervalControls` a la vez sobre el mismo mapa.

**Básicos** (`#basics/<componente>`): los componentes del dominio `forms` (botones, campos, fechas...), con la misma ficha que los de la galería.

**Estilos** (`StylesPage.vue`, `#styles/<preset>`): banco de pruebas de `LayerStyle` sobre datos sintéticos (estaciones, ríos y subcuencas).

- **Catálogo** (`utils/stylePresets.ts`): un preset por pieza del lenguaje (valores fijos, `match`, reglas, `interpolate`, `steps`, zoom, filtros compuestos, marcadores e iconos, etiquetas, ayudantes temáticos), agrupados por tipo y cada uno con una miniatura SVG (`StyleThumbnail.vue`) dibujada con el propio estilo, que sigue al tema.
- **Editor JSON en vivo** del estilo, con el motor (Leaflet, MapLibre o **Comparar**: los dos lado a lado, con la vista sincronizada), los datos, el mapa base y la opacidad de la capa a elegir.
- **Rendimiento**: los presets «10 000 puntos», «10 000 marcadores» y «10 000 etiquetas» usan un juego de datos determinista; bajo cada mapa sale el tiempo que tarda el motor en cargar la capa.
- **Selección**: un clic en un elemento muestra su estado seleccionado y sus propiedades.
- **Código**: el `LayerConfig` resultante, listo para copiar. El tema y el idioma son los de la barra superior.

### `GBMap` y las dependencias de mapas

`GBMap` instancia Leaflet o MapLibre GL JS y muestra, por defecto, un mapa base de **OpenStreetMap** (teselas ráster) en cualquiera de los dos motores — en MapLibre se construye un `style` mínimo con una fuente `raster` apuntando a `tileLayer`, ya que OSM no publica un estilo vectorial propio.

Ninguna de las dos librerías es una dependencia obligatoria del paquete: son [motores opcionales](#motores-opcionales), cargados con `import()` dinámico solo cuando se usa `<GBMap>`, y excluidos (`external`) del bundle de la librería — así un proyecto que no use `GBMap` no arrastra ninguna de las dos. Para usarlo, instala la que necesites:

```bash
npm install leaflet      # si usas mapLibrary="leaflet"
npm install maplibre-gl  # si usas mapLibrary="maplibre"
```

Y en la app, el CSS del motor (`import 'leaflet/dist/leaflet.css'` o `import 'maplibre-gl/dist/maplibre-gl.css'`).

Si la librería elegida no está instalada, `GBMap` muestra un mensaje de error legible en su lugar en vez de fallar en silencio.

### El worker de MapLibre

MapLibre procesa las capas en un Web Worker que busca junto a su propio archivo. Cuando un bundler empaqueta MapLibre, ese archivo ya no está ahí, así que **el worker lo prepara el bundler del proyecto** y `GBMap` recibe su URL. Dásela una vez en el `setup` del componente raíz (`App.vue`): `provideMaplibreWorker` usa `provide` de Vue, que solo funciona dentro de un componente, así que en `main.ts` no llegaría a ningún `GBMap`.

```ts
// App.vue, en <script setup> (Vite): `?worker&url` empaqueta el worker con lo que importa
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { provideMaplibreWorker } from '@pedrocalasblasco/geoblocks/map'

provideMaplibreWorker(workerUrl) // o, por mapa, la prop maplibre-worker-url
```

Con otro bundler, pasa la URL que dé para `maplibre-gl/dist/maplibre-gl-worker.mjs` empaquetado como worker de módulo, con lo que importa. Sin URL, `GBMap` avisa una vez en consola y deja que MapLibre busque el suyo, lo que solo funciona si MapLibre se sirve sin empaquetar. Con Leaflet no hace falta nada.

La librería no importa ni el worker ni el CSS de los motores: dentro de una dependencia, el import de un worker rompe el preempaquetado de Vite (`optimizeDeps`) en todos los proyectos, y el de un `.css` de un motor no instalado también. Así, quien use un solo motor instala solo ese.

## Versionado y publicación

### Versionado (Changesets)

Este repo usa [Changesets](https://github.com/changesets/changesets) para versionado semántico y generación automática de `CHANGELOG.md`:

Cada cambio que afecte al paquete lleva su changeset (`npx changeset`), que describe el impacto. La publicación la hace [`.github/workflows/release.yml`](.github/workflows/release.yml), nunca a mano:

1. Al llegar cambios a `main` con changesets pendientes, el workflow abre (o actualiza) el PR **"chore: release"**, que sube la versión, escribe el `CHANGELOG.md` y borra los changesets.
2. Al fusionar ese PR, vuelve a construir, pasa `check:entries` y `check:types`, **prepara la versión en npm** (`npm stage publish`, con [procedencia](https://docs.npmjs.com/generating-provenance-statements) verificable) y crea la etiqueta `v<versión>` y la release de GitHub ([`scripts/publish-staged.mjs`](scripts/publish-staged.mjs)).
3. Un mantenedor **la aprueba en npmjs.com con su 2FA** (o con `npm stage approve <id>`), y entonces se publica.

npm acepta las publicaciones del workflow por [trusted publishing](https://docs.npmjs.com/trusted-publishers) (OIDC): no hay ningún token guardado en el repo, y el Trusted Publisher solo permite *staged publish*, así que nada se publica sin el 2FA de un mantenedor.

- **patch**: fix que no cambia la API pública.
- **minor**: prop/evento/widget nuevo, compatible con lo existente.
- **major**: cambio incompatible (renombrar/quitar un prop o evento existente).

### CI

Cada push/PR a `main`/`develop` corre [`.github/workflows/ci.yml`](.github/workflows/ci.yml): `lint` → `type-check` → `test:coverage` → `build` → `check:entries` → `check:types` → `build:playground`. Puedes exigir que ese workflow pase antes de mergear desde Settings → Branches del repo. El PR de versión lo abre GitHub Actions y no lanza este workflow (GitHub no encadena workflows con `GITHUB_TOKEN`), pero solo cambia la versión y el CHANGELOG.

## Convenciones para nuevos widgets

- Prefijo `GBMap*` para componentes que dependen del mapa (se colocan sobre él o necesitan su estado) y `GB*` para el resto (gráficas, tablas, layout...).
- Cada componente vive en su dominio (`src/<dominio>/components/`), con las props tipadas en una interfaz de `src/<dominio>/types/` (p. ej. `TimelineProps`), reutilizada por `defineProps<T>()` en el propio `.vue`.
- Eventos declarados con `defineEmits<T>()` (tipo exportado junto a las props) y documentados con JSDoc.
- JSDoc en la interfaz de props y en el bloque `<script setup>` explicando el propósito del widget y, si aplica, un `@example`.
- Estilos `scoped` y **autocontenidos** (sin componentes base compartidos): iconos con `GBIcon`, botones como `<button>` nativo estilizado con `var(--gb-*, <fallback>)` para heredar el tema sin depender de que se importe `tokens.css`.
- Sin dependencias externas pesadas. Los motores de mapas y gráficas son `peerDependencies` opcionales (ver [Motores opcionales](#motores-opcionales)) y se cargan con `import()` dinámico — nunca como dependencia obligatoria del bundle (ver `vite.config.ts` → `rollupOptions.external`).
- Accesibilidad: roles/aria correctos, soporte de teclado y foco visible.
- Controlado y agnóstico de cualquier store: recibe datos ya resueltos por props y emite eventos `update:*`/`*-changed`, nunca lee un store directamente.
- Tema: prop `theme` opcional resuelta con `useResolvedTheme(() => props.theme)`, para heredar `provideTheme` cuando no se pasa.
- Textos con `t()` y la clave en `es` y `en`, y números, fechas y unidades con los formateadores de `useLocale()`.
- Añade el componente al `index.ts` de su dominio y regístralo en `src/playground/registry.ts`. Si se puede colocar sobre el mapa, añade además `composer` a su entrada para que aparezca en el compositor (`utils/widgetRegistry.ts` se deriva de ahí).

## Licencia

[MIT](LICENSE) © 2026 Pedro Calas. Puedes usar, copiar, modificar y distribuir GeoBlocks, también en proyectos comerciales, siempre que conserves el aviso de copyright y el texto de la licencia. Se ofrece tal cual, sin garantía.

Los motores opcionales tienen sus propias licencias: Leaflet (BSD-2-Clause), MapLibre GL JS (BSD-3-Clause), ECharts (Apache-2.0) y Chart.js (MIT).
