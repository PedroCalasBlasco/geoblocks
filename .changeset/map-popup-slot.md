---
'@pedrocalasblasco/geoblocks': minor
---

`GBMap` admite un popup personalizado sobre los elementos de cualquier capa con su slot `#popup`, que recibe `feature`, `properties`, `layer`, `coordinates` y `close`, y pinta lo que quiera el proyecto: componentes propios, gráficas, botones... Lo pinta Vue, así que es igual en Leaflet y en MapLibre. Si el slot no pinta nada para un elemento, no sale popup.

Nueva prop `popupTrigger` (`'click'` por defecto, o `'hover'`). El popup apunta al elemento con una flecha, lo sigue al mover el mapa y no se sale por los bordes. Se cierra con su botón, con Esc, con `close()` o con un clic fuera, y mientras está abierto el elemento se marca como seleccionado. Nuevos tipos `MapPopupSlotProps` y `MapPopupTrigger`.
