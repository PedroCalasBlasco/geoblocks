# ADR 0003 — Estilo de las capas

- **Estado**: Aceptada
- **Fecha**: 2026-12-07

## Contexto

- Antes de este ADR, el estilo de una capa vectorial dependía del motor:
  - en Leaflet era una función (`options.style`, `options.pointToLayer`) que devolvía las opciones de Leaflet;
  - MapLibre la ignoraba y pintaba todo con un azul fijo.
- Así, un mismo `LayerConfig` se veía distinto en cada motor.
- Al ser una función, el estilo no se podía guardar ni mandar desde un backend. La leyenda tampoco podía leerlo, ni el playground editarlo.

## Decisión

Las capas vectoriales se pintan con un **`LayerStyle`**: un objeto JSON, sin funciones, en `LayerConfig.style`. El flujo es el mismo que en las gráficas ([ADR 0001](0001-motores-graficas.md)):

1. `resolveLayerStyle` (`src/map/layers/style/resolve.ts`) hace todo lo común:
   - pone los valores por defecto;
   - mezcla las reglas con el estilo de la capa;
   - resuelve los colores con el tema del mapa, porque los motores no entienden `var(--gb-*)` ni `light-dark()`.
2. Una traducción pura por motor:
   - **MapLibre** (`style/maplibre.ts`): pasa los valores a expresiones (`match`, `step`, `interpolate`) y crea un grupo de capas por regla, con su `filter`. La selección va por `feature-state`.
   - **Leaflet** (`style/leaflet.ts`): evalúa cada elemento en JS con `evaluateStyleValue` y `matchesFilter`, con la misma semántica que esas expresiones.
3. `GBMap` resuelve los colores con su contenedor (`useMapColors`). Cuando cambia el tema, repinta las capas con `restyle`, sin volver a pedir sus datos.

El lenguaje se queda en lo que los dos motores pueden pintar igual. Para que el resultado coincida:

- **Categorías**: se comparan como texto en los dos motores (`to-string` en MapLibre).
- **Valores numéricos que faltan**: en clases y rampas usan el valor por defecto o la primera parada, en vez de dar error en MapLibre.
- **Zoom**: en MapLibre solo puede ir en el primer nivel de una expresión. La opacidad de la capa y el estado seleccionado se aplican a cada parada.
- **Selección**: el elemento crece 2 px y gana un borde blanco (puntos) o un brillo (líneas y bordes). Es relativa a su estilo, no un tamaño fijo.

### Marcadores e iconos (PR 4)

`point.type: 'marker'` (una forma con un icono dentro) y `'icon'` (solo el icono) salen de una geometría común, `utils/markerSymbol.ts`: a partir del mismo `MarkerSymbol` (forma, ancho, colores, borde, trazado del icono, ancla y brillo), Leaflet lo pinta como SVG y MapLibre como imagen.

- **Leaflet**: un `L.marker` con un `L.divIcon` que lleva el SVG (`markerSvg`). Los colores y los trazados se escapan, porque el estilo puede venir de un backend.
- **MapLibre**: una capa `symbol` cuyo `icon-image` es una expresión que compone un id con todo el marcador (`gb-marker|pin|28|rgba(...)|...`). La imagen se dibuja en un canvas la primera vez que MapLibre la pide (`setMissingStyleImageResolver`), y la caché es la del propio mapa. Así sirve cualquier color calculado, también una rampa, sin componer de antemano todas las combinaciones.
- **Caja centrada en el ancla**: la punta del pin (o el centro) queda en el centro de la imagen. Los dos motores colocan y giran el marcador por su centro, sin desplazamientos que dependan del grosor del borde.
- **Selección**: `icon-image` es de `layout`, y ahí MapLibre no admite `feature-state`. Por eso hay una segunda capa con la imagen del seleccionado (4 px más ancha, borde blanco y el brillo del color primario), visible solo en él por `icon-opacity`.
- **Zoom**: el id de la imagen es una expresión anidada, y en MapLibre el zoom solo puede ir en el primer nivel. Por eso los colores y el borde de un marcador no pueden depender del zoom (`resolveLayerStyle` da un error claro, en los dos motores). El tamaño sí puede: la imagen se compone al mayor tamaño y `icon-size` la escala; Leaflet escala el SVG igual.
- **Iconos**: solo trazados SVG, también como nombres que `provideIcons` traduce a `{ path }`. Un componente o una fuente de iconos no se pueden convertir en imagen; en Leaflet sí se podrían pintar, pero entonces el mismo estilo se vería distinto en cada motor.
- **Por qué no imágenes SDF**: una imagen SDF admite un solo color. Un marcador con dos (forma e icono) necesitaría dos capas, y los iconos de los marcadores de atrás se pintarían encima de las formas de los de delante.

### Etiquetas (PR 5)

`label` pone un texto en cada elemento. La plantilla (`'{nombre} ({caudal} m³/s)'`) se divide una vez en trozos (`utils/labelText.ts`): MapLibre la recibe como expresión (`concat` con `number-format` para los números) y Leaflet la escribe en JS con `formatNumber`. Los dos usan `Intl` con el idioma de `provideLocale`, así que escriben lo mismo.

- **Sin servidor de glifos**: desde MapLibre 5.11, si el estilo del mapa no tiene `glyphs`, el texto se dibuja con las fuentes del navegador (TinySDF). `text-font` se lee como una lista de familias CSS: las del sistema, como el resto de la interfaz. La negrita va con un primer nombre que contiene `Bold` (MapLibre lee el grosor de ahí) y que no empieza por `system-ui`, porque MapLibre no pone comillas y una palabra clave genérica no vale dentro de un nombre. Así no hace falta servir PBF de glifos ni una alternativa HTML en MapLibre. Si el mapa base es un estilo vectorial con sus propios `glyphs`, sus fuentes mandan: es un caso que no se da con los mapas base de la librería.
- **Una capa `symbol` por geometría**: `symbol-placement` es de `layout` y no admite expresiones. Puntos con `text-anchor` (el contrario de `position`) y `text-radial-offset`; líneas con `line-center`; polígonos con colocación de punto, que MapLibre pone en el polo de inaccesibilidad. Van encima de todas las geometrías de la capa y no reciben clics.
- **Separación en ems**: `text-radial-offset` va en ems del tamaño de letra. Con un tamaño por zoom, la división por el tamaño se hace en cada parada, y entre paradas se interpola en ems. `resolveLayerStyle` da la separación ya en ems (`offsetEm`), y Leaflet la convierte a píxeles con el mismo valor: los dos motores coinciden en cualquier zoom.
- **Leaflet**: texto HTML en un pane propio (`<id>-labels`, por encima de los marcadores), que el recorte de la capa también recorta. Al terminar cada movimiento se miden las etiquetas que caen en pantalla (con un canvas, sin tocar el DOM) y se colocan en orden, ocultando las que chocan con otra ya colocada (`utils/labelPlacement.ts`, con el mismo margen de 2 px que `text-padding`). El centro de las líneas y el polo de los polígonos se calculan una vez en píxeles del zoom 0, porque la proyección conserva los ángulos y escala igual en todos los zooms. El polo es el algoritmo de cuadrículas de `polylabel`, escrito aquí para no añadir una dependencia.
- **Halo**: en Leaflet, sombras sin difuminar alrededor del texto (`text-shadow`), que funcionan en todos los navegadores.

### Estados (PR 6)

`states` da el aspecto de tres estados: `hover` (bajo el puntero o señalado desde fuera), `selected` y `dimmed` (el resto, mientras hay selección). `resolveLayerStyle` mezcla los campos de cada uno sobre sus valores por defecto, y los dos motores aplican la misma prioridad: seleccionado, señalado (si la capa tiene ese estado) y atenuado (si tiene selección y atenúa). `engines.spec.ts` comprueba la paridad en todas las combinaciones.

- **MapLibre**: `selected` y `hover` son `feature-state`, así que cambiar de elemento no repinta nada. Cada valor del `paint` es un `case` por estado, y si todos los estados dan lo mismo se queda en el valor sin `case`. El atenuado no puede ser un `feature-state`: afecta a todos los elementos menos uno. Es una constante de la capa (`isDimming`) y, cuando la capa pasa a tener selección o deja de tenerla, vuelve a aplicar su `paint` (solo si el estilo atenúa).
- **Marcadores en MapLibre**: `icon-image` es de `layout` y no admite `feature-state`. Hay tres capas: la normal (con la imagen atenuada mientras se atenúa), la del señalado y la del seleccionado, visibles por `icon-opacity`. Nunca se ven dos a la vez sobre el mismo elemento, y solo la normal recibe clics.
- **Leaflet**: cada sub-capa se repinta con su estado (`setStyle` o un icono nuevo). El brillo de los trazados va por CSS: una clase y el color en `--gb-feature-glow`, porque Leaflet no tiene sombras. Al atenuar o dejar de atenuar se repinta toda la capa.
- **Un solo señalado en el mapa**: la capa no se pone el estado `hover` sola. Avisa del elemento bajo el puntero (`onFeatureHovered`) y el gestor de capas lo pone y quita el anterior, también en otra capa. Así el puntero y `setHoveredFeature` usan el mismo camino. La salida de una capa que ya no tiene el señalado no cuenta: el puntero ha pasado a otra que avisó antes.
- **Sin transiciones**: los cambios de estado son inmediatos en los dos motores. En MapLibre las transiciones de `paint` no se aplican a cambios de `feature-state`, y en Leaflet se verían distintas.
- **Tooltip**: lo pinta `GBMap` en HTML, igual para los dos motores. Sigue al puntero con `onPointer` y `project` del adaptador, y escribe la plantilla con `formatLabelText`, como las etiquetas de Leaflet.

### Grupos de puntos (PR 7)

`cluster` junta los puntos cercanos. Los dos motores usan el mismo algoritmo, supercluster: MapLibre lo trae dentro de su fuente GeoJSON, y Leaflet lo carga con `import()` (dependencia opcional, solo para capas que agrupan). `resolveCluster` (`style/cluster.ts`) resuelve los valores por defecto, los agregados y el anillo, y lanza un error si un valor depende del zoom: el grupo existe en un zoom entero de supercluster y en MapLibre `clusterProperties` no puede depender del zoom.

- **Agregados**: `sum`, `max` y `min` de una propiedad, contando solo números. Un punto sin número aporta el neutro de la operación (0, −`MAX_VALUE`, `MAX_VALUE`), así que no cambia el resultado. En MapLibre es `clusterProperties` (un `case` con `typeof` y la operación); en Leaflet, el `map` y `reduce` de supercluster con las mismas reglas (`clusterPointValues`, `mergeClusterValues`). `maplibreCluster.spec.ts` evalúa las dos cosas con el evaluador de MapLibre.
- **Anillo**: cada categoría cuenta sus puntos en una propiedad interna (`gb_donut_<i>`), comparando como texto, como `match`; el resto es `point_count` menos la suma. En MapLibre el grupo con anillo es una capa `symbol` cuya `icon-image` es un id que lleva todo lo necesario para dibujarlo (`gb-cluster|radio|color|…|n~color|…`), construido con `concat`. La imagen se dibuja la primera vez que MapLibre la pide, con el mismo resolutor que los marcadores. Sin anillo, una capa `circle`. Leaflet pinta un `divIcon` con el SVG del mismo símbolo (`utils/clusterSymbol.ts`) y el número encima.
- **Número**: `clusterCountText` en Leaflet y `number-format` en MapLibre, con el idioma activo. `number-format` descarta `max-fraction-digits: 0` (lo toma por falso y deja tres decimales), así que sin decimales se redondea antes. Lo mismo pasaba en las etiquetas con `decimals: 0`, y se corrigió aquí.
- **Solo puntos**: el `filter` de una fuente GeoJSON de MapLibre evalúa el GeoJSON tal cual, donde `['geometry-type']` vale `'Feature'`; por eso los puntos se filtran en JS antes de crear la fuente (con una URL, se descarga antes). Leaflet agrupa los mismos puntos.
- **Leaflet**: al terminar cada movimiento se piden a supercluster los grupos de la vista (con un margen) y se vuelven a crear las sub-capas. Por eso los estados guardan el elemento, no su sub-capa, y lo vuelven a encontrar por identidad o por `id`. Las etiquetas solo se ponen a los puntos que se ven sueltos.
- **Sin estados**: los grupos no se seleccionan ni se señalan. Un clic acerca el mapa con el zoom de expansión del grupo (sin animación si el sistema pide reducir el movimiento).

### Mapa de calor (PR 7b)

`heatmap` pinta la densidad de los puntos. `resolveHeatmap` (`style/heatmap.ts`) resuelve los valores por defecto y los colores, y lanza un error si se combina con `cluster`, si el radio, la intensidad o la opacidad dependen de los datos (MapLibre solo los admite por zoom) o si la rampa no tiene al menos dos paradas entre 0 y 1.

- **MapLibre**: su capa `heatmap`, debajo del resto. Con `maxZoom`, la capa de calor lleva `maxzoom` y las demás `minzoom` con ese valor (o el suyo, si es mayor); sin él, no hay más capas. El peso negativo se recorta a 0 (en cada parada si cambia con el zoom, porque `['zoom']` tiene que quedar fuera).
- **Leaflet, sin dependencias**: `leaflet.heat` y similares calculan la densidad de otra forma. `utils/heatmap.ts` repite la del shader de MapLibre: cada punto suma `peso · intensidad · 0,3989 · exp(−4,5 · d²)`, con `d` la distancia en radios, hasta donde baja de 1/255/16. La densidad se recorta a [0, 1] y se colorea con una rampa de 256 colores. Se dibuja en un canvas de un pane propio (`<id>-heatmap`, por debajo de las capas vectoriales) al terminar cada movimiento, y se oculta durante la animación del zoom.
- **Rampa sin premultiplicar**: la expresión `interpolate` de MapLibre mezcla los canales tal cual (comprobado con su evaluador), así que un tramo desde negro transparente oscurece el borde de las manchas. Leaflet mezcla igual, y la rampa por defecto empieza en su primer color con opacidad 0 para no dejar un halo gris.
- **Paridad**: `maplibreHeatmap.spec.ts` evalúa radio, peso, intensidad, opacidad y color de la capa de MapLibre y los compara con lo que usa Leaflet.
- **Leyenda**: una rampa de densidad. Sus colores pueden ser tokens que solo resuelve el navegador, así que entre paradas se mezclan con `color-mix(in srgb, …)`.

### Líneas (PR 8)

`casing`, `arrows` y `gradient` decoran las líneas. `style/line.ts` resuelve los valores por defecto y lanza un error si el borde es negativo, si la separación de las flechas no es positiva, si su color depende del zoom (va en la imagen, como en los marcadores), si el degradado se combina con `dash` (MapLibre no pinta los dos) o si sus posiciones no van de 0 a 1 en orden estrictamente creciente (lo exige `interpolate`).

- **Borde**: en MapLibre, una capa `line` entre el brillo y la línea, con `line-width` igual al de la línea más el crecimiento del estado más dos veces el borde, y la misma opacidad. Recibe clics. En Leaflet, otro trazado en un grupo que la capa añade al mapa antes que sus trazados, en el mismo `overlayPane`: así queda debajo sin crear otro renderer (ver `setLayerAttached`). El del elemento señalado o seleccionado sube con él.
- **Flechas**: en MapLibre, una capa `symbol` con `symbol-placement: line`, encima de todas las líneas de la capa y debajo de las etiquetas. La imagen se pide por un id con el color (`gb-line-arrow|<color>`) y se dibuja la primera vez con el mismo resolutor que los marcadores. En Leaflet, `placeAlongLine` (`utils/lineArrow.ts`) reparte las flechas en píxeles del zoom actual (la primera a media separación) y se pintan como marcadores en un pane propio (`<id>-arrows`, z-index 450), solo cerca de la vista. Se recolocan al terminar cada movimiento.
- **Degradado**: en MapLibre, `line-gradient` con `line-progress`, que necesita `lineMetrics: true` en la fuente GeoJSON (se pone solo si alguna línea tiene degradado). Leaflet no tiene degradados a lo largo de un trazado: `splitByProgress` (`utils/lineProgress.ts`) parte cada línea en 32 trozos de la misma longitud proyectada y cada uno se pinta con el color de su centro (`lineGradientColorAt`, la misma interpolación RGB que MapLibre). El trazado de la línea queda transparente encima para recibir los clics, y el brillo pasa a los trozos.
- **Paridad**: `maplibreLines.spec.ts` evalúa con el evaluador de MapLibre el grosor, la opacidad y el color del borde; la imagen, el tamaño y la opacidad de las flechas, y el color del degradado a lo largo de la línea, y los compara con `LeafletStyler.lineDecoration`.
- **Recorte**: el grupo del borde y el degradado se registra con su capa (`lineDecorationGroupOf`) y se recorta elemento a elemento como ella; el pane de las flechas, entero.

### Tramas y extrusión (PR 8b)

`pattern` y `extrusion` amplían los polígonos. Las tramas eran de las gráficas (`charts/core/patterns.ts`) y pasan a `core/utils/patterns.ts`, que las describe como formas (`patternShapes`): de ahí salen el canvas de las gráficas y de MapLibre y el `<pattern>` SVG de Leaflet (`patternSvg`), así que son las mismas en todas partes. `style/polygon.ts` lanza un error si la trama es desconocida, si `kind` depende del zoom o se interpola, si su color depende del zoom (va en la imagen, como en los marcadores), si la extrusión se combina con una trama o si su opacidad no va de 0 a 1.

- **Trama en MapLibre**: `fill-pattern` no admite `feature-state` y su imagen tiene que estar en el estilo. Por eso va en una capa `fill` aparte, encima del relleno normal (que conserva el color, la opacidad y los estados), con la tesela sobre fondo transparente y la opacidad de la capa y del estado. La imagen se pide por un id con la trama y el color (`gb-pattern|<trama>|<color>`, calculado con `concat` si dependen de los datos) y la dibuja el mismo resolutor que los marcadores; `'none'` da una tesela vacía.
- **Trama en Leaflet**: SVG no tiene dos rellenos en un trazado, así que el trazado se rellena con `url(#gb-pattern-<hash>)` y la tesela lleva de fondo el color del relleno con su opacidad (la del estado incluida) y encima la trama. El `<pattern>` va en un `<defs class="gb-patterns">` dentro del SVG del renderer de la capa: la exportación serializa cada SVG por separado y así la conserva. Las teselas iguales se comparten (el id es un hash del color, el fondo y la trama) y se vuelven a crear si la capa se oculta y se muestra. `leaflet.vectorgrid` no admite rellenos SVG: en MVT, relleno liso.
- **Extrusión**: en MapLibre, una capa `fill-extrusion` que sustituye al relleno y a la trama, con el color del estado y la opacidad multiplicada por la de la capa y la del estado. Recibe los clics en lugar del relleno. Leaflet no tiene 3D: se ignora y el polígono se pinta plano con su relleno.
- **Leyenda**: `LegendSymbol.pattern` lleva la trama si `kind` es fijo, y la muestra la pinta con degradados CSS (`patternBackground`), porque los colores de la leyenda pueden ser `var()`, que un canvas no resuelve.
- **Paridad**: `maplibrePolygons.spec.ts` evalúa con el evaluador de MapLibre el relleno y la imagen de la trama en cada estado y los compara con la tesela que describe `LeafletStyler`; también la altura, la base, la opacidad y el color de la extrusión.

### Ráster (PR 9)

`raster` ajusta el color de las capas de imagen (WMS, teselas, WMTS y COG): `brightness`, `contrast` y `saturation` (de -1 a 1), `hueRotate` (grados) y `resampling` (`'linear'` o `'nearest'`). `resolveRasterStyle` (`style/raster.ts`) resuelve los valores por defecto y lanza un error si un ajuste se sale de su rango o el remuestreo no es válido. Las capas vectoriales lo ignoran.

- **MapLibre**: las propiedades `raster-*` de la capa `raster`. El brillo se traduce a `raster-brightness-min` (el positivo sube el negro) y `raster-brightness-max` (el negativo baja el blanco).
- **Leaflet, con la misma cuenta**: los filtros CSS (`brightness()`, `contrast()`, `saturate()`, `hue-rotate()`) calculan otra cosa, y el mismo estilo se vería distinto en cada motor. Cada paso del shader ráster de MapLibre (giro del tono, saturación, contraste y brillo) es lineal en el color, así que `rasterColorMatrix` los junta en una matriz de `<feColorMatrix>` con `color-interpolation-filters="sRGB"` (el shader trabaja con los valores sRGB tal cual). El filtro va en un `<svg>` sin tamaño dentro del contenedor del mapa, fuera de `mapPane`, y se aplica con `filter: url(#…)` al pane de la capa. `'nearest'` es `image-rendering: pixelated` en el pane. El contraste 1 (un umbral puro, de factor infinito) se aproxima con 0,999, que da el mismo color en 8 bits.
- **Exportación en Leaflet**: un canvas no aplica el filtro CSS del pane, así que la captura lee la matriz del `<feColorMatrix>` y la aplica a los píxeles de cada tesela antes de dibujarla.
- **Rampas de COG**: `colorScale.colors` admite una rampa con nombre (`'seq'`, `'div'`, `'precipitacion'`, `'temperatura'`, `'elevacion'`) y `breaks`, clases de color fijo. Son hexadecimales fijos y no `var(--gb-*)`: el color se calcula píxel a píxel fuera del DOM, y un dato ráster debe pintarse igual en claro y en oscuro. `seq` y `div` son los colores claros de los tokens. `createColorScale` resuelve la escala una vez (antes era cada píxel), y la usan los dos motores y la leyenda.
- **Leyenda de COG**: una rampa o una fila por clase, con los números en el idioma activo y los colores con los ajustes de `raster` aplicados (`adjustRasterColor`), como se ven en el mapa.
- **WMS**: `sldBody` manda un SLD del cliente (`SLD_BODY`) con cada `GetMap` y con `GetLegendGraphic`. Generar el SLD a partir de un `LayerStyle` queda fuera: el plan lo dejaba como opcional.
- **Paridad**: `raster.spec.ts` copia el shader de MapLibre (`raster.fragment.glsl`) y comprueba que la matriz da el mismo color, también en 8 bits con el contraste máximo.

### Animaciones (PR 10)

Cada efecto animado va en su simbolizador, como el borde o las flechas: `line.flow` (trazos que avanzan a lo largo de la línea) y `point.pulse` (un disco que sale del punto, crece y se desvanece). Así una regla puede limitarlo a unos elementos (que solo laten las estaciones en aviso rojo), cosa imposible con un efecto a nivel de capa. A nivel de capa solo queda el control `animation: { speed, paused }`, y en `GBMap` la prop `animations: 'auto' | 'off'`. El oleaje de las líneas (`line.waves`) llegó aparte, en el PR 10b, porque Leaflet no tiene `line-offset`.

- **Un reloj por mapa** (`utils/animationClock.ts`, `useAnimationClock`): un solo `requestAnimationFrame` para todas las capas, con un límite de fotogramas por suscriptor (30 por defecto). Hay dos formas de pararlo. `pause` (pestaña oculta, mapa fuera de la vista con `IntersectionObserver`) congela el tiempo sin pintar nada. `hold` (movimiento reducido, `animations="off"`, exportación) pinta una vez la **versión quieta** de cada efecto: el patrón sin desplazar y el halo a medio crecer. `captureImage` hace `hold` durante la captura, así que la imagen exportada no depende del instante.
- **Resolución**: `style/line.ts` y `style/pulse.ts` lanzan un error si la velocidad del flujo depende del zoom o es negativa, si el patrón no son dos largos positivos, si el grosor no es positivo, o si el radio o el periodo del pulso no son positivos. `resolveAnimation` exige una velocidad finita y no negativa.
- **Flujo a saltos**: el patrón avanza 16 posiciones por vuelta (`FLOW_PHASE_STEPS`, `utils/lineFlow.ts`). En MapLibre, `line-dasharray` admite datos pero no construye arrays, así que la velocidad según los datos se reparte en como mucho 8 niveles (`FLOW_SPEED_LEVELS`), cada uno con su patrón desplazado ya hecho, y un `step` con los umbrales en el punto medio elige el de cada elemento. Leaflet usa los mismos niveles (`nearestSpeedLevel`, con el empate hacia arriba, como `step`).
- **Flujo en MapLibre**: otra capa `line` discontinua (`<id>-flow`), encima de las líneas y debajo de las flechas, con extremos rectos y sin la transición de `line-dasharray`. En cada fotograma se cambia su `line-dasharray`, solo si cambia.
- **Flujo en Leaflet**: un trazado discontinuo por línea en un grupo del `overlayPane` (un pane propio crearía otro renderer, que Leaflet no limpia bien al quitar el mapa), que sube encima de la capa al mostrarla y tras subir el elemento seleccionado o señalado. Solo cambia `stroke-dashoffset`: `flowDashOffset` da el desplazamiento que pinta los mismos trazos que el patrón desplazado de MapLibre.
- **Efectos en ciclo**: el pulso y el oleaje se repiten en vueltas de 24 posiciones (`utils/animationPhase.ts`), y su versión quieta es la de media vuelta. En MapLibre, cada capa de un efecto en ciclo (`MaplibreCycleLayer`) da su `paint` para cada fase.
- **Pulso**: parte del borde del símbolo (el radio del círculo, o la mitad del ancho del marcador o del icono, con lo que crece el estado) y la opacidad va de la mitad de la del punto a 0. En MapLibre es una capa `circle` (`<id>-pulse`) debajo de todo lo de la capa, cuyo `circle-radius` y `circle-opacity` cambian en cada fotograma; en Leaflet, un círculo por punto debajo de los puntos, que se repinta solo cuando cambia la fase. Con grupos, solo laten los puntos sueltos.
- **Paridad**: `lineFlow.spec.ts` comprueba que el `stroke-dashoffset` y el patrón desplazado pintan los mismos puntos de la línea en cada posición; `maplibreLines.spec.ts`, el nivel de velocidad que elige el `step` con el evaluador real, `maplibrePulse.spec.ts`, el radio y la opacidad del pulso en cada fase, estado y zoom frente a `LeafletStyler.pointPulse`, y `maplibreWaves.spec.ts`, el desplazamiento y la opacidad de cada onda frente a `LeafletStyler.lineWaves`.
- **Oleaje** (PR 10b): `count` ondas separadas `spacing` px que salen del borde de la línea hacia `side` (según el sentido de dibujo) y se desvanecen; en cada vuelta cada onda ocupa el sitio de la siguiente, así que el ciclo empalma (`waveRings`, `utils/lineWaves.ts`). Parten del borde: la mitad del grosor de la línea, sin lo que suman los estados. En MapLibre, una capa `line` por onda (`<id>-wave-N`) debajo de todo lo de la capa, con `line-offset` y `line-opacity` según la fase. Leaflet no tiene `line-offset`: `offsetPolyline` desplaza la línea en píxeles del zoom actual, con esquinas en inglete que pasan a bisel más allá de 2 veces la distancia (como `line-miter-limit`), y cada geometría se guarda por distancia hasta el siguiente cambio de zoom.
- **Recorte**: los grupos del flujo, del pulso y del oleaje se registran con su capa (`lineFlowGroupOf`, `pointPulseGroupOf`, `lineWavesGroupOf`) y se recortan elemento a elemento como ella.

### Campos de vectores (PR 11)

Una capa nueva, `'vectorfield'`, pinta partículas que siguen un campo de vectores (viento, corrientes) con código propio en un canvas 2D, sin dependencias. Se separan los datos del aspecto, como en el resto de capas: `options` solo lleva los datos (`data`: la URL de un JSON, una rejilla `VectorFieldGrid` `{ bbox, width, height, u, v }`, los dos registros de grib2json o un PNG codificado `VectorFieldImage`, con rojo = u, verde = v y alfa 0 = sin dato) y `attribution`. El aspecto va en `LayerStyle.particles`: `color` (fijo o según `'speed'`), `width`, `density` (partículas por cada 100 × 100 px), `trail` (lo que queda de la estela en cada fotograma, de 0 a menos de 1) y `speed`. Así el estilo se edita, se valida y da la leyenda como cualquier otro, y `animation: { speed, paused }` y el reloj del mapa valen igual.

- **Datos** (`utils/vectorField.ts`, `layers/vectorFieldData.ts`): la rejilla se muestrea con interpolación bilineal, sin contar los vecinos que no pesan (un borde no da `NaN`), y da la vuelta al mundo si la rejilla abarca 360°. El PNG se lee en un canvas con CORS.
- **Simulación** (`utils/particles.ts`): pura y con el azar inyectable. Cada partícula nace en un píxel con dato, vive de 1 a 3 s y avanza `u, −v` × 4 px/s por unidad × `speed` × `animation.speed`. Renace si envejece, si sale del canvas o si se queda sin dato. Un paso nunca simula más de 0,1 s (tras una pestaña oculta).
- **Pintado común** (`layers/particleCanvas.ts`): las estelas salen de no borrar el canvas. En cada fotograma, lo pintado se desvanece con `destination-in` y la opacidad `trail`, y encima va el tramo nuevo de cada partícula. El color según la velocidad se reparte en 16 tramos de 0 a la velocidad máxima del campo, con un trazo por tramo y no por partícula. Como máximo 8000 partículas. La versión quieta son unas estelas cortas (12 pasos) pintadas una vez.
- **Leaflet** (`layers/leafletVectorField.ts`): un canvas del tamaño del mapa en el pane de la capa. Al arrastrar se mueve con el pane; al terminar cada movimiento se recoloca en la esquina de la vista y se siembra de nuevo. Se oculta durante la animación del zoom (`leaflet-zoom-hide`). El recorte y la exportación lo tratan como a cualquier capa ráster con pane propio.
- **MapLibre** (`layers/maplibreVectorField.ts`): el canvas es una fuente `canvas` con una capa `raster`, así que el orden, el recorte (`maplibreClip`) y la exportación salen solos. Cubre el rectángulo de Mercator que envuelve las cuatro esquinas de la vista (también con el mapa girado o inclinado), a la escala del mapa y con un tope de 2 veces el lado del mapa. MapLibre solo sube el canvas mientras la fuente «reproduce», y entonces repinta el mapa en cada fotograma del navegador. Para ir al ritmo del reloj, la fuente se crea con `animate: false` y cada fotograma pintado se sube con `play()` + `pause()`, que sube en el acto. Tras recolocarla, reproduce hasta el siguiente repintado, porque hasta entonces no tiene dónde subirlo. La atribución se pone en la fuente ya creada, porque la especificación de `canvas` no la tiene.
- **Resolución** (`style/particles.ts`): lanza un error si el grosor o la densidad no son positivos, si la velocidad es negativa, si `trail` no está en [0, 1) o si el color depende del zoom. El estilo se comprueba antes de descargar los datos. (Hasta el PR 13 el color solo podía depender de `'speed'`.)
- **Leyenda** (`legend/vectorfield.ts`): las partículas se explican como una línea con su color y su grosor, así que un color por velocidad da la misma rampa o las mismas clases que `legendFromStyle`.

### Bandas, dirección y máscara de los campos de vectores (PR 13)

Primer PR de la fase 9 del plan (efectos de campo: oleaje en la costa, corrientes, nubes...). Prepara la capa `'vectorfield'` para datos que no son viento: más valores por celda, dirección en grados y dónde vale el campo. Todo lo nuevo va en `options`, porque dice qué datos hay y dónde valen, no cómo se pintan.

- **Bandas** (`VectorFieldGrid.values`): valores con nombre por celda, en el orden de `u` (altura de ola, periodo, calado...). El PNG codificado puede traer una en el canal azul (`blue: { band, range }`). `speed` está reservado: es la velocidad de `u` y `v`. Los registros de grib2json siguen trayendo solo `u` y `v`.
- **Color por banda**: `particles.color` puede depender de `'speed'` o de cualquier banda. La escala se reparte en 16 tramos del mínimo al máximo de esa propiedad en el campo (`VectorField.ranges`; para `speed`, de 0 a la máxima, como antes), y un tramo sin dato no se pinta. Qué bandas hay solo se sabe al tener los datos: `assertParticleBand` lo comprueba tras cargarlos y en cada `restyle`, con un error que dice qué bandas hay.
- **Dirección por grados** (`options.direction: { band, convention, magnitude? }`): lo habitual en oleaje y viento. `u` y `v` se calculan en cada celda al leer la rejilla (desde el norte, en el sentido de las agujas del reloj; `'from'` gira 180°), y no al muestrear: así la interpolación bilineal no cruza el salto de 359° a 0°. Sin `magnitude`, los vectores miden 1. Con `direction`, la rejilla no necesita `u` ni `v`.
- **Umbral** (`mask.threshold: { band, min?, max? }`, ambos incluidos): las celdas que no lo pasan quedan sin dato al leer la rejilla, igual que un `null`. Como la interpolación necesita las cuatro vecinas con dato, el borde se encoge como mucho una celda.
- **Máscara geométrica** (`utils/fieldMask.ts`): `inside` y `outside` (polígonos) y `coast` con `width` en metros (2000 por defecto). Con líneas, la franja va a los dos lados; con polígonos de tierra, solo por fuera, y sus bordes también cuentan como costa (el polígono tiene que cerrarse fuera de la rejilla). Las condiciones se cumplen todas a la vez. El GeoJSON se pasa a Mercator al cargar la capa (y antes de descargar los datos, para que un error salga en el acto), y se rasteriza una vez por vista, al recolocar el canvas, a celdas de 2 px: relleno par-impar por filas para los polígonos y cápsulas alrededor de cada tramo de costa, con el radio en píxeles de la latitud del tramo (Mercator estira por 1 / cos φ). Los vértices a menos de una celda se saltan. Es JS puro, sin canvas: igual en los dos motores y probado sin navegador. Se repite en las copias del mundo que tocan la vista.
- **Partículas**: lo que tapa la máscara cuenta como sin dato. Una partícula no nace ahí y renace si entra; como mucho pinta un paso dentro del borde. No hace falta recortar el canvas.
- **Por qué no una máscara de píxeles en el canvas**: recortar lo pintado con `destination-in` en cada fotograma costaría un compuesto de todo el canvas y dejaría partículas vivas (y gastando) bajo la máscara. Y comprobar punto en polígono por partícula y fotograma sería demasiado caro con costas detalladas.
- **Fuera de la librería**: leer NetCDF (Copernicus Marine, Puertos del Estado) pediría una dependencia pesada. El proyecto lo convierte a la rejilla JSON o a un PNG codificado, como se hace con grib2json.

### Crestas de oleaje (PR 14)

Segundo PR de la fase 9. Las partículas enseñan hacia dónde va el oleaje, pero no parecen olas que llegan y rompen en la costa. `LayerStyle.crests` cambia las partículas de una capa `'vectorfield'` por crestas: frentes rectos mar adentro que, en la franja somera junto a la costa, frenan, giran hasta llegar casi de frente a la orilla, se juntan y rompen en espuma. Es una aproximación visual creíble, no un modelo de oleaje. Va en el estilo porque es cómo se pinta el campo; los datos y la costa siguen en `options` (`direction`, `mask.coast`).

- **Estilo** (`style/crests.ts`): `mode` (`'texture'`, `'lines'` o `'both'`, por defecto), `color` (blanco, que se lee igual en los dos temas sobre el mar del mapa base; fijo o por banda, nunca por zoom), `height` (banda de la altura, `'speed'` por defecto), `period` (segundos o banda; 10), `spacing` (px de separación por segundo de periodo; 6), `speed` (1), `shallow` (metros de la franja somera; por defecto, el `width` de `mask.coast`), `foam` (`true`) y `width` (grosor de las líneas; 1,5). Las bandas se comprueban al tener los datos, como el color de las partículas.
- **Una cosa por capa** (`layers/vectorFieldEffect.ts`): una capa pinta partículas o crestas. Con las dos, el error sugiere dos capas con los mismos datos. El canvas es el mismo en los dos motores: `leafletVectorField.ts` y `maplibreVectorField.ts` reciben ahora un `createPainter` y no saben qué se pinta (`FieldPainter`: `setView`, `frame`, `restyle`). Si un `restyle` pasa de partículas a crestas, se cambia de pintor en la misma vista.
- **Tiempo de llegada** (`utils/waveCrests.ts`): una vez por vista, el campo se muestrea en celdas de 3 px y se calcula cuánto tarda el frente en llegar a cada una. Mar adentro (más allá de `shallow`, o sin costa) es la proyección sobre la dirección media de la vista, ponderada por la altura: frentes rectos. En la franja somera, el camino más rápido (Dijkstra con 16 vecinos, un error de ~2,5 %) con una velocidad que baja con la raíz de la distancia a la costa, como con la profundidad (`√max(0,06, smoothstep(d / shallow))`), y 6 pasadas de alisado que quitan los dientes de la rejilla. Así las crestas giran, se juntan y rodean los cabos sin resolver ninguna ecuación. La distancia a la costa sale de las mismas cápsulas que la máscara (`coastDistanceField`). Las celdas tapadas también cuentan para el camino, para que la máscara no haga de pared.
- **Fotograma**: la fase de cada celda es `frac((avance − llegada) / separación)`. El perfil (`exp(−7s) + 0,5·s¹⁴`) da una cresta brillante con una espalda larga y un frente empinado. La fuerza crece con la altura y, al acercarse a la orilla, con el asomeramiento. En la rompiente (6 px + 4,4 px por metro de altura), cada cresta que pasa suma espuma, que se deshace con el tiempo y se rompe en jirones con dos octavas de ruido. La textura se escribe en un canvas pequeño (un píxel por celda) que se dibuja estirado y suavizado. Las líneas son las isolíneas del tiempo de llegada que coinciden con una cresta (marching squares), agrupadas por color y por cercanía a la costa: más gruesas y opacas junto a la orilla. Quieto, se pinta un instante con la espuma de 3 s.
- **El periodo y la separación son de la vista**: el periodo medio fija el ritmo (10 s de periodo son 3,2 s de animación) y la separación en pantalla. Con un periodo por celda, las crestas se cortarían donde cambia.
- **Por qué no partículas con otra forma**: el prototipo con partículas a lo largo de la costa no se leía como oleaje. Las crestas necesitan un frente continuo que se curva, y eso pide un tiempo de llegada por celda, no trayectorias sueltas.
- **Para un PR 14b**: oleaje sintético que nace de la costa sin rejilla y dos sistemas de oleaje (mar de viento y mar de fondo) a la vez.

### Flechas, barbas y líneas de corriente (PR 17)

Tercer PR de la fase 9: la versión quieta de un campo, que sirve para exportar, imprimir y leer valores. Tres simbolizadores nuevos en `LayerStyle` (`arrows`, `barbs` y `streamlines`) y un campo calculado como gradiente de una banda escalar (`options.gradient`).

- **Una cosa por capa**: como con las crestas, una capa `'vectorfield'` pinta partículas, crestas, flechas, barbas o líneas de corriente. Si el estilo trae más de una, el error las nombra y sugiere dos capas con los mismos datos. Combinarlas en una capa pediría un segundo canvas en cada motor, porque las estelas de las partículas borran lo que hay debajo; dos capas lo consiguen sin código nuevo.
- **Pintor** (`layers/symbolCanvas.ts`): otro `FieldPainter` en el mismo canvas. Pinta al cambiar la vista o el estilo y devuelve `false` en los demás fotogramas, así que no gasta nada por fotograma (y MapLibre no sube el canvas). Lo tapado por la máscara no se pinta. El color, fijo o por banda, usa la misma escala por tramos que las partículas.
- **Rejilla anclada** (`utils/fieldSymbols.ts`): flechas y barbas van en los centros de una rejilla de `spacing` píxeles anclada a los píxeles de Mercator del zoom, no a la esquina de la vista: al arrastrar no «nadan» sobre el terreno.
- **Flechas**: con `length: 'speed'` (por defecto) el largo va del 35 % al 95 % de la separación según la velocidad respecto a la máxima del campo, y las de menos del 8 % no se pintan; con un número, todas miden eso.
- **Barbas** (convención de la OMM): el asta apunta hacia de dónde viene el viento; la velocidad se pasa a nudos desde `units` (`'m/s'` por defecto) y se redondea a 5. Banderín de 50, barba de 10 y media barba de 5 (que, sola, no va en la punta), y un círculo por debajo de 2,5 nudos. Las barbas van a la derecha del asta mirando hacia su punta (del lado de las bajas) en el hemisferio norte, y al otro lado en el sur, según la latitud de cada una.
- **Líneas de corriente** (`utils/streamlines.ts`, Jobard y Lefer): pasos de Runge-Kutta 2 de 1,5 px hacia atrás y hacia delante desde cada semilla. Una línea se para al salir de la vista, al quedarse sin campo o a menos de `spacing / 2` de otra línea o de sí misma (sin contar sus últimos pasos), y las semillas se toman a `spacing` a los lados de las ya trazadas y, cuando se acaban, de una rejilla. Los puntos van en cubos de `spacing` para buscar vecinos deprisa. Se trazan en cada vista, así que cambian algo al moverse. Color y grosor (de 0,75 a 1,5 veces `width`) cambian a lo largo de la línea según la velocidad, con un trazo por color y tramo de grosor, y una punta cada 90 px.
- **Gradiente** (`options.gradient: { band, toward?, scale? }`, `utils/vectorFieldBands.ts`): `u` y `v` salen al leer la rejilla con diferencias centradas (de un lado en los bordes y junto a los huecos), con los pasos en metros (el de longitud por cos φ de su fila). Apuntan a lo bajo (`toward: 'lower'`, el agua que baja) o a lo alto; el módulo es la pendiente por metro, por `scale` (1000: por kilómetro). No se combina con `direction`. Va en `options` porque dice qué datos hay, como `direction`.

### Líneas de corriente en movimiento (PR 17b)

`streamlines.flow` (`true` o `{ speed }`) mueve las líneas sin dejar de ser una sola cosa por capa: son las mismas líneas, pintadas de otra forma. Se eligió entre dos prototipos (ráfagas con estela o trazos que avanzan, como `line.flow`); las ráfagas se leen mejor como viento y dejan ver la forma del campo.

- **Las líneas se trazan una vez por vista**, como sin `flow`; en cada fotograma solo cambia cómo se pintan. El pintor guarda los trozos de cada línea con su color, su tramo de grosor y su tiempo de viaje.
- **Tiempo de viaje** (`utils/streamlineFlow.ts`): se acumula a lo largo de la línea como distancia entre velocidad (respecto a la máxima, con un mínimo del 15 % para que en las calmas la ráfaga se frene sin pararse). La cabeza de la ráfaga avanza a ritmo fijo en ese tiempo, así que va más deprisa donde el campo es más fuerte. Cada línea lleva un desfase (la razón áurea), para que no latan a la vez.
- **Pintado**: las líneas al 25 % de opacidad y, encima, las ráfagas 1,6 veces más gruesas, con la estela en 8 escalones de opacidad. Los trozos se agrupan por color, grosor y opacidad: unas decenas de trazos por fotograma, no uno por trozo.
- **Versión quieta**: con movimiento reducido, `animations="off"`, el control de la capa en pausa o al exportar, se pinta como sin `flow` (con las puntas de flecha si `arrows`) una sola vez. La velocidad es `flow.speed` por la del control `animation` de la capa.

### Nubes, calima y ceniza (PR 15)

Cuarto PR de la fase 9, tras un prototipo con dos aspectos que se aprobaron los dos: `LayerStyle.clouds` pinta un velo cuya densidad sale de una banda y cuya textura avanza con el viento. Sigue siendo una cosa por capa.

- **La banda es una foto**: la cobertura o la concentración no cambian (para eso, el PR 18 de campos en el tiempo). Lo que se mueve es una textura de ruido de valor con octavas (`utils/cloudTexture.ts`), recortada por la densidad: con `'clouds'`, un umbral que baja cuanta más densidad (al 100 %, casi todo tapado; con poca, jirones); con `'haze'`, la densidad manda y la textura solo la hace variar.
- **Mapa de flujo**: dos capas de la textura avanzan con el viento de cada celda durante un ciclo de 2,5 s, desfasadas medio ciclo, y se mezclan con un peso triangular, de modo que cada una vuelve a empezar cuando no se ve. Así la textura sigue los giros del campo sin estirarse sin fin, cosa que pasaría desplazándola con el tiempo total. Avanza 25 px/s donde el campo llega a su máximo, por `speed` y por el control `animation` de la capa.
- **Anclada al mundo**: el ruido se muestrea en píxeles de Mercator del zoom, no de la pantalla, así que al desplazar el mapa no «nada». La calima se estira (×3) en la dirección del viento medio de la vista y no en la de cada celda: con la local, la textura se abría en abanico donde el viento gira.
- **Pintor** (`layers/cloudCanvas.ts`): al cambiar la vista o el estilo lee, en celdas de 4 px, la densidad (0 fuera de la máscara o sin dato) y el avance por segundo. En cada fotograma escribe la opacidad de cada celda en un canvas pequeño, un píxel por celda, que se dibuja estirado y suavizado como la textura de las crestas; la sombra es otra imagen oscura desplazada 3 × 4 px debajo. Quieto, se pinta una vez un instante fijo.
- **Colores fijos**: el blanco de las nubes y el ocre de la calima no salen de los tokens, porque las nubes y el polvo tienen el mismo color en los dos temas; la sombra es oscura en los dos. `color` no depende de los datos: la densidad ya va en la opacidad.
- **Leyenda**: un relleno del color y la opacidad del velo, con un borde para que el blanco se vea.

### Lluvia y nieve (PR 16)

Quinto PR de la fase 9, tras un prototipo con tres variantes que entraron las tres: `LayerStyle.precipitation` pinta gotas o copos que caen donde una banda dice que llueve. Sigue siendo una cosa por capa.

- **Dos aspectos y una cota**: `look: 'rain'` (trazos inclinados, rápidos y de vida corta) o `'snow'` (copos que caen despacio, se mecen y duran más). Con `snow: { band, below }` el aspecto lo decide cada punto: nieva donde esa banda (la temperatura a 2 m, la cota de nieve) baja del umbral y llueve en el resto. Es lo que pide un parte con nieve en la montaña y lluvia en el valle sin partir el campo en dos capas.
- **La intensidad decide cuántas, no cuánto se mueven**: al cambiar la vista o el estilo se lee, en celdas de 8 px, la fuerza (la banda escalada a `range`, 0 fuera de la máscara o sin dato), si nieva y el arrastre del viento. Las gotas nacen en celdas elegidas con una búsqueda binaria sobre el peso acumulado, que crece con la raíz de la fuerza y tiene un suelo, para que una llovizna se vea. Con más fuerza las gotas son también más largas y más opacas, y los copos más grandes. El total sale del peso por píxel y `density`, con un tope de 8000.
- **Viento**: el arrastre es la velocidad del campo escalada a su máximo; la lluvia se inclina mucho (×1,6) y la nieve poco (×0,45), y la nieve se mece con un seno por copo. La caída es de 70 px/s la lluvia y 16 px/s la nieve, por `speed` y por el control `animation` de la capa.
- **Pintor** (`layers/precipitationCanvas.ts`): cada gota tiene edad y vida; renace en otra celda al acabarla o al salir de la vista. Se pintan agrupadas por aspecto y opacidad (8 pasos), con un trazo por grupo: la lluvia como líneas, y la nieve como círculos blancos con un borde oscuro fino, que los hace visibles sobre un mapa claro. Quieto, se pinta una vez la misma lluvia parada.
- **Colores**: la lluvia sale de la paleta secuencial (`--gb-data-seq-600`, el azul del agua) y la nieve es blanca en los dos temas, como las nubes. Un `color` vale para los dos aspectos.
- **Leyenda**: una línea para la lluvia y un punto con borde para la nieve; con cota de nieve, las dos, con «Lluvia» y «Nieve» en el idioma activo.

### Fotogramas (PR 12)

Otra capa nueva, `'frames'`, enseña una secuencia de fotogramas ráster (radar, satélite) de la que se ve uno, con un fundido al pasar al siguiente. Como en el PR 11, `options` lleva los datos y el aspecto va en el estilo:

- **Datos**: `options.frames` es una lista de `{ time, url }` (teselas XYZ), `{ time, image, bbox }` (imágenes) o `{ time }` con `options.wms` (un WMS temporal), todos del mismo tipo.
- **Fotograma que se ve**: `options.current`, su índice.
- **Aspecto**: `LayerStyle.frames: { fade, preload }`. Los ajustes de `raster` valen para todos los fotogramas.

- **Capa controlada**: la reproducción (play, pausa, velocidad) la lleva `GBMapTimeControls`, enlazado con `v-model` al índice. La capa nunca avanza sola, para que el estado no quede escondido dentro de ella.
- **Actualizar sin recargar**: hasta ahora, `GBMap` descargaba y volvía a cargar una capa con cualquier cambio de su `LayerConfig`. Con eso no habría ni precarga ni fundido. `RenderedLayer.update` aplica un cambio en el sitio si la capa sabe hacerlo (`useLayerManager.updateLayer`, que conserva las capacidades detectadas), y si no, la capa se recarga como antes. Una capa `'frames'` solo lo acepta si cambian `current`, la opacidad o la visibilidad (`canUpdateFramesInPlace`).
- **Huecos fijos** (`utils/frameSlots.ts`): la capa tiene `min(fotogramas, 2 × preload + 1)` capas del motor y carga en ellas el fotograma actual y `preload` a cada lado, dando la vuelta al final. Al avanzar, el hueco del fotograma que queda lejos carga el que entra (`assignFrameSlots`). Así nunca hay más fotogramas cargados que eso, y los ids de las capas del motor no cambian, cosa que necesitan el recorte y el orden de MapLibre. `createFrameController` (`layers/frames.ts`) decide qué hueco carga qué y cuál se ve, igual para los dos motores. Tras un salto lejos, apaga sin fundido el hueco que se veía antes de cargar en él otro fotograma.
- **Fundido**: el hueco nuevo sube a la opacidad de la capa y el anterior baja a 0 en `fade` ms. Es inmediato si las animaciones están quietas (movimiento reducido, `animations="off"`, exportación) o si no hay reloj.
- **Leaflet** (`layers/leafletFrames.ts`): una `tileLayer`, `tileLayer.wms` o `imageOverlay` por hueco, en el pane de la capa, que cambia de fotograma con `setUrl`, `setParams({ time })` o `setUrl` + `setBounds`. El fundido es una transición CSS de la opacidad de su elemento.
- **MapLibre** (`layers/maplibreFrames.ts`): una fuente y una capa `raster` por hueco (`<id>-frame-N-raster`), que cambia de fotograma con `setTiles` o `updateImage`. El fundido es la transición nativa de `raster-opacity`.
- **Capacidades y leyenda**: la capa es temporal, con el rango del primer al último fotograma. Su leyenda es la del WMS (`GetLegendGraphic`) si los fotogramas son de un WMS; con teselas o imágenes no tiene, como Tiles.

## Diferencias entre motores

| Qué | Leaflet | MapLibre |
| --- | --- | --- |
| Valores por zoom | Repinta los elementos al terminar el zoom | Interpolación continua durante el zoom |
| `dash` | En píxeles: se multiplica por el grosor | En múltiplos del grosor (`line-dasharray`) |
| Brillo de los estados | `drop-shadow` en CSS (clase `gb-feature--glow` y `--gb-feature-glow`) | Una capa de brillo bajo cada forma |
| Atenuado | Repinta cada elemento de la capa | Vuelve a aplicar el `paint` de la capa |
| Estados en MVT | No hay: `leaflet.vectorgrid` no repinta un elemento sin id. Solo avisa del clic y del puntero | Sí, si las teselas traen `id` |
| Elemento bajo el puntero en capas que se solapan | El de la capa de encima (Leaflet solo da el evento a ese elemento) | El último que avisa, aunque haya otro debajo |
| MVT con varias geometrías en una sub-capa | `leaflet.vectorgrid` no dice la geometría de cada elemento: se usa la que define el estilo (solo `point` o solo `line`; si no, polígono) | Cada geometría con su estilo |
| Puntos sin `LayerStyle` pero con `options.pointToLayer` (obsoleto) | Se respeta la función | Se ignora |
| Marcadores | Un elemento HTML por marcador: con miles tarda segundos (preset «10 000 marcadores») | Una imagen por combinación, reutilizada |
| Marcadores en MVT | `leaflet.vectorgrid` solo pinta círculos: un círculo de su ancho y color | Marcador completo |
| Brillo del marcador seleccionado | `drop-shadow` en CSS | Dibujado en la imagen con `shadowBlur` |
| Giro de marcadores con el mapa rotado | Leaflet no rota el mapa | El giro es respecto al norte (`icon-rotation-alignment: map`) |
| Colisión de etiquetas | Solo entre las etiquetas de la misma capa; se recalcula al terminar cada movimiento y se ocultan durante la animación del zoom | Entre todas las capas del mapa, de forma continua |
| Etiquetas en MVT | No hay | Sí |
| Etiquetas de polígonos grandes | Una por polígono, en su polo | MapLibre trocea los datos en teselas: el polo es el de cada trozo, y un polígono que cruza teselas puede llevar más de una |
| Prioridad entre etiquetas | El orden de los datos | La de colocación de MapLibre (la capa de encima primero) |
| Grupos de puntos | supercluster, cargado aparte (`supercluster@^9.1`); se recalculan al terminar cada movimiento | Agrupamiento nativo de la fuente, continuo |
| Zoom de los grupos | El de Leaflet (teselas de 256 px) | El de MapLibre (512 px): el mismo `maxZoom` corresponde a una escala distinta, como pasa con `minZoom` de las etiquetas |
| Grupos en MVT | No hay | No hay (solo fuentes GeoJSON) |
| Mapa de calor | Canvas propio con la misma fórmula; se recalcula al terminar cada movimiento y se oculta durante la animación del zoom | Capa `heatmap` nativa, continua |
| Densidad del mapa de calor en el mismo zoom | La de su escala | MapLibre enseña el mapa un nivel más cerca, así que los puntos están más separados y la densidad es menor |
| Mapa de calor en MVT | No hay: se pintan los puntos | Sí |
| Borde de las líneas | Encima de las líneas de las capas anteriores; el de la línea seleccionada sube con ella | Debajo de todas las líneas del mismo grupo de reglas |
| Flechas de las líneas | Marcadores recolocados al terminar cada movimiento; la primera a media separación del principio | Colocación de `symbol-placement: line`, continua y por teselas |
| Degradado de las líneas | 32 trozos con el color de su centro; con opacidad, se nota dónde se solapan sus extremos redondos | `line-gradient` continuo |
| Borde, flechas y degradado en MVT | No hay | Borde y flechas sí; el degradado no (las teselas no guardan `line-progress`) |
| Trama de los polígonos | Un `<pattern>` SVG por combinación de fondo y trama; el fondo es el relleno | Capa `fill-pattern` encima del relleno, con la tesela transparente |
| Trama en MVT | No hay: relleno liso | Sí |
| Extrusión de los polígonos | No hay: polígono plano | Capa `fill-extrusion`, visible con `pitch` |
| Ajustes ráster | Filtro SVG `<feColorMatrix>` en el pane de la capa, con la cuenta del shader de MapLibre | Propiedades `raster-*` |
| Flujo de las líneas | Un trazado por línea; cada fotograma cambia `stroke-dashoffset` de las que cambian | Una capa `line` por grupo de reglas; cada fotograma cambia su `line-dasharray`, que repinta el mapa |
| Pulso de los puntos | Un círculo por punto, repintado uno a uno con cada fase: pensado para decenas de puntos | Una capa `circle` por grupo de reglas; cada fase repinta el mapa |
| Oleaje de las líneas | Cada onda es la línea desplazada en píxeles al terminar el zoom (durante la animación del zoom se escala con el resto); pensado para pocas líneas | `line-offset` nativo, continuo |
| Flujo, pulso y oleaje en MVT | No hay | Sí |
| Remuestreo `'nearest'` | `image-rendering: pixelated` en el pane: solo se nota al ampliar una tesela (zoom fraccionario) | `raster-resampling`, también por encima del zoom máximo de la fuente |
| Partículas, crestas, velos, precipitación y símbolos de un campo de vectores | Canvas en el pane de la capa, recolocado al terminar cada movimiento y oculto durante la animación del zoom | Fuente `canvas` con una capa `raster`: se estira con el mapa durante el movimiento y se recoloca al terminar |
| Escala de las partículas con el mapa girado o inclinado | Leaflet no gira ni inclina el mapa | El canvas cubre el rectángulo que envuelve la vista, con un tope de tamaño: con mucha inclinación, las partículas lejanas se ven más grandes y separadas |
| Fundido entre fotogramas | Transición CSS de la opacidad del elemento de cada hueco | Transición nativa de `raster-opacity` |
| Atribución de una capa de fotogramas | En el primer hueco | En la primera fuente |

## Consecuencias

- **Leaflet**: las capas sin `style` ni las funciones obsoletas pasan a pintar los puntos como círculos (antes salía el marcador por defecto de Leaflet), igual que en MapLibre.
- **MVT en Leaflet**: solo se pinta `sourceLayer`, como en MapLibre. Antes, `vectorgrid` pintaba también el resto de sub-capas de la tesela con el azul por defecto de Leaflet.
- **Funciones obsoletas**: `options.style`, `options.pointToLayer` y el `options.style` de MVT siguen funcionando en Leaflet si la capa no tiene `style`. Quitarlas será un cambio incompatible.
- **Cada capacidad nueva del estilo** (marcadores, etiquetas, estados, clusters...) se añade a `resolveLayerStyle` y a las dos traducciones. Si un motor no puede ofrecerla, se apunta en la tabla de arriba.
- **Paridad comprobada**: `layers/style/engines.spec.ts` valida las capas generadas con `@maplibre/maplibre-gl-style-spec` (la misma especificación que usa MapLibre, como `devDependency`) y evalúa cada `paint` con su evaluador real para compararlo con lo que pinta Leaflet, con varias propiedades, zooms, opacidades y estados de selección. Una expresión mal formada o con otra semántica falla en el test, no en el mapa. Cada capacidad nueva se añade a ese test y a un preset del banco de estilos del playground.
- **Marcadores** (PR 4): la leyenda los dibuja con la misma geometría (`GBMapMarkerSymbol`), y la paridad de `icon-image`, `icon-size`, `icon-rotate` e `icon-opacity` se comprueba en `engines.spec.ts` leyendo el id de la imagen que calcula MapLibre.
- **Etiquetas** (PR 5): `engines.spec.ts` compara el texto, el tamaño, los colores, el halo, el ancla y la separación de cada etiqueta con el evaluador de MapLibre, en español y en inglés. La leyenda no las dibuja, y una regla que solo cambia la etiqueta no es una fila.
- **Leyenda** (PR 2): `legendFromStyle` deriva la leyenda del mismo `LayerStyle` que pintan los motores, así que no depende del motor. Los valores que cambian con el zoom se dibujan en la leyenda con su valor a zoom 10 (`GBMapLegend` es controlado y no conoce el zoom del mapa). Los ayudantes temáticos (`choropleth`, `styleByCategory`, `proportionalSymbols`) devuelven un `LayerStyle` normal: no añaden nada que los motores tengan que traducir.
