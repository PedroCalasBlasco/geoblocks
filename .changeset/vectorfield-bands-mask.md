---
'@pedrocalasblasco/geoblocks': minor
---

Capa `'vectorfield'`: bandas, dirección por grados y máscara. La rejilla admite más valores por celda (`values`, o el canal azul de un PNG con `blue`), y el color de las partículas puede depender de cualquier banda además de `'speed'`. `options.direction` saca la dirección de una banda de grados (`convention: 'from' | 'to'`, con un módulo opcional), sin necesidad de `u` ni `v`. `options.mask` limita dónde vale el campo: dentro o fuera de unos polígonos, en una franja de costa de `width` metros o según el umbral de una banda; las partículas ni nacen ni entran en lo tapado. Nuevos tipos `VectorFieldDirection`, `VectorFieldMask`, `VectorFieldMaskGeometry` y `VectorFieldThreshold`. `VectorFieldGrid.u` y `v` pasan a ser opcionales (obligatorios salvo con `direction`).
