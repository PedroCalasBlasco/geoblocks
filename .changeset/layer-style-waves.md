---
'@pedrocalasblasco/geoblocks': minor
---

Oleaje en el estilo de las líneas, igual en Leaflet y MapLibre: `line.waves` pinta ondas paralelas que salen del borde de la línea hacia un lado (`side`), se alejan y se desvanecen (`count`, `spacing`, `width`, `period`, `color`). Va en el simbolizador, con el mismo reloj y la misma versión quieta que el flujo y el pulso. En Leaflet, que no tiene `line-offset`, cada onda es la línea desplazada en píxeles. Nuevo tipo `LineWavesStyle`.
