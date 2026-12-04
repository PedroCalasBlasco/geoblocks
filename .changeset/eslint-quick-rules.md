---
'@pedrocalasblasco/geoblocks': patch
---

Mejoras de tipos, sin cambios de comportamiento:

- `isGroup` (`/forms`) es ahora un type guard: tras comprobarlo, `node.children` ya no es opcional.
- `useLayerManager` (`/map`) declara su tipo de retorno, que se exporta como `LayerManager`.
