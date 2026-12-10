---
'@pedrocalasblasco/geoblocks': minor
---

`PolygonStyle` admite `pattern` (una trama encima del relleno: rayas, cuadrícula o puntos, fija o según los datos, con su color) y `extrusion` (altura 3D en metros, solo MapLibre; Leaflet pinta el polígono plano). La trama se pinta igual en Leaflet (`<pattern>` SVG, que sale al exportar) y en MapLibre (`fill-pattern`); los estados cambian el fondo, no la trama. La leyenda dibuja la trama fija en la muestra (`LegendSymbol.pattern`). Nuevos tipos `PolygonPatternStyle`, `PolygonPatternKind` y `PolygonExtrusionStyle`. Las tramas de las gráficas pasan a ser comunes con los mapas, sin cambios en su API.
