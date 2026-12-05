---
'@pedrocalasblasco/geoblocks': minor
---

Nuevo widget `GBMapGoToCoordinates`: botón que abre un panel con un campo de coordenadas (decimales con punto o coma, o grados con hemisferio), las valida al vuelo, lleva el mapa hasta ellas (volando con `flyTo` o saltando con `goTo`) y deja un marcador. Props `zoom`, `order`, `navigation`, `flyDuration`, `showMarker` y `v-model:open`; eventos `go-to` e `invalid`. Se exporta también el tipo `MapNavigation`, común a los widgets que mueven el mapa.
