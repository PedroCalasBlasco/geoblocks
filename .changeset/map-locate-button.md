---
'@pedrocalasblasco/geoblocks': minor
---

Nuevo widget `GBMapLocateButton`: lleva el mapa a la ubicación del usuario (volando con `flyTo` o saltando con `goTo`), la pinta con su círculo de precisión y, con un segundo clic, la sigue mientras se mueve (`v-model:following`). Emite `located` y `locate-error`, y admite una función `locate` propia en lugar de la Geolocation API.
