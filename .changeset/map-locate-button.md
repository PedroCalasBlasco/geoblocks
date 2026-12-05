---
'@pedrocalasblasco/geoblocks': minor
---

Nuevo widget `GBMapLocateButton`: botón de encendido y apagado que lleva el mapa a la ubicación del usuario (volando con `flyTo` o saltando con `goTo`), la pinta con su círculo de precisión y, con `follow`, la sigue mientras está activo (`v-model:following`). Vuela con una primera posición rápida y la afina después. Emite `located` y `locate-error`, y admite una función `locate` propia en lugar de la Geolocation API.
