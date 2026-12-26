---
'@pedrocalasblasco/geoblocks': minor
---

`GBSeasonalChart` en `/charts`: la gráfica estacional, la segunda de las gráficas con semántica.

- **Qué dibuja**: el año hidrológico en curso frente a bandas de percentiles y la mediana de los años anteriores, día a día, con el año anterior si se pide (`previous-year`). Mismos datos que `GBReservoirChart`: `history` o `statistics`, `current`, `year`, `year-start` y `statistics-years`.
- **Variable**: `variable` (`'flow'`, `'level'`, `'volume'`, `'snow'` o `'precipitation'`) da el título del eje y la unidad; para otra, `label` y `unit`.
- **Bandas**: `bands`, pares de percentiles (por defecto `[[10, 90], [25, 75]]`; 0 es el mínimo y 100 el máximo), y `median`, la mediana como línea discontinua.
- **Escala logarítmica** con `log-scale`, para caudales que van del estiaje a una avenida.
- **Funciones puras** exportadas: `seasonalStatistics` (los percentiles por día del año), `percentile` (interpolación lineal, como NumPy) y `dailyValuesByDay` (los valores de cada día), además de `buildSeasonal`.
- Al pasar una serie a diaria, varias lecturas de un mismo día cuentan como su media (también en `reservoirStatistics`).
- Funciona con los dos motores, sale en el CSV, la tabla accesible y la descripción, y admite tramas.
