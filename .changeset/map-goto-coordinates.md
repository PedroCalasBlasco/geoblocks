---
'@pedrocalasblasco/geoblocks': minor
---

Nuevo widget `GBMapGoToCoordinates`: botón que abre un panel con un campo para la latitud y otro para la longitud. Cada uno acepta un decimal con signo (`-40.4`) o con hemisferio (`40.4S`) y unos grados con signo (`-30°20'`) o con hemisferio (`30°20'S`), con punto o coma decimal. Los valida al vuelo, lleva el mapa hasta ellos (volando con `flyTo` o saltando con `goTo`) y deja un marcador. Props `zoom`, `order`, `navigation`, `flyDuration`, `showMarker` y `v-model:open`; eventos `go-to` e `invalid`. Se exportan también `parseCoordinate`, para leer una latitud o una longitud suelta, y el tipo `MapNavigation`, común a los widgets que mueven el mapa.
