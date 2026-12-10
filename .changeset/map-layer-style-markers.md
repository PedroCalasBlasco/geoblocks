---
'@pedrocalasblasco/geoblocks': minor
---

Marcadores e iconos en el estilo de las capas (`LayerStyle`), iguales en Leaflet y en MapLibre.

- `point.type: 'marker'`: una forma (`shape`: `pin`, `circle`, `square` o `diamond`) con un icono dentro (`icon`, `iconColor`). `point.type: 'icon'`: solo el icono, recoloreable y con `stroke` como contorno.
- `size`, `rotation` y `anchor` para los dos. El icono es un trazado SVG de 24 × 24 (`@mdi/js`) o un nombre que traduce `provideIcons` a `{ path }`, fijo o por categorías o clases.
- En los marcadores, los colores y el borde no pueden depender del zoom (solo el tamaño, el giro y la opacidad): `resolveLayerStyle` lo rechaza con un error claro.
- `GBMapLegend` dibuja los marcadores con su forma e icono, explica los iconos por categoría y junta en una fila el color y el icono de la misma propiedad.
- Tipos nuevos: `PointSymbolType`, `MarkerShape`, `MarkerAnchor` e `IconStyleValue`. `LegendSymbol` admite `type: 'marker'` con `shape`, `icon` e `iconColor`, y `LegendContext`, `resolveIcon`.
