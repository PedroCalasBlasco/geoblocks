---
'@pedrocalasblasco/geoblocks': minor
---

Estados y tooltip en el estilo de las capas, iguales en Leaflet y en MapLibre.

- `LayerStyle.states`: aspecto del elemento bajo el puntero (`hover`), del seleccionado (`selected`) y del resto mientras hay selección (`dimmed`). Cada estado admite `grow`, `color`, `opacity`, `fillOpacity`, `strokeColor`, `strokeWidth` y `glow`, que se mezclan sobre los valores por defecto, y `false` lo quita. Por defecto, el señalado y el seleccionado se resaltan y no se atenúa nada. Las etiquetas siguen al atenuado.
- `LayerStyle.tooltip`: texto junto al puntero con las propiedades del elemento entre llaves, y los números en el idioma activo.
- `GBMap` emite `feature-hovered` (el elemento bajo el puntero, o `null`). El `MapAdapter` gana `onFeatureHovered` y `setHoveredFeature`, y `useLayerManager`, `hoverFeature` y el evento `feature-hovered`.
- `LayerRenderHooks.onFeatureHovered` y `RenderedLayer.setHovered`, para quien registre sus propios renderers.
- Tipos nuevos: `FeatureStateStyle`, `FeatureStates` y `MapHoverHandler`.
- El elemento seleccionado de una capa con `LayerStyle` ya no recibe el brillo genérico de `GBMap`: lo pinta su estado `selected`.
