---
'@pedrocalasblasco/geoblocks': minor
---

**Estilo de capas, igual en Leaflet y en MapLibre.**

Nuevo campo `LayerConfig.style` (`LayerStyle`) para las capas GeoJSON, TopoJSON, KML, WFS y MVT. Es un objeto JSON, serializable, que se pinta igual en los dos motores:

- **Por geometría**: puntos (círculo), líneas (con `dash`, `cap` y `join`) y polígonos (relleno y borde), más un color común.
- **Valores calculados**: cualquier propiedad puede depender de los datos (`match`, `steps`, `interpolate`) o del zoom.
- **Reglas** con filtros (`==`, `>`, `in`, `has`, `all`, `any`...).
- **Colores del tema**: `var(--gb-*)`, que se repintan al cambiar de tema.

**API nueva**:

- Los tipos `LayerStyle`, `StyleRule`, `StyleFilter`, `StyleValue`... y las funciones `evaluateStyleValue` y `matchesFilter` en `/map`.
- `resolveCssColor` en el entry raíz.
- `restyleLayers()` en `useLayerManager`, que ahora acepta `{ resolveColor }`.

**Cambios de comportamiento**:

- En MapLibre, las capas vectoriales dejan de usar siempre el mismo azul: sin `style`, usan el color primario del tema.
- En Leaflet, las capas sin `style` ni `options.pointToLayer` pintan los puntos como círculos (antes salía el marcador por defecto de Leaflet), igual que en MapLibre.
- En las capas MVT de Leaflet, solo se pinta `sourceLayer`, como en MapLibre.
- **Obsoletos**: `options.style` y `options.pointToLayer` de GeoJSON, TopoJSON y KML, y `options.style` de MVT, en favor de `LayerConfig.style`. Leaflet los sigue usando si la capa no tiene `style`.
