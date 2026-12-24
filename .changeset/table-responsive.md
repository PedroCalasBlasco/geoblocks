---
'@pedrocalasblasco/geoblocks': minor
---

`GBTable` en espacios estrechos:

- **Scroll horizontal con columnas fijas**: la tabla es tan ancha como pide su contenido y, si no cabe, hace scroll horizontal con la primera columna a la vista. `TableColumn.pinned` (`'start'`, `'end'` o `false`) fija otras columnas o suelta la primera.
- **Columnas redimensionables**: `resizable` (en la tabla o en cada columna) añade un borde que se arrastra o se mueve con ←/→ desde el teclado; doble clic vuelve al ancho automático. Los anchos van en `v-model:column-widths`, y `useTableState` los guarda en `columnWidths`. `TableColumn.minWidth` fija el mínimo (64 px).
- **Tarjetas**: con `cards-below` (px), cuando el contenedor es más estrecho, cada fila pasa a ser una tarjeta (la primera columna como título y el resto como pares etiqueta–valor, en el orden de `TableColumn.priority`), con un selector para ordenar.
- La casilla de "seleccionar todas" es más rápida con muchas filas.

Antes, la tabla ocupaba el ancho de su contenedor y apretaba las celdas en varias líneas; ahora hace scroll horizontal en su lugar.
