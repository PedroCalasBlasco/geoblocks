---
'@pedrocalasblasco/geoblocks': minor
---

Nuevo widget `GBMapFeatureInfo`: tarjeta con los atributos del elemento clicado en una capa, escritos según su tipo (números con unidad, fechas, Sí/No, enlaces), con el elemento resaltado y slots `default`, `value` y `actions`. `MapAdapter` gana `onFeatureSelected()` (la selección, o `null` con un clic en vacío) y `getLayerName()`.
