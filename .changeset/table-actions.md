---
'@pedrocalasblasco/geoblocks': minor
---

Columnas de acciones en `GBTable`:

- **`cell: { type: 'actions', actions }`**: un botón por acción en cada fila. Con `icon`, un botón solo con el icono (su `label` es el nombre accesible y el tooltip); sin icono, un botón con el texto. `disabled(row)` desactiva una acción y `hidden(row)` la quita en esa fila.
- **Evento `row-action`**: llega con el `id` de la acción y la fila. Pulsar un botón no pulsa ni selecciona la fila.
- **Teclado**: con una columna de acciones, la tabla pasa a `role="grid"` (una sola parada de tabulador), y las flechas izquierda y derecha recorren los botones de la celda antes de pasar a la vecina.
- La columna no tiene valor: no entra en la búsqueda ni en el CSV. En las tarjetas, las acciones van al pie.
- Se exportan los tipos de celda desde `/table`: `TableCell`, `TableCellType`, `TableAlertCell`, `TableBarCell`, `TableSparklineCell`, `TableLinkCell`, `TableActionsCell` y `TableRowAction`.
