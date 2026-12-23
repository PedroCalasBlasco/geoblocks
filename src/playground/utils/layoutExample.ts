import type { SearchSuggestion } from '@/forms/types/SearchInputProps'
import type { AppLogo } from '@/layout/types/AppBrandProps'
import type { AppUser } from '@/layout/types/AppUserMenuProps'
import type { CodeExample } from '../registry'
import { demoFetchSuggestions } from './formsExample'

/**
 * Datos de ejemplo de las piezas del layout (marca, buscador, menú de
 * usuario) y el código de la composición manual, al estilo del
 * `MainLayout.vue` de los visores SAIH.
 */

/** Logo de texto en SVG (sin imágenes externas: el playground no tiene backend). */
function textLogo(text: string, width: number, size = 22): string {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${width}' height='40' viewBox='0 0 ${width} 40'><text x='0' y='28' font-family='Segoe UI, sans-serif' font-size='${size}' font-weight='700' fill='white'>${text}</text></svg>`
  return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export const DEMO_LOGOS: AppLogo[] = [
  { src: textLogo('GeoBlocks', 128), alt: 'GeoBlocks', href: '#' },
  {
    src: textLogo('Organismo de cuenca', 170, 15),
    alt: 'Organismo de cuenca',
    hideOnMobile: true,
  },
]

export const DEMO_USER: AppUser = { name: 'Ana Pérez', email: 'ana.perez@ejemplo.es' }

const MAP_MARKER =
  'M12,11.5A2.5,2.5 0 0,1 9.5,9A2.5,2.5 0 0,1 12,6.5A2.5,2.5 0 0,1 14.5,9A2.5,2.5 0 0,1 12,11.5M12,2A7,7 0 0,0 5,9C5,14.25 12,22 12,22C12,22 19,14.25 19,9A7,7 0 0,0 12,2Z'

const TYPE_COLORS: Record<string, string> = { Aforo: '#2a78d6', Embalse: '#6250d6' }

/**
 * Búsqueda de ejemplo como la del autocompletado de un visor: tipo
 * de estación y origen como etiquetas, "Centrar en el mapa" y un embalse no
 * visible con el modelo seleccionado.
 */
export function appSearchSuggestions(latency = 300) {
  const search = demoFetchSuggestions(latency, false)
  return async (query: string, signal: AbortSignal): Promise<SearchSuggestion[]> =>
    (await search(query, signal)).map((suggestion) => {
      const type = suggestion.description?.split(' · ')[0]
      const isStation = suggestion.group === 'Estaciones'
      return {
        ...suggestion,
        tags: [
          ...(isStation && type ? [{ label: type, color: TYPE_COLORS[type] }] : []),
          { label: isStation ? 'Punto SAIH' : 'Municipio' },
        ],
        actions: [{ id: 'centrar', icon: MAP_MARKER, label: 'Centrar en el mapa' }],
        unavailable: suggestion.id === 'R02',
        unavailableReason:
          suggestion.id === 'R02'
            ? 'No visible en el mapa con el modelo actualmente seleccionado'
            : undefined,
      }
    })
}

/** El layout montado pieza a pieza. */
export const manualLayoutExample: CodeExample = {
  title: { es: 'Layout montado pieza a pieza', en: 'Layout assembled piece by piece' },
  description: {
    es: 'Lo normal es usar GBAppShell, que coordina las piezas (reapertura al cambiar de sección, Escape, móvil). Si un proyecto necesita otra estructura, las mismas piezas se montan a mano. Aquí, la versión de escritorio: barra con marca, buscador y usuario; barra de iconos; panel de sección que empuja el mapa; el panel inferior bajo el mapa, en la misma columna para que lo encoja; y el detalle por la derecha.',
    en: 'The usual way is GBAppShell, which coordinates the pieces (reopening when switching sections, Escape, mobile). If a project needs another structure, the same pieces can be assembled by hand. Here, the desktop version: a bar with brand, search and user; an icon bar; a section panel that pushes the map; the bottom panel below the map, in the same column so it makes the map shorter; and the detail on the right.',
  },
  code: `<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  GBAppBottomPanel,
  GBAppBrand,
  GBAppDetailPanel,
  GBAppDrawer,
  GBAppPanelHeader,
  GBAppRail,
  GBAppSearch,
  GBAppTopBar,
  GBAppUserMenu,
  type AppSection,
} from '@pedrocalasblasco/geoblocks/layout'
import { GBMap } from '@pedrocalasblasco/geoblocks/map'

const secciones: AppSection[] = [/* { id, label, icon }... */]
const seccion = ref<string | null>(null)
const detalle = ref(false)
const tabla = ref(false)
const actual = computed(() => secciones.find((s) => s.id === seccion.value))
const alternar = (id: string) => (seccion.value = seccion.value === id ? null : id)
</script>

<template>
  <div class="app">
    <!-- TopBar.vue -->
    <GBAppTopBar>
      <template #brand><GBAppBrand :logos="logos" /></template>
      <template #search>
        <GBAppSearch :fetch-suggestions="buscar" @select="abrirFicha" />
      </template>
      <template #actions>
        <GBAppUserMenu :user="usuario" @logout="cerrarSesion" />
      </template>
    </GBAppTopBar>

    <div class="app__cuerpo">
      <!-- DesktopRail.vue -->
      <GBAppRail :sections="secciones" :active-section="seccion" @toggle="alternar" />
      <!-- SecondaryDrawer.vue -->
      <GBAppDrawer :open="seccion !== null" :label="actual?.label">
        <GBAppPanelHeader v-if="actual" :title="actual.label" @close="seccion = null" />
        <PanelDeSeccion :seccion="seccion" />
      </GBAppDrawer>
      <!-- Columna central: el mapa y, debajo, el panel inferior, que lo encoge -->
      <div class="app__centro">
        <main class="app__mapa"><GBMap :center="[40.4, -3.7]" :zoom="7" /></main>
        <GBAppBottomPanel v-model:open="tabla" label="Estaciones" resizable>
          <TablaEstaciones />
        </GBAppBottomPanel>
      </div>
      <!-- RightNavigation.vue -->
      <GBAppDetailPanel :open="detalle" :offset="seccion ? 376 : 56" @close="detalle = false">
        <FichaEstacion />
      </GBAppDetailPanel>
    </div>
  </div>
</template>

<style scoped>
.app { display: flex; flex-direction: column; height: 100vh; }
.app__cuerpo { position: relative; display: flex; flex: 1; min-height: 0; }
.app__centro { display: flex; flex-direction: column; flex: 1; min-width: 0; }
.app__mapa { flex: 1; min-height: 0; }
</style>`,
}

/** Cómo declarar las secciones de un proyecto, con iconos de tres orígenes. */
export const sectionsExample: CodeExample = {
  title: { es: 'Secciones propias (AppSection[])', en: 'Custom sections (AppSection[])' },
  description: {
    es: "Cada proyecto decide cuántas secciones hay, su orden, si van arriba o abajo de la barra (position) y su icono: un trazado de @mdi/js, un componente de cualquier librería o un nombre ('mdi:alert') que traduce provideIcons. badge, disabled y hidden pueden salir del estado (avisos activos, rol del usuario...).",
    en: "Each project decides how many sections there are, their order, whether they go at the top or bottom of the bar (position) and their icon: an @mdi/js path, a component from any library or a name ('mdi:alert') that provideIcons translates. badge, disabled and hidden can come from state (active alerts, user role...).",
  },
  code: `<script setup lang="ts">
import { computed, ref } from 'vue'
import { mdiLayers, mdiCog } from '@mdi/js'
import { Map } from 'lucide-vue-next'
import { GBAppShell, type AppSection } from '@pedrocalasblasco/geoblocks/layout'

const props = defineProps<{ avisosActivos: number; esAdmin: boolean }>()

const secciones = computed<AppSection[]>(() => [
  { id: 'capas', label: 'Capas', icon: mdiLayers }, // trazado de @mdi/js
  { id: 'avisos', label: 'Avisos', icon: 'mdi:alert', badge: props.avisosActivos }, // nombre
  {
    id: 'simulaciones',
    label: 'Simulaciones',
    icon: 'tabler:chart-dots',
    disabled: !props.esAdmin,
    disabledReason: 'Solo para administradores',
  },
  { id: 'admin', label: 'Administración', icon: mdiCog, hidden: !props.esAdmin },
  { id: 'mapasbase', label: 'Mapas base', icon: Map, position: 'bottom' }, // componente (Lucide)
])
const seccion = ref<string | null>(null)
</script>

<template>
  <GBAppShell :sections="secciones" v-model:active-section="seccion">
    <!-- slots: brand, search, actions, section, detail y el mapa -->
  </GBAppShell>
</template>`,
}

/** Cómo registrar `provideIcons` en un proyecto, según de dónde salgan sus iconos. */
export const iconResolverExamples: CodeExample[] = [
  {
    title: {
      es: 'Sin registrar nada: trazados y componentes',
      en: 'Nothing registered: paths and components',
    },
    description: {
      es: 'Un trazado de @mdi/js o un componente de cualquier librería funcionan sin configurar nada. Con @mdi/js, cada icono se importa por su nombre y el bundle solo lleva los que se usan.',
      en: 'An @mdi/js path or a component from any library works with no setup. With @mdi/js, each icon is imported by name and the bundle only carries the ones used.',
    },
    code: `<script setup lang="ts">
import { mdiLayers } from '@mdi/js'
import { Map } from 'lucide-vue-next'
import { GBButton } from '@pedrocalasblasco/geoblocks/forms'
</script>

<template>
  <GBButton :icon="mdiLayers">Capas</GBButton>
  <GBButton :icon="Map">Mapa</GBButton>
</template>`,
  },
  {
    title: {
      es: 'Por nombre con Iconify (cualquier colección)',
      en: 'By name with Iconify (any collection)',
    },
    description: {
      es: "provideIcons se llama una vez en la raíz (App.vue). A partir de ahí, cualquier icono se escribe como 'colección:nombre' ('mdi:layers', 'tabler:map', 'lucide:map'...). Iconify descarga cada icono de su API la primera vez; sin conexión a internet, registra las colecciones con addCollection.",
      en: "provideIcons is called once at the root (App.vue). From then on, any icon is written as 'collection:name' ('mdi:layers', 'tabler:map', 'lucide:map'...). Iconify downloads each icon from its API the first time; without an internet connection, register the collections with addCollection.",
    },
    code: `<script setup lang="ts">
// App.vue
import { Icon } from '@iconify/vue'
import { provideIcons } from '@pedrocalasblasco/geoblocks'

provideIcons((name) =>
  name.includes(':') ? { component: Icon, props: { icon: name } } : undefined,
)
</script>

<!-- En cualquier componente: -->
<GBButton icon="mdi:layers">Capas</GBButton>`,
  },
  {
    title: {
      es: 'Por nombre con la fuente @mdi/font (como en Vuetify)',
      en: 'By name with the @mdi/font font (as in Vuetify)',
    },
    description: {
      es: "Para proyectos que ya cargan la fuente de Material Design Icons: los nombres 'mdi-…' se pintan con sus clases.",
      en: "For projects that already load the Material Design Icons font: 'mdi-…' names are drawn with its classes.",
    },
    code: `// main.ts
import '@mdi/font/css/materialdesignicons.css'

// App.vue
provideIcons((name) => (name.startsWith('mdi-') ? { class: \`mdi \${name}\` } : undefined))

// En cualquier componente:
// <GBButton icon="mdi-layers">Capas</GBButton>`,
  },
  {
    title: {
      es: 'Por nombre con un mapa propio (solo los iconos que usa el proyecto)',
      en: 'By name with a custom map (only the icons the project uses)',
    },
    description: {
      es: 'Sin dependencias en tiempo de ejecución ni descargas: un objeto con los trazados de @mdi/js que necesita la aplicación.',
      en: 'No runtime dependencies or downloads: an object with the @mdi/js paths the application needs.',
    },
    code: `import { mdiAlert, mdiLayers, mdiMap } from '@mdi/js'
import { provideIcons } from '@pedrocalasblasco/geoblocks'

const ICONOS: Record<string, string> = {
  capas: mdiLayers,
  avisos: mdiAlert,
  mapa: mdiMap,
}

provideIcons((name) => (ICONOS[name] ? { path: ICONOS[name] } : undefined))`,
  },
]
