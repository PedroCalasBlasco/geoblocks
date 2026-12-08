---
'@pedrocalasblasco/geoblocks': patch
---

Las etiquetas con `decimals: 0` salían en MapLibre con hasta tres decimales: `number-format` ignora `max-fraction-digits: 0`. Ahora se redondean, como en Leaflet.
