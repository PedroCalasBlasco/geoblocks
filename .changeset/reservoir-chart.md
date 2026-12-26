---
'@pedrocalasblasco/geoblocks': minor
---

`GBReservoirChart` en `/charts`: la gráfica de un embalse, la primera de las gráficas con semántica.

- **Qué dibuja**: el volumen del año hidrológico en curso frente a la banda mínimo–máximo y la media de los años anteriores, con la capacidad como línea y, con `previous-year`, el año anterior. El año empieza en octubre (`year-start`) y se nombra "2025-26".
- **Datos**: una serie larga de volúmenes (`history`, diaria o semanal), de la que salen la banda, la media y los años; o las estadísticas ya calculadas (`statistics`) y el año en curso (`current`). `year` y `statistics-years` eligen el año y el periodo de la banda.
- **Unidad**: hm³ o % de la capacidad (`display`); la leyenda da el último volumen y su llenado.
- **Funciones puras** exportadas: `reservoirStatistics` (la banda y la media por día del año) y las del año hidrológico (`hydroYearOf`, `hydroYearLabel`, `hydroYearPoints`, `placeStatistics`, `shiftYears`, `statisticsYears`), además de `buildReservoir`.
- Funciona con los dos motores, sale en el CSV, la tabla accesible y la descripción, y admite tramas.
- El color de una serie de `GBChart` acepta también `'var(--gb-color-text-muted)'`, el gris de contexto del tema.
