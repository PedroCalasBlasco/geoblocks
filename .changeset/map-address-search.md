---
'@pedrocalasblasco/geoblocks': minor
---

Nuevo widget `GBMapAddressSearch`: buscador de direcciones flotante. Lista los resultados del geocodificador con su nombre y su tipo; al elegir uno vuela a su extensión o a su punto (`flyTo` o `goTo`), deja un marcador y enseña sus coordenadas con botones para copiarlas y volver. Teclado completo (↑/↓, Intro, Esc), `autocomplete` opcional (nunca con el Nominatim público), sesgo con `viewbox` y `countryCodes`, popup opcional del punto y eventos `search`, `result-selected`, `geocode-error` y `cleared`.

`GBMapReverseGeocode` comparte ahora con él la tarjeta de coordenadas: las claves de texto `reverse.copy`, `reverse.copied`, `reverse.copyFailed` y `reverse.goTo` pasan a ser `place.copy`, `place.copied`, `place.copyFailed` y `place.goTo` (solo afecta a quien traduzca esas claves con `provideLocale`).
