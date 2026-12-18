---
'@pedrocalasblasco/geoblocks': minor
---

Inglés de Estados Unidos incluido y avisos de consola en el idioma activo.

- `provideLocale('en-US')`: los textos en inglés con ortografía americana ("center"), fechas con el mes delante (`10/18/2026`), reloj de 12 horas y semanas que empiezan en domingo. `en` sigue siendo inglés británico.
- Los presets de `formatDate` (`time`, `datetime`, `datetimeShort`) ya no fuerzan el reloj de 24 horas: lo decide el idioma. En `es` y `en` sale igual que antes; en `en-US`, con AM/PM.
- Los avisos de consola de la librería (falta el CSS del motor o el worker de MapLibre, un icono sin resolver, estilos temáticos sin datos...) salen en el idioma del último `provideLocale`, una sola vez y con el prefijo `[GeoBlocks]` para poder filtrarlos. Los errores de `GBMap` y `GBChart` en consola llevan también ese prefijo. Los errores que lanza la validación de los estilos siguen en español.
