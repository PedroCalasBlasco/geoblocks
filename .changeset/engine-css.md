---
'@pedrocalasblasco/geoblocks': minor
---

`GBMap` ya no importa el CSS de Leaflet ni de MapLibre: lo importa la app, solo el del motor que use. En la 0.2.0, si faltaba uno de los dos motores, Vite sustituía el import de su `.css` por un marcador (`__vite-optional-peer-dep:…`) que rompía el servidor de desarrollo, así que había que instalar los dos aunque se usara uno. Ahora quien use un solo motor instala solo ese.

⚠️ Añade en `main.ts` el CSS del motor que uses:

```ts
import 'leaflet/dist/leaflet.css' // map-library="leaflet"
import 'maplibre-gl/dist/maplibre-gl.css' // map-library="maplibre"
```

Si falta, `GBMap` avisa una vez en consola de qué archivo hay que importar. El README también corrige dónde va `provideMaplibreWorker`: en el `setup` del componente raíz (`App.vue`), no en `main.ts`, porque es un `provide` de Vue.
