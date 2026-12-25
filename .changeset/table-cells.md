---
'@pedrocalasblasco/geoblocks': minor
---

Celdas ricas en `GBTable` y `GBSparkline`:

- **`TableColumn.cell`**: cómo se pinta una columna, sin escribir un slot.
  - `'badge'`: una píldora neutra.
  - `'alert'`: el nivel de aviso con su color, y ordena por gravedad. `{ type: 'alert', level }` tiñe el valor (p. ej. el caudal) con el nivel de la fila.
  - `'bar'`: una barra con la escala de la columna o la que se fije.
  - `'sparkline'`: la serie de la fila, con escala propia o común a la columna.
  - `'link'`: un enlace, opcionalmente a otra pestaña; solo se enlazan direcciones seguras.

  Salen también en las tarjetas. Las columnas de sparkline no entran en la búsqueda ni en el CSV.
- **`GBSparkline`** (`/charts`): una serie pequeña sin ejes, en SVG puro y sin motor, con un resumen accesible (último valor, mínimo, máximo y tendencia). Se exportan también `sparklineGeometry` y `sparklineTrend`.
- **`GBStatusBadge`** pasa a `core` y se exporta también desde la raíz; `/detail` lo sigue exportando como antes.
