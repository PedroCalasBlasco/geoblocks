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

## Diferencias entre motores

| Qué | Leaflet | MapLibre |
| --- | --- | --- |
| Valores por zoom | Repinta los elementos al terminar el zoom | Interpolación continua durante el zoom |
| `dash` | En píxeles: se multiplica por el grosor | En múltiplos del grosor (`line-dasharray`) |
| Brillo de la selección | `drop-shadow` en CSS | Una capa de brillo bajo cada forma |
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

## Consecuencias

- **Leaflet**: las capas sin `style` ni las funciones obsoletas pasan a pintar los puntos como círculos (antes salía el marcador por defecto de Leaflet), igual que en MapLibre.
- **MVT en Leaflet**: solo se pinta `sourceLayer`, como en MapLibre. Antes, `vectorgrid` pintaba también el resto de sub-capas de la tesela con el azul por defecto de Leaflet.
- **Funciones obsoletas**: `options.style`, `options.pointToLayer` y el `options.style` de MVT siguen funcionando en Leaflet si la capa no tiene `style`. Quitarlas será un cambio incompatible.
- **Cada capacidad nueva del estilo** (marcadores, etiquetas, estados, clusters...) se añade a `resolveLayerStyle` y a las dos traducciones. Si un motor no puede ofrecerla, se apunta en la tabla de arriba.
- **Paridad comprobada**: `layers/style/engines.spec.ts` valida las capas generadas con `@maplibre/maplibre-gl-style-spec` (la misma especificación que usa MapLibre, como `devDependency`) y evalúa cada `paint` con su evaluador real para compararlo con lo que pinta Leaflet, con varias propiedades, zooms, opacidades y estados de selección. Una expresión mal formada o con otra semántica falla en el test, no en el mapa. Cada capacidad nueva se añade a ese test y a un preset del banco de estilos del playground.
- **Marcadores** (PR 4): la leyenda los dibuja con la misma geometría (`GBMapMarkerSymbol`), y la paridad de `icon-image`, `icon-size`, `icon-rotate` e `icon-opacity` se comprueba en `engines.spec.ts` leyendo el id de la imagen que calcula MapLibre.
- **Etiquetas** (PR 5): `engines.spec.ts` compara el texto, el tamaño, los colores, el halo, el ancla y la separación de cada etiqueta con el evaluador de MapLibre, en español y en inglés. La leyenda no las dibuja, y una regla que solo cambia la etiqueta no es una fila.
- **Leyenda** (PR 2): `legendFromStyle` deriva la leyenda del mismo `LayerStyle` que pintan los motores, así que no depende del motor. Los valores que cambian con el zoom se dibujan en la leyenda con su valor a zoom 10 (`GBMapLegend` es controlado y no conoce el zoom del mapa). Los ayudantes temáticos (`choropleth`, `styleByCategory`, `proportionalSymbols`) devuelven un `LayerStyle` normal: no añaden nada que los motores tengan que traducir.
