---
'@pedrocalasblasco/geoblocks': minor
---

`GBMapLocateButton` y `GBMapGoToCoordinates` admiten un popup sobre su punto, al pasar el ratón por encima o al tocarlo: prop `popup` (`'none'` por defecto, `'coordinates'`, `'address'` o `'both'`) y prop `geocoder` para la dirección (sin ella, la de `provideGeocoder` o Nominatim). Con dirección, también se anuncia por `aria-live` al llegar. El `MapAdapter` gana `project(latlng)`, que da los píxeles de una coordenada dentro del mapa, y el evento de puntero `pointerleave`. Se exportan los tipos `PointPopupContent`, `PointAddress`, `PointAddressStatus` y `ScreenPoint`.
