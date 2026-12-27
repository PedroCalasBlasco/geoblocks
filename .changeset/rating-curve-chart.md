---
'@pedrocalasblasco/geoblocks': minor
---

`GBRatingCurveChart` en `/charts`: la curva de gasto (nivel–caudal), la sexta de las gráficas con semántica.

- **Qué dibuja**: el caudal en X y el nivel en Y, con las curvas en tramos Q = a·(h − h0)^b y su vigencia (la más reciente o `active-curve`, continua; las demás, discontinuas) y los aforos, cada uno del color de la curva vigente en su fecha.
- **Desvío**: el tooltip da el de cada aforo respecto a su curva.
- **Tolerancia** (`tolerance`): banda ±N % del caudal alrededor de la curva resaltada.
- **Nivel actual** (`current`): punto sobre la curva y línea con el nivel y su caudal.
- **Ejes**: lineales, o los dos logarítmicos con `log-scale`.
- **Funciones puras** exportadas: `ratingDischarge`, `ratingLevel`, `gaugingDeviation`, `curveAt` y `fitRatingCurve` (ajuste de un tramo por mínimos cuadrados en logaritmos), además de `buildRatingCurve`.
- `GBChart`: `x-axis.scale: 'log'` en los ejes X numéricos y `notes` en las series (un texto por punto para el tooltip).
- Chart.js: el tooltip de modo item muestra el punto señalado aunque el cursor no esté justo en su X.
