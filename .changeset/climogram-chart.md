---
'@pedrocalasblasco/geoblocks': minor
---

`GBClimogramChart` en `/charts`: el climograma, la tercera de las gráficas con semántica.

- **Qué dibuja**: la precipitación de cada mes en barras (eje izquierdo) y la temperatura media en línea (eje derecho), con la banda de las medias de máximas y mínimas si los meses las traen. Con los doce meses, la leyenda da el total anual y la temperatura media.
- **Datos**: los 12 meses ya calculados (`months`, una normal climatológica). `climateNormals` los calcula desde series diarias, contando solo los meses completos (sin días sin dato en la precipitación y con 10 como mucho en la temperatura, regla de la OMM).
- **Escala de Gaussen** (`gaussen`): el eje de precipitación vale el doble que el de temperatura, con las marcas alineadas, y se sombrea el periodo seco (P < 2T).
- **Primer mes** (`year-start`): enero por defecto, o el que se elija (p. ej. octubre).
- Funciona con los dos motores, sale en el CSV, la tabla accesible y la descripción, y admite tramas.
- `GBChart`: los ejes Y aceptan `step`, la distancia fija entre marcas.
- `GBChart` con Chart.js: un eje X de categorías nombra ahora sus marcas por la categoría (antes salía el índice) y deja medio hueco a cada lado, así que las barras de los extremos ya no se cortan.
