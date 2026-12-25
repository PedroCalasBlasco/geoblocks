---
'@pedrocalasblasco/geoblocks': minor
---

Tablas: búsqueda, filtros, paginación y exportación a CSV.

- `GBTableToolbar`: búsqueda sin mayúsculas ni acentos, un filtro múltiple por cada columna con `filter: 'select'` (con el recuento de cada valor), recuento de filas, quitar filtros, menú de columnas visibles y botón de exportar.
- `GBTablePagination`: rango de filas ("1–50 de 12.500"), primera, anterior, siguiente y última página, y filas por página.
- `useTableState` guarda además la búsqueda, los filtros, las columnas ocultas y la página, y devuelve `filteredRows`, `total`, `filterOptions`, `visibleColumns` y `toCsv()`.
- Columnas con `filter: 'select'` y `searchable`.
- Funciones puras en `/table`: `filterRows`, `filterOptions`, `filterKey`, `paginate`, `pageCount`, `pageRange`, `clampPage` y `tableToCsv`.
- CSV común con las gráficas en la raíz: `downloadCsv`, `csvSeparators`, `csvText`, `csvNumber`, `csvDate` y `joinCsv`. El CSV de las gráficas sale igual que antes.
- `GBInput` y `GBSelect`: prop `hideLabel`, que oculta la etiqueta a la vista sin quitarla como nombre accesible.
