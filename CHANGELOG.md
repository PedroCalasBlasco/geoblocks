# @pedrocalasblasco/geoblocks

## 1.3.0

### Minor Changes

- 146feb3: Columnas de acciones en `GBTable`:

  - **`cell: { type: 'actions', actions }`**: un botón por acción en cada fila. Con `icon`, un botón solo con el icono (su `label` es el nombre accesible y el tooltip); sin icono, un botón con el texto. `disabled(row)` desactiva una acción y `hidden(row)` la quita en esa fila.
  - **Evento `row-action`**: llega con el `id` de la acción y la fila. Pulsar un botón no pulsa ni selecciona la fila.
  - **Teclado**: con una columna de acciones, la tabla pasa a `role="grid"` (una sola parada de tabulador), y las flechas izquierda y derecha recorren los botones de la celda antes de pasar a la vecina.
  - La columna no tiene valor: no entra en la búsqueda ni en el CSV. En las tarjetas, las acciones van al pie.
  - Se exportan los tipos de celda desde `/table`: `TableCell`, `TableCellType`, `TableAlertCell`, `TableBarCell`, `TableSparklineCell`, `TableLinkCell`, `TableActionsCell` y `TableRowAction`.

- 2e74d92: Celdas ricas en `GBTable` y `GBSparkline`:

  - **`TableColumn.cell`**: cómo se pinta una columna, sin escribir un slot.
    - `'badge'`: una píldora neutra.
    - `'alert'`: el nivel de aviso con su color, y ordena por gravedad. `{ type: 'alert', level }` tiñe el valor (p. ej. el caudal) con el nivel de la fila.
    - `'bar'`: una barra con la escala de la columna o la que se fije.
    - `'sparkline'`: la serie de la fila, con escala propia o común a la columna.
    - `'link'`: un enlace, opcionalmente a otra pestaña; solo se enlazan direcciones seguras.

    Salen también en las tarjetas. Las columnas de sparkline no entran en la búsqueda ni en el CSV.

  - **`GBSparkline`** (`/charts`): una serie pequeña sin ejes, en SVG puro y sin motor, con un resumen accesible (último valor, mínimo, máximo y tendencia). Se exportan también `sparklineGeometry` y `sparklineTrend`.
  - **`GBStatusBadge`** pasa a `core` y se exporta también desde la raíz; `/detail` lo sigue exportando como antes.

- 53b963d: Nuevo dominio de tablas, `@pedrocalasblasco/geoblocks/table`, sin dependencias.

  `GBTable` es una tabla de datos controlada sobre un `<table>` nativo. Pinta las filas tal como llegan y emite lo que pide el usuario.

  - **Columnas** (`TableColumn`): el dato sale de `field` o de `value(fila)`, y `format` dice qué es (`'number'`, `'date'`, `'datetime'`, `{ unit, decimals? }`, `{ decimals }` o `{ date }`). La tabla lo formatea con el idioma activo, alinea los números al final y muestra "—" en los valores que faltan. El slot `#cell-<id>` pinta una celda propia.
  - **Genérica**: `field`, `row-key` y `row-clicked` siguen el tipo de las filas.
  - **Orden** (`v-model:sort`): ascendente, descendente y sin orden, con `aria-sort` y un anuncio para lectores de pantalla.
  - **Selección** (`v-model:selection`): `selection-mode="single"` o `"multiple"`, con casillas y "seleccionar todas".
  - **Filas pulsables** (`clickable-rows`, `row-clicked`) y `row-hovered`, p. ej. para resaltar la estación en el mapa.
  - **Teclado**: con selección o filas pulsables pasa a `role="grid"`, con flechas, Inicio/Fin, Re Pág/Av Pág, Intro para pulsar y espacio para seleccionar.
  - **Estados**: cargando, error y vacía, cada uno con su slot.
  - **Aspecto**: cabecera fija (`max-height`), `density` y `theme`.

  Para resolverla en el cliente, `useTableState` guarda el orden y devuelve las filas ordenadas. Usa las funciones puras que también se exportan:

  - `sortRows`: los textos se comparan con el idioma y los vacíos van siempre al final;
  - `nextSort`, `formatCell` y `cellValue`;
  - `toggleRowSelection`, `toggleAllSelection` y `selectionState`.

- 8d31168: Tablas: búsqueda, filtros, paginación y exportación a CSV.

  - `GBTableToolbar`: búsqueda sin mayúsculas ni acentos, un filtro múltiple por cada columna con `filter: 'select'` (con el recuento de cada valor), recuento de filas, quitar filtros, menú de columnas visibles y botón de exportar.
  - `GBTablePagination`: rango de filas ("1–50 de 12.500"), primera, anterior, siguiente y última página, y filas por página.
  - `useTableState` guarda además la búsqueda, los filtros, las columnas ocultas y la página, y devuelve `filteredRows`, `total`, `filterOptions`, `visibleColumns` y `toCsv()`.
  - Columnas con `filter: 'select'` y `searchable`.
  - Funciones puras en `/table`: `filterRows`, `filterOptions`, `filterKey`, `paginate`, `pageCount`, `pageRange`, `clampPage` y `tableToCsv`.
  - CSV común con las gráficas en la raíz: `downloadCsv`, `csvSeparators`, `csvText`, `csvNumber`, `csvDate` y `joinCsv`. El CSV de las gráficas sale igual que antes.
  - `GBInput` y `GBSelect`: prop `hideLabel`, que oculta la etiqueta a la vista sin quitarla como nombre accesible.

- cd47a9c: `GBTable` en espacios estrechos:

  - **Scroll horizontal con columnas fijas**: la tabla es tan ancha como pide su contenido y, si no cabe, hace scroll horizontal con la primera columna a la vista. `TableColumn.pinned` (`'start'`, `'end'` o `false`) fija otras columnas o suelta la primera.
  - **Columnas redimensionables**: `resizable` (en la tabla o en cada columna) añade un borde que se arrastra o se mueve con ←/→ desde el teclado; doble clic vuelve al ancho automático. Los anchos van en `v-model:column-widths`, y `useTableState` los guarda en `columnWidths`. `TableColumn.minWidth` fija el mínimo (64 px).
  - **Tarjetas**: con `cards-below` (px), cuando el contenedor es más estrecho, cada fila pasa a ser una tarjeta (la primera columna como título y el resto como pares etiqueta–valor, en el orden de `TableColumn.priority`), con un selector para ordenar.
  - La casilla de "seleccionar todas" es más rápida con muchas filas.

  Antes, la tabla ocupaba el ancho de su contenedor y apretaba las celdas en varias líneas; ahora hace scroll horizontal en su lugar.

- 0676f52: `GBTable`: prop `virtual` para miles de filas. Solo pinta las filas visibles (más un margen) y pone huecos del mismo alto en lugar del resto. Necesita un alto limitado (`maxHeight` o un contenedor con alto).

  - Los lectores de pantalla reciben el total de filas (`aria-rowcount`) y la posición de cada una (`aria-rowindex`).
  - El teclado llega a todas las filas: hace scroll hasta la fila de destino antes de darle el foco.
  - Si la tabla no tiene un alto limitado, avisa una vez en consola.
  - Con 10 000 filas, montar baja de 5,5 s a 0,15 s y la memoria de 262 MB a 21 MB (`npm run perf:table`).

## 1.2.0

### Minor Changes

- 53eff9e: Nuevo panel inferior en el layout. `GBAppBottomPanel` sube desde abajo del contenido principal y es el sitio para una tabla de atributos, una serie temporal larga o un perfil.

  - **Estados**: tiene tres, cerrado, abierto y plegado. Plegado, solo se ve su cabecera, como una pestaña en el borde.
  - **Modos**: con `mode="push"` (por defecto) el mapa se encoge. Con `"overlay"`, lo tapa sin cambiarlo de tamaño.
  - **Altura**: por defecto, el 40 % del contenedor. Con `resizable`, se cambia con un asa en su borde superior: arrastrando, con las flechas del teclado, Inicio para volver a la altura por defecto y Fin para ir al mínimo. Se mueve entre `minHeight` (120 px) y `maxHeight` (`'70%'`).
  - **Teclado**: Escape cierra el panel si el foco está dentro.
  - **`v-model`**: `open`, `collapsed` y `height`. Los dos últimos funcionan aunque no se enlacen.

  `GBAppShell` lo integra con el slot `#bottom`, el slot `#bottom-header` (pestañas o acciones propias) y estas props:

  - `bottomOpen`, `bottomCollapsed` y `bottomHeight`, las tres con `v-model`;
  - `bottomResizable`, `bottomMinHeight` y `bottomMaxHeight`;
  - `bottomMode`, `bottomLabel`, `bottomCloseButton` y `bottomCollapsible`;
  - `bottomSpan`: con `'main'` (por defecto), el panel llega hasta el detalle si este tiene ancho fijo; con `'full'`, ocupa todo el ancho y el detalle se acorta por encima.

  En móvil, el panel inferior sube en el mismo panel que las secciones, con su título y su botón de cerrar, pero sin plegarse. Gana el último que se abre: abrir una sección cierra el panel inferior (`update:bottomOpen` con `false`), y abrir el panel inferior cierra la sección (`update:activeSection` con `null`).

  Nuevos tipos: `AppBottomPanelProps`, `AppBottomPanelEmits`, `AppBottomPanelSlotProps`, `AppBottomPanelSpan` y `AppBottomPanelMaxHeight`.

## 1.1.0

### Minor Changes

- 8db7957: Plurales en los textos con `Intl.PluralRules`, sin vue-i18n. Un mensaje puede ser un texto o un objeto con una forma por categoría plural (`{ one, few, other... }`, `other` siempre), y `t()` elige la del idioma activo cuando recibe `count`, que además sale formateado ("12.500 resultados"). Un texto fijo sigue valiendo en cualquier clave, así que los idiomas que ya define el proyecto (ca, eu, gl...) funcionan igual.

  - Pasan a plural `search.results` (antes "1 resultados" según el idioma), `search.minChars`, `forms.moreSelected` y la clave nueva `detail.exceedance`.
  - `search.oneResult`, `detail.exceedanceOne` y `detail.exceedanceMany` ya no se usan: quedan como obsoletas y se quitarán en la 2.0. Si las traducías, traduce `search.results` y `detail.exceedance` con sus formas plurales.
  - Nuevo `createTranslator(messages, intl)`: la misma `t` sin Vue, para usar los textos de la librería fuera de un componente. Nuevos tipos `Message`, `PluralMessage`, `MessageParams` y `Translate`.
  - El tipo `Messages` admite ahora `string | PluralMessage` en cada clave: si tu código leía sus valores como `string`, acota el tipo o usa `createTranslator`.

- deea7d7: Inglés de Estados Unidos incluido y avisos de consola en el idioma activo.

  - `provideLocale('en-US')`: los textos en inglés con ortografía americana ("center"), fechas con el mes delante (`10/18/2026`), reloj de 12 horas y semanas que empiezan en domingo. `en` sigue siendo inglés británico.
  - Los presets de `formatDate` (`time`, `datetime`, `datetimeShort`) ya no fuerzan el reloj de 24 horas: lo decide el idioma. En `es` y `en` sale igual que antes; en `en-US`, con AM/PM.
  - Los avisos de consola de la librería (falta el CSS del motor o el worker de MapLibre, un icono sin resolver, estilos temáticos sin datos...) salen en el idioma del último `provideLocale`, una sola vez y con el prefijo `[GeoBlocks]` para poder filtrarlos. Los errores de `GBMap` y `GBChart` en consola llevan también ese prefijo. Los errores que lanza la validación de los estilos siguen en español.

### Patch Changes

- f19a84c: Revisión de los textos en inglés: glosario fijo de términos hidrológicos y meteorológicos, y redacción más clara en algunos controles (paso de tiempo anterior y siguiente, orientar al norte, cortinilla, perfil de elevación, umbral enfocado, masa de agua en la búsqueda de direcciones). Un test comprueba que el inglés tiene las mismas claves, parámetros y puntuación final que el español y que ningún texto se queda sin traducir.
- 1dfd2c3: El README pasa a estar en inglés (el que muestran npm y GitHub); la versión en español sigue en `README.es.md`, en GitHub.

## 1.0.0

### Major Changes

- e74a76c: Primera versión estable. Desde aquí, la API pública (componentes, props, eventos, slots, tipos y tokens `--gb-*`) sigue el versionado semántico: un cambio incompatible solo llega con una versión mayor.

  Para actualizar desde la 0.3.0, el único cambio incompatible es que las gráficas dejan de admitir ApexCharts (más abajo se explica cómo cambiar de motor). Si no lo usas, no tienes que tocar nada.

### Minor Changes

- faccfad: Los widgets del mapa que son botones tienen tres tamaños con la nueva prop `size`: `'sm'` (32 px), `'md'` (40 px, por defecto, como hasta ahora) y `'lg'` (48 px). La tienen `GBMapZoomControls`, `GBMapMeasure`, `GBMapLocateButton`, `GBMapGoToCoordinates`, `GBMapReverseGeocode`, `GBMapAddressSearch`, `GBMapElevationProfile`, `GBMapFullscreenButton`, `GBMapExport`, `GBMapMinimap` (su botón de plegar) y `GBMapButtonToggle` (el texto y su margen). Nuevo tipo `MapButtonSize`.
- ef620ac: `GBMap` admite un popup personalizado sobre los elementos de cualquier capa con su slot `#popup`, que recibe `feature`, `properties`, `layer`, `coordinates` y `close`, y pinta lo que quiera el proyecto: componentes propios, gráficas, botones... Lo pinta Vue, así que es igual en Leaflet y en MapLibre. Si el slot no pinta nada para un elemento, no sale popup.

  Nueva prop `popupTrigger` (`'click'` por defecto, o `'hover'`). El popup apunta al elemento con una flecha, lo sigue al mover el mapa y no se sale por los bordes. Se cierra con su botón, con Esc, con `close()` o con un clic fuera, y mientras está abierto el elemento se marca como seleccionado. Nuevos tipos `MapPopupSlotProps` y `MapPopupTrigger`.

- 03664c2: Las gráficas dejan de admitir ApexCharts: `GBChart`, `GBHydrographChart` y `GBPrecipitationChart` funcionan con ECharts (por defecto) o Chart.js. ApexCharts necesitaba licencia comercial para muchas organizaciones y no permitía redistribuirlo dentro de otro producto.

  ⚠️ `ChartLibrary` ya solo acepta `'echarts' | 'chartjs'`. Si usabas `chart-library="apexcharts"`, cámbialo por `"echarts"` o `"chartjs"` (los props son los mismos) y desinstala `apexcharts`. Si usabas `nativeOptions` con ApexCharts, tendrás que reescribirlo para el motor nuevo.

- 0bc6868: `GBMapTimeControls` tiene las mismas props de apariencia que `GBMapTimeRangeControls`: `trackColor` (color de la barra de fondo) y `dateFormat`, `timeFormat` y `limitsFormat` (formatos de la fecha, la hora y los límites: un preset, opciones de `Intl` o un patrón de date-fns). Con `timeFormat: false` no se muestra la hora.

  Su barra deja de pintarla el navegador, que elegía el color según el acento (casi negra en tema claro con algunos): ahora usa el color de borde del tema y se ve igual en los dos controles.

- 559ba09: `GBMapTimeRangeControls` se ve ahora como `GBMapTimeControls`: mismo ancho (720 px; 480 px en los laterales), misma barra (8 px) y mismos manejadores (16 px), centrados sobre ella. La barra de fondo, que no se veía, se pinta entera, y el foco del teclado se marca en el manejador que se mueve.

  Nuevas props: `trackColor` (color de la barra de fondo) y `dateFormat`, `timeFormat` y `limitsFormat` (formatos de la fecha, la hora y los límites: un preset, opciones de `Intl` o un patrón de date-fns). Con `timeFormat: false` no se muestra la hora.

### Patch Changes

- 93c2adc: `GBMapMinimap` lleva un marco alrededor del mapa pequeño, para que no se confunda con el mapa de detrás. Con él, ocupa 8 px más que `width` × `height`.
- 062e025: La opción bajo el ratón o el teclado de `GBMenu`, `GBSelect` y `GBSearchInput` se marca solo con el fondo, sin la barra azul de la izquierda. El fondo es algo más fuerte, para que se vea bien al moverse con el teclado, y en los modos de alto contraste del sistema lleva un contorno. El texto secundario de esa opción toma el color normal, para que se lea bien sobre el fondo.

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
