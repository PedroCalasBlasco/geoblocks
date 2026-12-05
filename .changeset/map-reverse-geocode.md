---
'@pedrocalasblasco/geoblocks': minor
---

Nuevo widget `GBMapReverseGeocode` («¿qué hay aquí?»): botón que activa un modo en el que un clic en el mapa pide la dirección de ese punto al geocodificador (Nominatim por defecto) y la enseña en una tarjeta con sus coordenadas, un botón para copiarlas y otro para ir al punto (volando con `flyTo` o saltando con `goTo`). Con teclado, la tarjeta consulta el centro del mapa. Props `geocoder`, `v-model:active`, `showMarker`, `popup`, `zoom`, `navigation` y `flyDuration`; eventos `address-found` y `geocode-error`.
