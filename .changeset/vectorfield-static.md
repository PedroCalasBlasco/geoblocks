---
'@pedrocalasblasco/geoblocks': minor
---

Capa `'vectorfield'`: símbolos quietos. `style.arrows` pinta flechas (con el largo según la velocidad o fijo), `style.barbs` barbas de viento de la OMM en nudos (con `units` de los datos) y `style.streamlines` líneas de corriente repartidas a la misma distancia, con puntas de flecha. Flechas y barbas van en una rejilla anclada al mapa, y los tres se pintan una vez por vista. Una capa pinta una sola cosa (partículas, crestas o uno de estos símbolos). `options.gradient` calcula el campo como gradiente de una banda escalar (p. ej. el nivel piezométrico), hacia lo bajo o lo alto y con un factor. Nuevos tipos `ArrowsStyle`, `BarbsStyle`, `BarbsUnits`, `StreamlinesStyle` y `VectorFieldGradient`.
