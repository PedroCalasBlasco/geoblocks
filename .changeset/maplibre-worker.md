---
'@pedrocalasblasco/geoblocks': minor
---

El worker de MapLibre lo aporta el proyecto, con `provideMaplibreWorker(url)` en la raíz de la app o con la prop `maplibreWorkerUrl` de `GBMap`. En la 0.1.0, `GBMap` lo importaba con `?worker&url`, y eso hacía caer el preempaquetado de dependencias de Vite (`UNLOADABLE_DEPENDENCY`) en cualquier proyecto que importase `/map`, usara MapLibre o no. Ahora la librería no usa sintaxis propia de ningún bundler.

⚠️ Quien use `map-library="maplibre"` tiene que añadir, con Vite:

```ts
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import { provideMaplibreWorker } from '@pedrocalasblasco/geoblocks/map'

provideMaplibreWorker(workerUrl)
```

Sin URL, `GBMap` avisa una vez en consola. Además, los `.js` publicados ya no apuntan a sourcemaps que no se incluyen en el paquete, y desaparecen los avisos `Failed to load source map`.
