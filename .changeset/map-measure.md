---
'@pedrocalasblasco/geoblocks': minor
---

Nuevo widget `GBMapMeasure`: barra de medida con línea, polígono, rectángulo y círculo. Cada clic pone un vértice y la medida se ve en vivo (longitud; perímetro y superficie; radio), medida sobre la esfera. Doble clic, Intro o «Terminar» acaban la figura; Esc cancela y Retroceso quita el último vértice. Props `tools`, `tool` (v-model), `units` (`'metric' | 'imperial'`), `multiple`, `accentColor`, `iconColor` y las comunes de overlay; eventos `measure-changed`, `measure-completed`, `cleared` y `update:tool`.
