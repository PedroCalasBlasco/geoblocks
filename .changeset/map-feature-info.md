---
'@pedrocalasblasco/geoblocks': minor
---

Nuevo widget `GBMapFeatureInfo`: tarjeta con los atributos del elemento clicado. Con `layers` (`FeatureInfoLayer[]`) se eligen las capas que la abren y, de cada una, el título (plantilla con atributos entre llaves, `'Embalse de {name}'`) y los atributos (`fields`: nombre, unidad, decimales, tipo). Los valores se escriben según su tipo (números con unidad, fechas, Sí/No, enlaces), el elemento se marca como seleccionado en su capa (se ilumina y crece un poco, sin dibujar nada encima) y la plantilla se cambia con los slots `default`, `value` y `actions` (el pie de las acciones se oculta con `showFooter`). `MapAdapter` gana `onFeatureSelected()` (la selección, o `null` con un clic en vacío) `getLayerName()` y `setSelectedFeature()` (marca un elemento como seleccionado en su capa, o ninguno con `null`); `useLayerManager` gana `selectFeature()`.
