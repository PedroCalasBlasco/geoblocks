---
'@pedrocalasblasco/geoblocks': minor
---

Las capas `'vectorfield'` admiten campos que cambian en el tiempo: `options.times` (los instantes, `{ time, data }`) y `options.current` (el que se ve) en vez de `data`, enlazables con `GBMapTimeControls`. Cambiar `current` no recarga la capa: el campo pasa al instante nuevo en `style.time.transition` ms (1500 por defecto; 0, de golpe), interpolando `u`, `v` y las bandas, y el efecto lo sigue sin volver a empezar. Con movimiento reducido, `animations="off"`, en pausa o al exportar, salta. Los colores se reparten con el rango de todos los instantes. `VectorFieldOptions.data` pasa a ser opcional (una capa lleva `data` o `times`). Nuevos tipos `VectorFieldData`, `VectorFieldTime` y `FieldTimeStyle`.
