---
'@pedrocalasblasco/geoblocks': minor
---

`LayerStyle.cluster` agrupa los puntos cercanos de una capa en círculos con su número, igual en Leaflet y en MapLibre: radio, zoom máximo, puntos mínimos, tamaño y color (que pueden depender de `point_count` o de agregados `sum`/`max`/`min` de los puntos), borde, número y un anillo con cuántos puntos hay de cada categoría (`donut`). Un clic en un grupo acerca el mapa hasta que se separa. La leyenda explica el color de los grupos y las categorías del anillo. Nuevos tipos `ClusterStyle`, `ClusterAggregate`, `ClusterCountStyle` y `ClusterDonut`.

En Leaflet hace falta instalar `supercluster@^9.1`, nueva dependencia opcional (en `optionalPeerDependencies`, como los motores de mapas): solo se carga para las capas que agrupan. MapLibre no la necesita.
