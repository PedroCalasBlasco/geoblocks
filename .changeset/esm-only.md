---
'@pedrocalasblasco/geoblocks': patch
---

El paquete solo se publica en ESM y sin sourcemaps: pasa de 2,2 MB a unos 460 kB (de 9,5 MB a 1,9 MB instalado). Los proyectos Vue 3 con Vite, Nuxt o Vitest no notan nada. Quien cargue la librería con `require()` necesita Node 22 o posterior, o un bundler.
