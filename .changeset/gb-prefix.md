---
'@pedrocalasblasco/geoblocks': minor
---

⚠️ **Cambio incompatible**: el prefijo de la librería pasa de `AS` a `GB` (de GeoBlocks). Ver [ADR 0002](docs/adr/0002-prefijo-gb.md).

- Componentes: `ASMap` → `GBMap`, `ASSelect` → `GBSelect`... (todos los exportados), y el tipo `ASMapProps` → `GBMapProps`.
- Clases CSS: `as-*` → `gb-*`, incluidas las de tema (`.as-light`, `.as-dark`, `.as-theme-auto` → `.gb-light`, `.gb-dark`, `.gb-theme-auto`).
- Variables de tema: `--as-*` → `--gb-*`. Un proyecto que personalice tokens tiene que renombrarlos.
