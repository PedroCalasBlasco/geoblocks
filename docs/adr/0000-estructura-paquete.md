# ADR 0000 — Nombre, prefijos y estructura del paquete

- **Estado**: Aceptada. La sección 2 (Prefijos) la modifica [ADR 0002](0002-prefijo-gb.md)
- **Fecha**: 2026-10-17
## Contexto

GeoBlocks nació como librería de widgets de web mapping y va a ser la base de varios proyectos web. Además de mapas, tendrá gráficas, tablas, componentes de detalle, layout y formularios.

Estado de partida que condiciona la decisión:

- **Un único entry** (`src/index.ts`) que reexporta todo, compilado a un solo bundle y a un solo `dist/index.d.ts` (`rollupTypes`).
- **Carpetas por tipo de archivo** (`components/`, `types/`, `composables/`...), no por dominio.
- Las dependencias de mapas (Leaflet, MapLibre, georaster...) son `peerDependencies` opcionales cargadas con **`import()` dinámico** y marcadas `external` en `vite.config.ts`. Por eso hoy no rompen a quien no use mapas.
- Una librería de gráficas como ECharts se usa con **imports estáticos** (`echarts/core` + `use([...])`). En un bundle único, ese `import` estático hace fallar el build de cualquier proyecto que no tenga ECharts instalado, aunque no use ninguna gráfica.
- `src/composables/useLayerManager.ts` importa tipos de `leaflet` y `maplibre-gl`. Con un `.d.ts` único, todo consumidor necesita esos tipos, use mapas o no.
- `src/types/playground.ts` (tipos internos del playground) se publica como API pública, y `MapLibraryOption`, que usa `GBMap`, vive ahí.
- Los prefijos de las variables y clases CSS no seguían una convención común.
- **Ningún proyecto consume todavía el paquete**, así que cualquier cambio de nombre o de API cuesta ahora lo mínimo.

## Decisión

### 1. Nombre: `@pedrocalasblasco/geoblocks`

- El scope `@pedrocalasblasco` lo fija la cuenta de GitHub en GitHub Packages: el `.npmrc` de cada proyecto apunta ese scope al registro de GitHub.
- GitHub Packages vincula el paquete al repositorio por `repository.url` de package.json.
- El nombre no habla solo de mapas, porque la mayoría de los componentes no lo serán.

### 2. Prefijos

> **Modificada por [ADR 0002](0002-prefijo-gb.md)**: el prefijo pasa de `AS` a `GB` (`GBMap*`, `GB*`, `--gb-*`, `gb-*`). La tabla se conserva como registro de la decisión original.

| Qué                                                              | Convención                                    | Ejemplo                                     |
| ---------------------------------------------------------------- | --------------------------------------------- | ------------------------------------------- |
| Componente que depende del mapa (va sobre él o necesita su estado) | `ASMap*`                                    | `ASMap`, `ASMapLegend`, `ASMapTimeControls` |
| Resto de componentes                                             | `AS*`                                         | `ASLineChart`, `ASTable`, `ASAppHeader`     |
| Composables                                                      | `use*` / `provide*`, sin prefijo              | `useTheme`, `useResolvedTheme`              |
| Tipos                                                            | Sin prefijo; `<Nombre>Props` / `<Nombre>Emits` | `ScaleProps`, `ScaleEmits`                  |
| Variables CSS                                                    | `--as-*`                                      | `--as-color-primary`                        |
| Clases CSS                                                       | `as-<componente>__<elemento>--<modificador>`  | `as-scale--dark`                            |
| Clave de inyección del tema                                      | `'as-theme'`                                  |                                             |

- Los prefijos anteriores se sustituyen sin alias de compatibilidad, porque no hay consumidores con temas personalizados.
- Si un componente `ASMap*` resulta útil fuera del mapa, se crea un `AS*` nuevo y genérico y el `ASMap*` pasa a usarlo por dentro. No se renombra el de mapa.

### 3. Estructura de carpetas por dominio

```
src/
├── index.ts            # Entry raíz: solo core
├── core/               # Tema, tokens, utilidades comunes. No depende de ningún dominio
│   ├── index.ts
│   ├── composables/    # useTheme (provideTheme, useResolvedTheme), useClickOutside
│   ├── styles/tokens.css
│   ├── types/          # theme.ts, common.ts
│   └── utils/          # resolveNamespace.ts
├── map/                # Entry /map
│   ├── index.ts
│   ├── components/     # GBMap y widgets GBMap* (se fusionan mapping/ y controls/)
│   ├── composables/    # useMapAdapter, useLayerManager
│   ├── layers/
│   ├── legend/
│   ├── types/          # map, layers, legend, <Nombre>Props.ts, MapLibraryOption
│   └── utils/          # mapScale.ts
├── charts/  table/  forms/  detail/  layout/   # Mismo esqueleto; cada uno se crea con su primer componente
└── playground/         # App de documentación; sus tipos pasan a playground/types.ts y dejan de ser públicos
```

Cada dominio tiene su `index.ts` como **única API pública** y sus tipos junto al código (`<dominio>/types/`), no en un `src/types/` global.

**Reglas de dependencia entre dominios**, impuestas con `no-restricted-imports` por carpeta en `eslint.config.js`:

| Dominio                          | Puede importar de                |
| -------------------------------- | -------------------------------- |
| `core`                           | nada (solo `vue` y `date-fns`)   |
| `table`, `forms`                 | `core`                           |
| `charts`                         | `core`, `forms`                  |
| `map`                            | `core`, `forms`                  |
| `detail`                         | `core`, `forms`, `charts`        |
| `layout`                         | `core`, `forms`                  |

- `map` puede usar las primitivas de `forms` (los botones de los controles de tiempo son `GBIconButton`). `forms` no tiene dependencias externas, así que `/map` sigue sin arrastrar ningún paquete que no sea de mapas.
- `charts` puede usar las primitivas de `forms` (la barra de herramientas usa `GBIconButton` y `GBMenu`). Como `forms` no tiene dependencias externas, `/charts` no arrastra nada que no sea de gráficas.
- Ningún dominio importa de `map`. La integración con el mapa se hace en el proyecto, a través de props y eventos.
- Todo lo que `detail` use de `charts` tiene que funcionar sin el motor de gráficas (p. ej. un `GBSparkline` en SVG propio). Si no, importar `/detail` arrastraría ECharts.

### 4. Entry points por subpath

En `package.json` solo se declaran los subpaths que ya tienen contenido: al principio, `.` y `./map`; `./charts` se añade con la primera gráfica, y así sucesivamente.

```json
"exports": {
  ".":     { "types": "./dist/index.d.ts", "import": "./dist/index.js", "require": "./dist/index.cjs" },
  "./map": { "types": "./dist/map.d.ts",   "import": "./dist/map.js",   "require": "./dist/map.cjs" },
  "./style.css": "./dist/style.css"
},
"typesVersions": { "*": { "map": ["./dist/map.d.ts"] } }
```

- `typesVersions` es un respaldo para proyectos con `moduleResolution: "node"`, que no leen `exports`.
- `vite.config.ts`:
  - `build.lib.entry` es un objeto (`{ index: 'src/index.ts', map: 'src/map/index.ts', ... }`) con `fileName: (format, name) => \`${name}.${format === 'es' ? 'js' : 'cjs'}\``. El código compartido sale en chunks automáticos.
  - `rollupOptions.external` se **deriva de `package.json`** (`dependencies`, `peerDependencies` y `optionalPeerDependencies`; `id === dep || id.startsWith(dep + '/')`) en vez de mantener una lista a mano. Añadir una dependencia pesada a `optionalPeerDependencies` basta para que no se empaquete.
  - `vite-plugin-dts` genera un `.d.ts` por entry. Si el `rollupTypes` multi-entry da problemas, se emiten los `.d.ts` sin agrupar y `exports.*.types` apunta a ellos.
- **CSS**: un único `dist/style.css` (`cssCodeSplit: false`) que el proyecto importa una vez. Se revisará si supera ~100 KB.
- **Dependencias pesadas**: siempre en `optionalPeerDependencies` (ver la actualización de 2026-11-10 al final). Las de mapas se siguen cargando con `import()` dinámico. ECharts puede importarse de forma estática porque queda aislado en `/charts`.

### 5. Paquete único con subpaths, no monorepo

- **Tree-shaking**: un subpath es una frontera tan dura como un paquete separado. Lo que el proyecto no importa no se resuelve ni se empaqueta: un proyecto sin ECharts nunca carga `dist/charts.js`, y uno sin mapas no necesita los tipos de Leaflet.
- **Versionado (changesets)**: una versión y un CHANGELOG. En un monorepo, `core` (tokens, tema, i18n) sería dependencia de todos los demás paquetes, y cada cambio suyo obligaría a coordinar versiones y rangos de peer. Combinaciones `core@x` + `charts@y` en un proyecto darían errores de tema difíciles de diagnosticar. Con un paquete único el flujo actual de changesets no cambia.
- **CI**: el workflow actual (`lint` → `type-check` → `build` → `build:playground`) sirve sin cambios. Un monorepo necesitaría workspaces, orden de build (`core` primero) y publicación por paquete.
- **Guardarraíl**: un script `scripts/check-entries.mjs` en CI, tras el build, recorre el grafo de imports de cada entry de `dist/` y falla si `index` alcanza un peer opcional o el chunk de otro dominio, o si un dominio alcanza uno que sus reglas no permiten.

## Consecuencias

**Positivas**

- Un proyecto instala un solo paquete y solo paga lo que importa: `@pedrocalasblasco/geoblocks` (core), `@pedrocalasblasco/geoblocks/map`, `@pedrocalasblasco/geoblocks/charts`...
- Añadir un dominio nuevo es mecánico: carpeta `src/<dominio>/`, entry en `vite.config.ts`, subpath en `package.json` y regla en ESLint.
- Las reglas de dependencia y `check-entries` evitan que, con el tiempo, un dominio arrastre el motor de otro sin que nadie lo note.
- La estructura `src/<dominio>/` se convierte 1:1 en paquetes de workspace si algún día hace falta separar.

**Costes**

- La reorganización implica mover casi todos los archivos (con `git mv`) y renombrar las clases y variables CSS en todos los componentes y en el playground.
- Los imports cambian: `GBMap*` pasa a importarse desde `@pedrocalasblasco/geoblocks/map`, no desde la raíz.
- Un arreglo en un dominio sube la versión del paquete entero. Es inocuo, pero el CHANGELOG mezcla dominios (cada changeset indicará el suyo).
- Con un único `style.css`, un proyecto carga el CSS de todos los dominios aunque no los use. Es aceptable mientras sea pequeño.

## Alternativas descartadas

- **Monorepo con un paquete por dominio** (`@pedrocalasblasco/geoblocks-core`, `-map`, `-charts`...). Ofrece el mismo aislamiento que los subpaths, pero añade coordinación de versiones entre paquetes, workspaces y publicación múltiple, sin ninguna ventaja de bundle.
- **Un nombre solo de mapas**. Quedaría engañoso cuando la mayoría de los componentes no sean de mapas, y renombrar después, con consumidores, sería mucho más caro.
- **Bundle único con todo cargado por `import()` dinámico**. Evitaría los subpaths, pero obligaría a que todo componente con dependencias pesadas sea asíncrono, y seguiría exigiendo los tipos de todas las dependencias en un `.d.ts` único.

## Cuándo revisar esta decisión

- Si un dominio necesita su propio ritmo de releases o pasa a tener un equipo propietario distinto, se evalúa separarlo en un paquete de workspace.
- Si `dist/style.css` supera ~100 KB, se pasa a CSS por subpath (`cssCodeSplit: true`).

## Actualización (2026-11-10): motores en `optionalPeerDependencies`

Al instalar el paquete en el primer proyecto, npm instaló **todos** los motores (Leaflet, MapLibre, ECharts, ApexCharts, georaster...): 467 paquetes, entre ellos webpack 4 (dependencia de `georaster`) con 17 vulnerabilidades. El motivo: **GitHub Packages no sirve `peerDependenciesMeta`** en los metadatos del paquete, así que npm (que desde la versión 7 instala las `peerDependencies` solo) las tomaba todas por obligatorias.

Decisión:

- `peerDependencies` solo lleva `vue`.
- Los motores pasan a **`optionalPeerDependencies`**, un campo propio que npm ignora. Guarda la lista y los rangos de versión en un único sitio: `vite.config.ts` lo usa para `external`, y el README los documenta para el proyecto.
- `scripts/check-entries.mjs` falla si un motor vuelve a `peerDependencies`, si reaparece `peerDependenciesMeta`, si un paquete permitido a un entry no está en `optionalPeerDependencies` o si alguno de estos no está en `devDependencies` (tests y playground).

Coste: npm ya no avisa si el proyecto instala una versión de un motor fuera de rango. Se compensa documentando los rangos, y con el error legible que muestran `GBMap` y `GBChart` cuando falta el motor.

Alternativas descartadas: `legacy-peer-deps=true` en el `.npmrc` de cada proyecto (lo tendría que recordar cada proyecto y desactiva también la comprobación de `vue`), y publicar en el registro público de npm (que sí sirve el campo, pero el paquete es privado).
