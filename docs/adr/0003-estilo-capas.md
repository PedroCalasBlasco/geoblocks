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

## Diferencias entre motores

| Qué | Leaflet | MapLibre |
| --- | --- | --- |
| Valores por zoom | Repinta los elementos al terminar el zoom | Interpolación continua durante el zoom |
| `dash` | En píxeles: se multiplica por el grosor | En múltiplos del grosor (`line-dasharray`) |
| Brillo de la selección | `drop-shadow` en CSS | Una capa de brillo bajo cada forma |
| MVT con varias geometrías en una sub-capa | `leaflet.vectorgrid` no dice la geometría de cada elemento: se usa la que define el estilo (solo `point` o solo `line`; si no, polígono) | Cada geometría con su estilo |
| Puntos sin `LayerStyle` pero con `options.pointToLayer` (obsoleto) | Se respeta la función | Se ignora |

## Consecuencias

- **Leaflet**: las capas sin `style` ni las funciones obsoletas pasan a pintar los puntos como círculos (antes salía el marcador por defecto de Leaflet), igual que en MapLibre.
- **MVT en Leaflet**: solo se pinta `sourceLayer`, como en MapLibre. Antes, `vectorgrid` pintaba también el resto de sub-capas de la tesela con el azul por defecto de Leaflet.
- **Funciones obsoletas**: `options.style`, `options.pointToLayer` y el `options.style` de MVT siguen funcionando en Leaflet si la capa no tiene `style`. Quitarlas será un cambio incompatible.
- **Cada capacidad nueva del estilo** (marcadores, etiquetas, estados, clusters...) se añade a `resolveLayerStyle` y a las dos traducciones. Si un motor no puede ofrecerla, se apunta en la tabla de arriba.
- **Paridad comprobada**: `layers/style/engines.spec.ts` valida las capas generadas con `@maplibre/maplibre-gl-style-spec` (la misma especificación que usa MapLibre, como `devDependency`) y evalúa cada `paint` con su evaluador real para compararlo con lo que pinta Leaflet, con varias propiedades, zooms, opacidades y estados de selección. Una expresión mal formada o con otra semántica falla en el test, no en el mapa. Cada capacidad nueva se añade a ese test y a un preset del banco de estilos del playground.
- **Leyenda** (PR 2): `legendFromStyle` deriva la leyenda del mismo `LayerStyle` que pintan los motores, así que no depende del motor. Los valores que cambian con el zoom se dibujan en la leyenda con su valor a zoom 10 (`GBMapLegend` es controlado y no conoce el zoom del mapa). Los ayudantes temáticos (`choropleth`, `styleByCategory`, `proportionalSymbols`) devuelven un `LayerStyle` normal: no añaden nada que los motores tengan que traducir.
