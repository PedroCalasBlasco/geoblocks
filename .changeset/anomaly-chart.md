---
'@pedrocalasblasco/geoblocks': minor
---

`GBAnomalyChart` en `/charts`: la gráfica de anomalías, la cuarta de las gráficas con semántica.

- **Qué dibuja**: cada periodo (mes o año) como una barra que sube o baja desde la normal, en color cálido o frío (la paleta divergente) según el signo, con una línea en la normal y, con `running-mean`, la media móvil de los últimos N periodos.
- **Datos**: `values` y `normal` (un valor o 12 mensuales), o las anomalías ya calculadas en `anomalies`.
- **Modo** (`mode`): diferencia en la unidad de la variable o % de la normal.
- **Variable**: `variable` (`'temperature'`, `'precipitation'` o `'flow'`) da el título, la unidad y qué signo va en rojo; para otra, `label`, `unit` y `polarity`.
- Las fechas salen como años o como meses según la serie, también en el tooltip.
- **Funciones puras** exportadas: `anomalies` y `runningMean`, además de `buildAnomaly`.
- `GBChart`: el color de una serie acepta también `'var(--gb-data-div-*)'` (de `cool-3` a `warm-3`), y `x-axis.tooltipFormat` elige el formato de la fecha en el tooltip, la descripción accesible y los anuncios del teclado.
- Los formateadores ya no escriben "-0": un negativo que al redondear queda en cero sale como 0.
