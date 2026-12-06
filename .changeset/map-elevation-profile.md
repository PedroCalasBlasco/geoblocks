---
'@pedrocalasblasco/geoblocks': minor
---

Nuevo widget `GBMapElevationProfile`: perfil de elevación a lo largo de una línea que se dibuja en el mapa (o que da el proyecto con `v-model:line`). Las alturas las aporta el proyecto con la prop `elevation` (`ElevationProvider`: todos los puntos de una vez y un `AbortSignal`). El perfil sale en una franja abajo con la longitud, las alturas mínima y máxima y los desniveles, y una gráfica propia en SVG que, al recorrerla con el puntero o las flechas, marca el punto en el mapa. El slot `chart` la sustituye (p. ej. por `GBChart`). Eventos `update:line`, `profile-changed` y `profile-error`.
