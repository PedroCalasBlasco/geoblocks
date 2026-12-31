---
'@pedrocalasblasco/geoblocks': minor
---

`GBCalendarChart` en `/charts`: el calendario de calor, la última de las gráficas con semántica.

- **Qué dibuja**: un año por fila (o por columna), con las semanas en columnas y una casilla por día del color de su clase. Es `GBChart` con `calendar`: funciona con los dos motores.
- **Datos**: `values` (`[instante, valor]`). Los valores de cada día se juntan con `aggregate`: `'sum'` (por defecto), `'mean'`, `'max'` o `'min'`.
- **Clases por umbrales**: `thresholds`. Por defecto, umbrales redondos sacados de los cuantiles de los datos. Las clases usan la paleta secuencial.
- **Clases con nombre y color**: `classes` (`{ from, level?, name?, color? }`). `level` pone el nombre y el color de un nivel de aviso.
- **Calendario**: `start-month`, `first-day` y `orient`.
- **Funciones puras** exportadas: `dailyValues`, `calendarThresholds` y `roundThreshold`, además de `buildCalendar`.
- **En `GBChart`**: `var(--gb-alert-<nivel>)` (y sus variantes `-text` y `-strong`) como color de serie.
