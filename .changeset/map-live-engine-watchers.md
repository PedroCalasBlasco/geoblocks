---
'@pedrocalasblasco/geoblocks': patch
---

`GBMap` ya no falla al cambiar `mapLibrary` a la vez que `center`, `zoom`, `pitch`, `bearing` o `bounds`: sus watchers usan el motor del mapa vivo, no el de la prop.
