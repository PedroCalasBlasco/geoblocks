---
'@pedrocalasblasco/geoblocks': minor
---

`GBFlowDurationChart` en `/charts`: la curva de caudales clasificados, la quinta de las gráficas con semántica y la primera con eje X numérico.

- **Qué dibuja**: para cada % del tiempo (de 0 a 100 %), el caudal que se supera durante ese tiempo, sobre un eje de caudal logarítmico (`log-scale`, `true` por defecto).
- **Datos**: `values`, una serie de caudales; con `compare`, otras curvas para comparar (otro periodo, un año seco, otra estación), cada una con el siguiente color de la paleta.
- **Caudales característicos** (`quantiles`): Q10, Q50 y Q90 por defecto, con un punto y una línea con su valor; `[]` no marca ninguno.
- **Funciones puras** exportadas: `flowDurationCurve`, `flowQuantile` y `EXCEEDANCE_STEPS`, además de `buildFlowDuration`.
- `GBChart`: `x-axis.unit` da unidad a un eje X numérico (marcas, tooltip, tabla y cabecera del CSV).
- Chart.js: la línea vertical de una anotación (p. ej. "Ahora") ya no tacha su etiqueta.
