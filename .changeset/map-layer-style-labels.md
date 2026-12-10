---
'@pedrocalasblasco/geoblocks': minor
---

Etiquetas en el estilo de las capas (`LayerStyle.label`), iguales en Leaflet y en MapLibre.

- `text` con las propiedades entre llaves (`'{nombre} ({caudal} m³/s)'`). Los números salen en el formato del idioma de `provideLocale`, con `decimals` como máximo, y `GBMap` repinta las etiquetas al cambiar de idioma.
- `size`, `color` y `halo` (fijos o calculados), `bold`, `position` y `offset` en los puntos, `minZoom` y `allowOverlap`. Las etiquetas que chocan se ocultan.
- Puntos junto al símbolo, líneas en su centro y giradas con ellas, y polígonos en su polo de inaccesibilidad.
- En una regla, `label` cambia solo lo que indica y `label: false` la quita. `GBMapLegend` no muestra las reglas que solo cambian la etiqueta.
- MapLibre dibuja el texto con las fuentes del sistema, sin `glyphs` en el estilo del mapa. Leaflet pinta las etiquetas en HTML. Las capas MVT en Leaflet no tienen etiquetas.
- Tipos nuevos: `LabelStyle`, `LabelHalo` y `LabelPosition`. `LayerRenderHooks` y las opciones de `useLayerManager` admiten `locale`.
