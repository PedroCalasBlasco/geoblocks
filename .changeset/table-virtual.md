---
'@pedrocalasblasco/geoblocks': minor
---

`GBTable`: prop `virtual` para miles de filas. Solo pinta las filas visibles (más un margen) y pone huecos del mismo alto en lugar del resto. Necesita un alto limitado (`maxHeight` o un contenedor con alto).

- Los lectores de pantalla reciben el total de filas (`aria-rowcount`) y la posición de cada una (`aria-rowindex`).
- El teclado llega a todas las filas: hace scroll hasta la fila de destino antes de darle el foco.
- Si la tabla no tiene un alto limitado, avisa una vez en consola.
- Con 10 000 filas, montar baja de 5,5 s a 0,15 s y la memoria de 262 MB a 21 MB (`npm run perf:table`).
