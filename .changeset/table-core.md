---
'@pedrocalasblasco/geoblocks': minor
---

Nuevo dominio de tablas, `@pedrocalasblasco/geoblocks/table`, sin dependencias.

`GBTable` es una tabla de datos controlada sobre un `<table>` nativo. Pinta las filas tal como llegan y emite lo que pide el usuario.

- **Columnas** (`TableColumn`): el dato sale de `field` o de `value(fila)`, y `format` dice qué es (`'number'`, `'date'`, `'datetime'`, `{ unit, decimals? }`, `{ decimals }` o `{ date }`). La tabla lo formatea con el idioma activo, alinea los números al final y muestra "—" en los valores que faltan. El slot `#cell-<id>` pinta una celda propia.
- **Genérica**: `field`, `row-key` y `row-clicked` siguen el tipo de las filas.
- **Orden** (`v-model:sort`): ascendente, descendente y sin orden, con `aria-sort` y un anuncio para lectores de pantalla.
- **Selección** (`v-model:selection`): `selection-mode="single"` o `"multiple"`, con casillas y "seleccionar todas".
- **Filas pulsables** (`clickable-rows`, `row-clicked`) y `row-hovered`, p. ej. para resaltar la estación en el mapa.
- **Teclado**: con selección o filas pulsables pasa a `role="grid"`, con flechas, Inicio/Fin, Re Pág/Av Pág, Intro para pulsar y espacio para seleccionar.
- **Estados**: cargando, error y vacía, cada uno con su slot.
- **Aspecto**: cabecera fija (`max-height`), `density` y `theme`.

Para resolverla en el cliente, `useTableState` guarda el orden y devuelve las filas ordenadas. Usa las funciones puras que también se exportan:

- `sortRows`: los textos se comparan con el idioma y los vacíos van siempre al final;
- `nextSort`, `formatCell` y `cellValue`;
- `toggleRowSelection`, `toggleAllSelection` y `selectionState`.
