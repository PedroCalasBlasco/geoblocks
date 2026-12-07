---
'@pedrocalasblasco/geoblocks': minor
---

**Leyenda desde el estilo y ayudantes para mapas temáticos.**

`GBMapLegend` saca la leyenda de las capas vectoriales (GeoJSON, TopoJSON, KML, WFS y MVT) de su `LayerConfig.style`:

- una fila por regla, más «Otros»;
- un grupo por cada valor que dependa de los datos: categorías (`match`), clases (`steps`), rampa (color `interpolate`) y tamaños de ejemplo (radio o grosor `interpolate`);
- símbolos con el color, el relleno y el tamaño reales;
- textos en el idioma de `provideLocale`.

**API nueva** en `/map`:

- `legendFromStyle(style, options)` y `featureGeometries(features)`.
- Ayudantes que devuelven un `LayerStyle`: `choropleth` (cuantiles, intervalos iguales o Jenks, con la rampa `--gb-data-seq-*`), `styleByCategory` (paleta categórica en orden; de la 9.ª categoría en adelante, «Otros») y `proportionalSymbols` (área proporcional al valor).
- `classify(valores, método, clases)`, `numericValues` y `sequentialColors`.
- `legend?: { title, unit, labels }` en los valores `match`, `steps` e `interpolate` de `LayerStyle` (tipo `StyleValueLegend`).
- `LegendItem` gana `group` y `ramp`; `LegendSymbol`, `fillOpacity`; y `LegendAdapter.generateLegend` y `generateLegend` aceptan un segundo parámetro opcional, `LegendContext`, con los textos y formatos del idioma activo.

**Cambio de comportamiento**: la leyenda de una capa vectorial sin `style` usa el color primario del tema (el mismo con el que se pinta), en vez de un azul fijo, y dibuja la geometría de sus datos cuando la capa los lleva dentro.
