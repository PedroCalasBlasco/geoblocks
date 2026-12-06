---
'@pedrocalasblasco/geoblocks': minor
---

Nuevo widget `GBMapFeatureInfo`: tarjeta con los atributos del elemento clicado. Con `layers` (`FeatureInfoLayer[]`) se eligen las capas que la abren y, de cada una, el título (plantilla con atributos entre llaves, `'Embalse de {name}'`) y los atributos (`fields`: nombre, unidad, decimales, tipo). Los valores se escriben según su tipo (números con unidad, fechas, Sí/No, enlaces), el elemento se resalta y la plantilla se cambia con los slots `default`, `value` y `actions`. `MapAdapter` gana `onFeatureSelected()` (la selección, o `null` con un clic en vacío) y `getLayerName()`.
