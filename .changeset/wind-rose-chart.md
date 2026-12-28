---
'@pedrocalasblasco/geoblocks': minor
---

`GBWindRoseChart` en `/charts`: la rosa de vientos, la séptima de las gráficas con semántica.

- **Qué dibuja**: en cada rumbo (el norte arriba), una barra con el % del tiempo en que el viento viene de ahí, repartida en clases de velocidad apiladas hacia fuera con la paleta secuencial, y el % de calmas en el centro. Es `GBChart` en coordenadas polares: funciona con los dos motores.
- **Datos**: `observations` (`{ direction, speed }`), de las que se calcula la rosa, o `table`, la rosa ya calculada (`{ frequencies, calm? }`), que manda.
- **Rumbos** (`sectors`): 16 por defecto, u 8. **Clases de velocidad** (`speed-classes`): por defecto 0, 2, 4, 6, 8 y 10 m/s; en km/h (`unit="km/h"`), 0, 10… 50.
- **Calmas** (`calm`): por debajo de 0,5 m/s (2 km/h) por defecto; su % sale en el centro, la tabla de datos, el CSV y la descripción.
- **Funciones puras** exportadas: `windRoseTable`, `windSector` y `speedClassIndex`, además de `buildWindRose`.
- **En `GBChart`**: `polar.center` (`{ label, value }`), un valor en el centro de una gráfica polar que sale también en la tabla de datos, el CSV y la descripción; anillos polares de paso redondo y una línea que separa los sectores apilados; `var(--gb-data-seq-N)` como color de serie; y los tipos `ChartPolarConfig` y `ChartPolarCenter`, exportados.
