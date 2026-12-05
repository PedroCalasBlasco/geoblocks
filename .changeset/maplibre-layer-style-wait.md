---
'@pedrocalasblasco/geoblocks': patch
---

Las capas de MapLibre que se añaden una vez arrancado el mapa ya aparecen aunque haya teselas cargando: antes esperaban un evento `load` que ya había pasado y no se llegaban a pintar.
