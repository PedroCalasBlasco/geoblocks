# CLAUDE.md

**GeoBlocks**: librería de componentes **Vue 3 + TypeScript** (`@pedrocalasblasco/geoblocks`), publicada en npm (solo ESM; el playground, en GitHub Pages). Nació para web mapping y va a crecer con gráficas, tablas, paneles de detalle, layout y formularios. **Idiomas del repo**: nombres de código (variables, funciones, tipos, componentes) en **inglés**; JSDoc, comentarios y documentación en **español**; commits y nombres de test en **inglés**. El README va en los dos: `README.md` en **inglés** (el que muestran GitHub y npm) y `README.es.md` en **español**, con el mismo contenido y la misma estructura.

## Arquitectura

- **Componentes controlados**: reciben datos ya resueltos por props y emiten eventos (`update:*` para `v-model`, `*-changed`/`*-selected` para lo demás). Nunca leen ni escriben un store (ni Pinia ni Vuex) ni hacen peticiones por su cuenta, salvo funciones que aporte el proyecto por prop. Excepción: la geocodificación usa Nominatim público por defecto, y el proyecto elige otro servidor con `provideGeocoder` o la prop `geocoder` (`useGeocoder` resuelve prop → provisto → Nominatim).
- **Sin framework de UI** (nada de Vuetify ni similares): `<button>` nativos estilizados, iconos como SVG inline, estilos `scoped` y autocontenidos.
- **Dependencias pesadas (motores de mapas y gráficas) en `peerDependencies` opcionales**: cada una con `optional: true` en `peerDependenciesMeta` (solo `vue` es obligatoria), para que npm no las instale pero avise de versiones incompatibles. Cada una va también en `devDependencies` y en la regla de su entry en `check-entries.mjs`, que comprueba todo esto. `vite.config.ts` deriva `external` de `dependencies` + `peerDependencies`: nunca se empaquetan. Las de mapas se cargan con `import()` dinámico. La única dependencia directa es `date-fns`.
- **Agnóstica del motor**: solo `GBMap`, `src/map/layers/` y `src/map/adapters/` tocan Leaflet o MapLibre. El resto de widgets nunca importan una librería de mapas: hablan con el mapa por el `MapAdapter` que `GBMap` provee a su slot (`useMapAdapter()`), con `flyTo`, `setGraphics` (gráficos propios por `ownerId`), `setInteraction` (cursor, doble clic, `captureClicks`) y `onPointer`. Una capacidad nueva del adaptador se implementa en `MapEngine` para los dos motores (`adapters/leaflet.ts` y `adapters/maplibre.ts`), con lo común en `adapters/hub.ts`.
- **Prefijos**: `GBMap*` para componentes que dependen del mapa (se colocan sobre él o necesitan su estado: `GBMap`, `GBMapLegend`...) y `GB*` para el resto (`GBLineChart`, `GBTable`, `GBAppHeader`...). Clases CSS `gb-*` y variables `--gb-*`. Decisiones de nombre, dominios y entry points en [ADR 0000](docs/adr/0000-estructura-paquete.md); el prefijo GB, en [ADR 0002](docs/adr/0002-prefijo-gb.md).
- Alias `@/` = `src/`.
- `docs/` (ADR, planes, PDF) es solo local: está en `.gitignore` y no se versiona. Sus enlaces de este archivo funcionan en local, pero el README, el código y los changesets no lo enlazan.

### Estructura

```
src/
├── index.ts          # Entry raíz `@pedrocalasblasco/geoblocks`: solo reexporta core
├── core/             # Tema (useTheme), styles/tokens.css, i18n, icons/ + GBIcon, GBStatusBadge (la comparten detail y table), useClickOutside, utils/ (formatos, contraste, tramas, CSV, niveles de aviso...)
├── charts/           # Entry `/charts`: components/, core/ (resolveSpec, tooltip, hydrograph, precipitation, hydroYear, reservoir, seasonal, yearChart, climogram, anomaly, flowDuration, ratingCurve, windRose, calendar, calendarClasses, useChart, sync, data, describe, patterns, sparkline), engines/ (echarts, chartjs; chartjsCanvas, el lienzo propio de Chart.js que usan chartjsPolar y chartjsCalendar; polar y calendar, la geometría común de cada uno), types/. `GBSparkline` es SVG puro, sin motor (lo usa table)
├── forms/            # Entry `/forms`: primitivas (GBButton, GBInput, GBSelect, GBSlider...), fechas (GBDatePicker, GBDateRangePicker), GBSearchInput y piezas de panel (GBCollapsible, GBTreeList; lógica pura en utils/tree.ts); styles/ con los parciales SCSS compartidos (`_control-box`, `_listbox`, `_popover`), que cada componente carga con `@use`
├── detail/           # Entry `/detail`: ficha de estación (GBDetailHeader, GBCard, GBStatusBadge) y tarjetas hidrológicas; utils/hydro.ts (alertLevelOf, summarizeSeries...)
├── layout/           # Entry `/layout`: GBAppShell, que coordina sus piezas GBApp* (TopBar, Brand, Search, UserMenu, Rail, Drawer, DetailPanel, BottomPanel, BottomSheet, MobileMenu, PanelHeader); composables/ con useAppShellContext (público) y usePanelResize, useShellLayout, useSectionPanel y useMobileSheet (internos)
├── table/            # Entry `/table`: GBTable (genérico sobre el tipo de fila) y sus piezas internas (GBTableHead, GBTableHeaderCell, GBTableColumnResizer, GBTableRow, GBTableCell, GBTableActions, GBTableCards, GBTableStatus), GBTableToolbar y GBTablePagination; composables/ con useTableState (público) y useGridNavigation, useVirtualRows, useColumnLayout, useCardMode, useTableSelection, useColumnExtents y useRowActions (internos); utils/ con sortRows, formatCell, filterRows, paginate, tableToCsv, la selección, columns (columnas fijas), cards y richCells (celdas ricas)
├── map/              # Entry `/map`
│   ├── index.ts      # Única API pública del dominio (componentes, composables, layers, legend y tipos)
│   ├── components/   # GBMap + widgets GBMap*
│   ├── adapters/     # MapAdapter que provee GBMap: hub común + motor Leaflet y MapLibre
│   ├── composables/  # useMapAdapter, useLayerManager, useGeocoder
│   ├── geocoding/    # createNominatimGeocoder (geocodificador por defecto)
│   ├── layers/  legend/   # Adapters por tipo de capa / de leyenda
│   ├── types/        # <Nombre>Props.ts + map, layers, legend
│   └── utils/        # mapScale, geodesy (distancias, áreas, círculos), coordinates (leer y escribir)
├── playground/       # App de documentación interactiva (no se publica). Sus tipos en playground/types.ts
└── vite-env.d.ts
```

Cada dominio (`core`, `map`, `charts`, `forms`, `detail`, `layout` y `table`) tiene la misma forma interna y un `index.ts` como única API pública.

**Fronteras entre dominios**:

- Los imports entre dominios van siempre por `@/<dominio>/...`.
- Qué dominio puede importar de cuál está en `DOMAIN_DEPENDENCIES` de `eslint.config.js` (`core` de ninguno; `map` y `charts` de `core` y `forms`...), y ESLint falla si se cruza.
- Tras el build, `npm run check:entries` (`scripts/check-entries.mjs`) comprueba lo mismo en `dist/`, más los paquetes externos permitidos a cada entry.

**Dominio nuevo**:

1. Crear `src/<dominio>/index.ts`.
2. Añadir el entry en `entries` de `vite.config.ts` y en `include` de `dts` y `tsconfig.build.json`.
3. Añadir el subpath en `exports` y `typesVersions` de package.json.
4. Añadir la regla en `RULES` de `check-entries.mjs` y en `DOMAIN_DEPENDENCIES`.

### Anatomía de un componente

1. **Tipos** en `src/<dominio>/types/<Nombre>Props.ts`: `interface <Nombre>Props` + `interface <Nombre>Emits` (sintaxis de tuplas: `'update:modelValue': [value: string]`) y los tipos auxiliares (`<Nombre>Position`, `<Nombre>Option`...).
   - JSDoc en español en la interfaz y en **cada** prop/evento. Usa `@default` en toda prop opcional con valor por defecto.
   - Cada prop tiene que ser coherente con `withDefaults`.
2. **Componente** en `src/<dominio>/components/<Nombre>.vue`, con los bloques en el orden `<template>` → `<script setup lang="ts">` → `<style scoped lang="scss">` y el `<script setup>` ordenado como dice [Normas de código](#normas-de-código):
   - `withDefaults(defineProps<XProps>(), {...})` y `defineEmits<XEmits>()`.
   - Un bloque JSDoc tras los imports que explique qué hace, que es controlado y un `@example` con el uso en plantilla.
   - Clases CSS con prefijo `gb-` en estilo BEM (`gb-button-toggle--top-left`).
3. **Exports**: en `src/<dominio>/index.ts`, tanto el componente (`export { default as X } from './components/X.vue'`) como sus tipos (`export type {...} from './types/XProps'`).
4. Accesibilidad: roles y `aria-*` correctos, manejo con teclado y foco visible (`--gb-focus-ring`).

### Iconos

- **Toda prop de icono es un `IconValue`** (`@/core/types/icon`) y se pinta con `GBIcon` (`@/core/components/GBIcon.vue`), con `currentColor`. Nunca se pinta un icono con un `<svg>` propio. Un `IconValue` puede ser:
  - un trazado SVG de 24 × 24 (el formato de `@mdi/js`), que se detecta con `isSvgPath`;
  - un componente de cualquier librería (Lucide, Font Awesome...), o `{ component, props }`;
  - un nombre (`'mdi:layers'`, `'mdi-layers'`...), que traduce el resolvedor que el proyecto registra con `provideIcons` a un trazado, un componente o las clases de una fuente. Si nadie lo resuelve, deja un hueco del mismo tamaño y avisa una vez en consola.
- **La librería no depende de ninguna librería de iconos** (ni `@mdi/js`, ni Iconify, ni fuentes): el proyecto elige. En el playground están como `devDependencies`, y su resolvedor está en `src/playground/utils/icons.ts` (carga los juegos completos aparte, con `import()`).
- **Set interno mínimo** en `src/core/icons/icons.ts` (`ICONS`, de Material Design Icons): solo entra un icono si lo usa un componente de la librería. No se exporta.
- **Slot como vía de escape** (`#icon`, `#prefix`, `#suffix`...) para lo que no sea un trazado de un color: logos, SVG multicolor, imágenes.
- Decorativo por defecto (`aria-hidden`): el nombre accesible lo pone el control que lo contiene. Un botón solo con icono exige `label` (`GBIconButton`).

Los widgets flotantes sobre el mapa comparten las props `position`, `offset` (number = px, string tal cual), `theme` y, si aplica, `accentColor`.

## Theming

- Los tokens son variables CSS `--gb-*` en `src/core/styles/tokens.css`.
  - Cada color se declara una vez con `light-dark(claro, oscuro)`, y el modo lo decide el `color-scheme`: sin clase o `.gb-light` es claro, `.gb-dark` oscuro y `.gb-theme-auto` sigue al sistema.
  - Grupos: color de interfaz, tipografía, espaciado (`--gb-space-N`), radios, sombras, z-index (`--gb-z-*`), datos (`--gb-data-*`) y avisos (`--gb-alert-*`).
  - Su import es opcional: **todo `var()` lleva fallback inline**, p. ej. `var(--gb-radius, 10px)`, para que el componente funcione sin `tokens.css`.
- **Usa los tokens, no valores sueltos**: espaciados, tamaños de letra, radios y z-index salen de la escala. Los controles flotantes sobre el mapa usan `var(--gb-z-map-control, 1000)`.
- **SCSS solo para anidar y para mixins**, nunca para colores ni tamaños: una variable SCSS se fija al compilar y rompería el theming en tiempo de ejecución. Los valores siempre salen de `var(--gb-*)`.
- **Colores de datos** (para gráficas, leyendas, mapas temáticos):
  - `--gb-data-cat-1..8` para identidad de series, en orden y sin ciclar; una 9.ª serie va a "Otros".
  - `--gb-data-seq-100..700` para magnitud.
  - `--gb-data-div-*` para polaridad.
  - `--gb-alert-<nivel>` (`normal`/`amarillo`/`naranja`/`rojo`) está **reservado** a niveles de aviso: nunca como "serie 4" y siempre con texto o icono.
  - Variantes de aviso: `-text` para el texto sobre el relleno y `-strong` para líneas o iconos sobre la superficie.
- **Contraste**: `src/core/styles/tokens.spec.ts` comprueba WCAG AA de todos los tokens en ambos modos (textos ≥ 4.5:1, marcas ≥ 3:1). Un color nuevo o cambiado tiene que pasarlo; para la paleta categórica, valida además la separación para daltonismo.
- **Desde JS** (motores de gráficas, canvas): `readTokens(el)` devuelve los valores resueltos para el tema de `el`, y `useTokens(target)` los mantiene al día cuando cambia el tema. El tipo `ThemeTokens` (`src/core/types/theme.ts`) refleja los tokens: si añades uno, actualiza el CSS, el tipo y `readTokens`.
- **`provideTheme(mode)`** (`src/core/composables/useTheme.ts`): el proyecto lo llama una vez en la raíz (`light | dark | auto`) y todos los widgets lo heredan.
- **Prop `theme`** (`'dark' | 'light'`, opcional, **sin default en `withDefaults`**): tiene prioridad sobre el tema global. Todo componente la resuelve con `const resolvedTheme = useResolvedTheme(() => props.theme)`, que aplica la prop, luego `provideTheme` y por último `'dark'`. Se aplica como clase modificadora (`gb-<widget>--${resolvedTheme}`). En el JSDoc del tipo, documenta la herencia en vez de `@default 'dark'`.
- **Las clases `--dark`/`--light` de un widget solo fijan `color-scheme`**, nunca valores. Los colores van en la regla raíz del widget, desde tokens con fallback `light-dark()`. Por ejemplo, en los overlays sobre el mapa: `--gb-color-text: var(--gb-overlay-text, light-dark(#0f172a, #ffffff))`. Así el proyecto los personaliza vía tokens y el widget funciona sin `tokens.css`. Si un widget necesita un valor propio distinto del token (p. ej. `GBMapScale`, más transparente), lo declara con `light-dark()` y un comentario que explique por qué.
- `useTheme()` es para quien necesite leer o cambiar el contexto. Si no lo hay, crea uno local en `auto`, así que los widgets no lo usan para resolver su tema.
- `accentColor`: color CSS libre para tintar el elemento activo de un widget.

## Textos e idiomas

- **Idioma principal: español de España (`es` → `es-ES`)**. Es el idioma de referencia de los textos (`es` en `messages.ts` define todas las claves) y el valor por defecto en todas partes: sin `provideLocale`, en `provideLocale()`, como respaldo de claves e idiomas que falten y en los formateadores puros. Formato de España: coma decimal, `dd/mm/aaaa` y reloj de 24 h. El inglés y el resto de idiomas son secundarios.
- **Ningún texto visible ni `aria-label` va escrito a mano en un componente**:
  - Se pide con `const { t } = useLocale()` y `t('<componente>.<texto>', { param })`.
  - Las claves viven en `src/core/i18n/messages.ts`: añade la clave en `es` (la referencia) **y** en `en`.
  - Los textos que vienen de una prop (p. ej. `title`) se resuelven como `props.title ?? t('...')`, sin default en `withDefaults`.
  - Un texto con un número delante de un sustantivo es plural: `{ one: '{count} resultado', other: '{count} resultados' }`, y se pide con `t(clave, { count })`. Nada de elegir la clave a mano con `count === 1`. Fuera de un componente, `createTranslator()`.
- **Ningún número, fecha o unidad se formatea a mano**: nada de `toLocaleString`, `Intl.*('es-ES')` ni `format()` de date-fns sin locale. Usa los formateadores de `useLocale()`:
  - `formatNumber`.
  - `formatDate(fecha, preset | opcionesIntl | { pattern })`.
  - `formatDuration`.
  - `formatUnit(valor, 'm³/s' | 'mm' | 'mm/h' | 'hm³' | 'm' | 'km' | 'm²' | 'ha' | 'km²' | '%' | '°C')`.
  - `formatLength(metros)` y `formatArea(m²)`, que eligen la unidad (m/km; m²/ha/km²).

  Ya van ligados al idioma activo, y fuera de un componente se usan las versiones puras de `src/core/utils/format.ts`.
- **Idiomas**:
  - `provideLocale(code)` en la raíz de la app. Sin él, español.
  - `es`, `en` (en-GB) y `en-US` (los textos de `en` con ortografía americana, en `enUS`) vienen incluidos.
  - ca/eu/gl los define el proyecto con `provideLocale(code, { locales: { ca: { intl, messages, dateFns } } })`. Las claves que falten caen al español.
- No se usa vue-i18n: la librería necesita pocos textos con interpolación simple, y no debe obligar a cada proyecto a instalar y configurar un plugin.

## Gráficas

Decisión y diferencias entre motores en [ADR 0001](docs/adr/0001-motores-graficas.md).

- **Flujo**: `GBChart` (props) → `resolveSpec` (más tokens e idioma) → `ResolvedChartSpec` → una traducción pura por motor (`toEChartsOption`, `toChartJsConfigs`). Los motores se cargan con `import()` dinámico; nunca se importan de forma estática.
- **Toda decisión común va en `resolveSpec`**, no en un motor: colores, ejes, formatos, rango X, valores que un eje debe incluir...
- **Una capacidad nueva se implementa en los dos motores**. Si uno no puede ofrecerla, se documenta en la tabla del ADR.
  - Los tests de `engines/engines.spec.ts` comprueban que los dos traducen lo mismo.
  - La comprobación visual se hace con capturas de los dos motores en claro y oscuro.
- **Componentes de dominio** (como `GBHydrographChart`) = una función pura `build*()` que devuelve props de `GBChart`, más un componente que la renderiza. Así funcionan con los dos motores sin código propio.
- **Colores de series**: por defecto, la paleta categórica en orden. Para fijar un color del tema que respete claro/oscuro, usa `'var(--gb-data-cat-N)'`.
- **Exportación y accesibilidad son comunes**, no de cada motor:
  - El motor solo entrega sus paneles como imagen; `engines/exportImage.ts` los compone con la leyenda.
  - La tabla de datos y el CSV salen de `core/data.ts`; el nombre, la descripción y los anuncios del teclado, de `core/describe.ts`; las tramas, de `@/core/utils/patterns.ts` (comunes con los mapas), y sus colores en cada serie, de `core/patterns.ts`.
  - Toda serie nueva tiene que salir en el CSV y en la tabla.
  - Un relleno nuevo tiene que admitir `pattern`.

## Playground

`npm run dev` (http://localhost:5173); publicado en GitHub Pages desde `main` (`.github/workflows/pages.yml`). **Todo componente, prop o evento nuevo debe verse en el playground, no basta con el código fuente:**

- **Registro único**: `src/playground/registry.ts` (`RegistryEntry`), con `id`, `name`, `category`, `description`, `propsSchema` (props editables, tipos en `propTypes.ts`) y `events` (`EventDoc`). Si hace falta, también `staticProps` (datos complejos de ejemplo) y `bindings` (listeners que sincronizan el estado y registran en el log de eventos).
- **Compositor sobre mapa**: si el widget se puede colocar sobre el mapa, añade `composer: { label, omitProps?, staticProps? }` a su entrada. `utils/widgetRegistry.ts` se deriva de ahí: no lo edites a mano.
- **Banco de estilos** (vista "Estilos", `StylesPage.vue`): una pieza nueva del lenguaje de `LayerStyle` lleva su preset en `utils/stylePresets.ts`, con el `group` en que sale en el catálogo; `stylePresets.spec.ts` comprueba que todos son válidos en los dos motores.
- Usa `THEME_FIELD` (en `registry.ts`) para la prop `theme`. Su opción vacía significa "sin prop": el widget hereda el tema global del playground.
- **Categorías**: están en `COMPONENT_CATEGORIES` (`propTypes.ts`), una por dominio: `mapping`, `controls`, `layers`, `charts`, `tables`, `detail`, `layout` y `forms`. Cada una tiene su título, su tipo de vista previa y su vista (`view`): `forms` sale en **Básicos** (`#basics/...`) y el resto, en la galería (`#gallery/...`). El `PlaygroundSidebar` lista todas las de su vista; las vacías muestran "Próximamente".
  - `preview: 'map'`: escenario de los widgets de mapa.
  - `preview: 'canvas'`: lienzo neutro a todo el ancho, redimensionable y con presets Móvil/Tableta/Escritorio, para comprobar el responsive de gráficas, tablas, etc.
- **Tema e idioma del playground** son globales, en la barra superior: `provideTheme` y `provideLocale` en `App.vue`.
- **Bilingüe**: los textos del playground (descripciones, etiquetas y ayudas del registro, títulos de ejemplos, la interfaz) son `LocalizedText`: `{ es, en }`. Se pintan con `tx()` de `usePlaygroundText()` (`utils/text.ts`), que sigue al idioma de la barra superior. Toda entrada va traducida (`registry.spec.ts` lo comprueba), y su nombre visible, si no es el del componente, va en `title`. Los datos de ejemplo (estaciones, capas, series) y los snippets de código se quedan en español.
- Los datos de ejemplo son sintéticos y autónomos (sin backend), en `src/playground/utils/`.

## Tests

Vitest + `@vue/test-utils` + jsdom (`vitest.config.ts`).

- `npm run test`: una pasada.
- `npm run test:watch`: modo vigilancia.
- `npm run test:coverage`: con cobertura, que es lo que corre el CI. El informe HTML queda en `coverage/`.

**Co-locados**: cada test va junto a lo que prueba, `X.spec.ts` al lado de `X.ts` o `X.vue` (p. ej. `src/map/utils/mapScale.spec.ts`). Motivos:

- La librería se organiza por dominios con fronteras estrictas. Un test vive dentro de su dominio, se mueve con él (`git mv` de la carpeta) y le aplican las mismas reglas de ESLint.
- Un componente sin `.spec.ts` al lado salta a la vista en el explorador. Una carpeta `tests/` aparte se desincroniza del código sin que nadie lo note.
- Los imports del test son relativos y cortos (`./GBMapButtonToggle.vue`).

Los `*.spec.ts` se excluyen del build (`tsconfig.build.json` y `dts` en `vite.config.ts`), pero sí pasan por `npm run type-check` y ESLint. Lo mismo vale para los datos compartidos entre tests, que van en `*.fixtures.ts` (p. ej. `src/charts/core/chart.fixtures.ts`).

**Plantillas** a copiar:

- [mapScale.spec.ts](src/map/utils/mapScale.spec.ts) para funciones puras: valores conocidos, fronteras (p. ej. el paso de m a km) e invariantes con `it.each`.
- [GBMapButtonToggle.spec.ts](src/map/components/GBMapButtonToggle.spec.ts) para componentes: render y ARIA, `v-model` (emitido y con el padre devolviendo la prop), estados disabled, valores por defecto y herencia del tema con `provideTheme`.

**Convenciones**:

- `describe` por componente o función, con subgrupos por comportamiento.
- Nombres de test en inglés que describen el comportamiento (`it('emits update:modelValue with the clicked button value')`). Los tests que ya existen en español se traducen cuando se toquen.
- Mocks con `vi.fn()` / `vi.mock()`; nada de llamadas reales a la red.
- Importa `describe`/`it`/`expect` de `'vitest'` (sin globals).
- Prueba la API pública (props, eventos, DOM, ARIA), no detalles internos.
- Comprueba que el test falla si rompes el código que cubre.

## Normas de código

El código existente se está adaptando a estas normas por fases; cada una pasa a ser una regla de ESLint cuando su migración termina. El código nuevo las cumple desde ya.

### Formato

- Prettier: sin `;`, comillas simples, `printWidth` 100, trailing commas. ESLint `--max-warnings 0`.
- Variables sin usar con prefijo `_`.
- Comentarios y JSDoc en español, explicando el **porqué** y no lo obvio.

### TypeScript

- `strict: true`. Nada de `any`: usa `unknown` y acota el tipo.
- Nada de `!` (non-null assertion): comprueba el valor antes (`if (!map.value) return`) o usa optional chaining. Si el valor está garantizado por la lógica pero TypeScript no lo sabe (un índice dentro del array, que `noUncheckedIndexedAccess` tipa como posible `undefined`), usa `defined(valor, 'qué es')` de `@/core/utils/defined`, que lanza un error claro si falta.
- `interface` para objetos y `type` para uniones.
- Nada de números ni strings mágicos: constantes con nombre.

### Funciones

- **Siempre `function nombre() {}`, nunca `const nombre = () => {}`**. Excepción: callbacks inline cortos (`computed`, `watch`, `map`, `filter`…).
- Tipo de retorno explícito en todas (`function reset(): void`), salvo los callbacks en línea. Los composables que devuelven un objeto declaran su interfaz (p. ej. `LayerManager`, `ChartController`).
- Las reglas de `!` y de tipo de retorno no se aplican a los tests (`*.spec.ts`, `*.fixtures.ts`): ahí `querySelector()!` es idiomático y un fallo ya lo señala el propio test.
- Early returns en vez de `if` anidados.
- Si una función pasa de unas 30 líneas, divídela.
- Asíncrono siempre con `async/await` y `try/catch`, nunca con `.then()` encadenados. Excepción: los `import()` dinámicos dentro de una expresión.
- Nada de `console.log` en el código final. Los avisos de la librería al desarrollador van con `warnOnce('warn.<clave>', params)` de `@/core/utils/warn` (clave en `es` y `en`, prefijo `[GeoBlocks]`, una vez por clave y parámetros), nunca con `console.warn` a mano.
- JSDoc en composables y utils públicos: qué hacen, qué reciben y qué devuelven.

### Componentes Vue

- Composition API con `<script setup lang="ts">`; nada de Options API.
- Orden de bloques: `<template>` → `<script setup lang="ts">` → `<style scoped lang="scss">`. Nunca CSS plano.
- Nombres en PascalCase y de dos o más palabras (`GBMap` cuenta como dos: prefijo + nombre).
- Si un componente pasa de unas 200 líneas, propón dividirlo antes de seguir haciéndolo crecer.
- `v-for` siempre con `:key` estable (un id, nunca el índice), y nunca `v-if` y `v-for` en el mismo elemento. Única excepción: listas posicionales fijas, donde la posición es la identidad (las celdas de una fila, los colores de la paleta, los trozos de un texto resaltado).
- `computed` en vez de métodos para datos derivados, y nada de lógica compleja en el template.
- Sobre otro componente, ref de función (`:ref="setCalendar"`) con `exposedOf` de `@/core/utils/componentRef`, nunca `ref="calendar"`: vue-tsc metería la instancia entera del hijo en el `.d.ts` publicado, que no compila sin `skipLibCheck`. ESLint lo prohíbe fuera del playground y `npm run check:types` comprueba los `.d.ts` del build.
- Nada de `style="..."` estático. `:style` solo para valores calculados en ejecución (posiciones, colores de serie, `offset`) que no pueden ir en una clase.
- SCSS: anidar como máximo 3 niveles; los valores, desde tokens (ver [Theming](#theming)).

**Orden dentro de `<script setup>`**, con las funciones al final (el hoisting de `function` permite usarlas antes en `watch`, hooks o `defineExpose`):

1. Imports: vue → librerías → componentes → composables → tipos → utils
2. Tipos y constantes locales (también los `let` no reactivos)
3. `withDefaults(defineProps())`, `defineEmits`, `defineModel`
4. Composables (y sus suscripciones, p. ej. `layerManager.on(...)`)
5. Estado (`ref`, `reactive`, `shallowRef`)
6. `computed`
7. `watch` / `watchEffect`
8. Lifecycle hooks (`onMounted`, `onBeforeUnmount`…)
9. `defineExpose`
10. Funciones

Si un composable necesita un ref o una `computed` (p. ej. `useClickOutside(root, ...)`), va justo después de lo que necesita: el orden nunca puede usar algo antes de declararlo.

### Nombres

- Handlers con prefijo `handle` (`handleClick`, `handleLayerToggle`).
- Booleanos con prefijo `is` / `has` / `can` (`isLoading`, `hasError`). Las props públicas que ya existen (`disabled`, `open`...) no se renombran: sería un cambio incompatible.
- Composables con prefijo `use`, en `src/<dominio>/composables/`, y devuelven un objeto con refs.

### Mapas

- Las instancias de mapa nunca son reactivas profundas: `shallowRef` o `markRaw`.
- Limpia el mapa, las capas y los listeners en `onBeforeUnmount`.
- Coordenadas en EPSG:4326 en la API y los datos; reproyectar solo al pintar.
- Nada de imports con sintaxis de un bundler (`?worker`, `?url`, `?raw`) ni de `.css` de dependencias opcionales en el código de la librería: en una dependencia rompen el preempaquetado de Vite del proyecto (el `.css` de un peer no instalado también). Lo aporta el proyecto: el worker de MapLibre con `provideMaplibreWorker` y el CSS de cada motor con su import; `GBMap` avisa si falta (`src/map/utils/engineCss.ts`).
- GeoJSON tipado con `@types/geojson` (`Feature<Point>`, `FeatureCollection`…).

### Flujo de trabajo

- Pide permiso antes de añadir una dependencia nueva.
- Antes de un refactor grande, explica el plan y espera confirmación.
- Commits pequeños, una cosa por commit.
- Explicaciones en el chat, en español.

## Commits y ramas

- Mensajes en **inglés** con [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `refactor:`, `test:`, `chore:`, `docs:`, con ámbito opcional y en imperativo: `feat(map): add GBMapScale widget`, `fix(map): prevent Leaflet crash on map destroy`, `chore: remove obsolete baseUrl from tsconfig`.
- Un commit por unidad lógica.
- Sin líneas de atribución a herramientas (`Co-Authored-By`, "Generated with...").
- Ramas `feature/*`, `chore/*`, `refactor/*`, `docs/*`. `main` está protegida: todo entra por PR. El CI (`.github/workflows/ci.yml`) corre en push/PR a `main` y `develop`.

## Versionado

Changesets (`npx changeset`):

- **patch**: arreglo sin cambio de API.
- **minor**: prop, evento o componente nuevo compatible.
- **major**: renombrar o quitar una prop, un evento o un export.

Todo cambio incompatible lleva en su changeset un aviso con ⚠️ y cómo adaptarse.

Nunca se publica a mano: `.github/workflows/release.yml` abre el PR "chore: release" al llegar changesets a `main` y, al fusionarlo, prepara la versión en npm por trusted publishing (`npm stage publish`, en `scripts/publish-staged.mjs`). Se publica cuando un mantenedor la aprueba en npmjs.com con su 2FA.

## Definition of Done

Una tarea no está terminada hasta que se cumple todo esto:

- [ ] `npm run lint`, `npm run type-check`, `npm run test`, `npm run build`, `npm run check:entries`, `npm run check:types` y `npm run build:playground` en verde.
- [ ] Tests co-locados (`*.spec.ts`) del comportamiento nuevo o cambiado: lógica pura con valores y fronteras; componentes con render, props, eventos/`v-model` y estados (disabled, vacío, tema).
- [ ] Tipos en `src/<dominio>/types/` con JSDoc en español, `@default` y `@example`.
- [ ] Export público en `src/<dominio>/index.ts` (componente y tipos).
- [ ] Entrada en `src/playground/registry.ts` (con `composer` si va sobre el mapa) con todas sus props y eventos nuevos.
- [ ] Funciona en tema claro y oscuro (por prop y heredado de `provideTheme`) y se puede manejar con teclado.
- [ ] Sin textos ni formatos escritos a mano: `t()` con la clave en `es` y `en`, y los formateadores de `useLocale()`.
- [ ] README actualizado en los dos idiomas, `README.md` (inglés) y `README.es.md` (español): lista de componentes y la sección que corresponda.
- [ ] Changeset creado (`npx changeset`) con el tipo de bump correcto.
