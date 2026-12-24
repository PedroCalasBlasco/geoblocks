<template>
  <GBAppShell
    v-bind="props"
    @update:active-section="emit('update:activeSection', $event)"
    @update:detail-open="emit('update:detailOpen', $event)"
    @update:detail-width="emit('update:detailWidth', $event)"
    @update:bottom-open="emit('update:bottomOpen', $event)"
    @update:bottom-collapsed="emit('update:bottomCollapsed', $event)"
    @update:bottom-height="emit('update:bottomHeight', $event)"
  >
    <template #brand>
      <GBAppBrand :logos="DEMO_LOGOS" title="Visor" />
    </template>
    <template #search>
      <GBAppSearch
        v-model="searchText"
        placeholder="Estación, municipio o código"
        :fetch-suggestions="fetchSuggestions"
        @select="emit('update:detailOpen', true)"
      />
    </template>
    <template #actions>
      <GBAppUserMenu :user="DEMO_USER" />
    </template>

    <template #section="{ section, close, mobile }">
      <GBAppPanelHeader
        :title="section.label"
        :direction="mobile ? 'down' : 'left'"
        @close="close"
      />
      <ul class="demo-list">
        <li v-for="item in DEMO_ITEMS[section.id] ?? []" :key="item">{{ item }}</li>
      </ul>
    </template>

    <template #detail>
      <ViewerStationDetail v-if="selectedStation" :station="selectedStation" />
      <p v-else class="demo-detail">
        {{
          tx({
            es: 'Elige una estación en el mapa o en la tabla para ver su ficha.',
            en: 'Pick a station on the map or in the table to see its card.',
          })
        }}
      </p>
    </template>

    <template #bottom>
      <GBTable
        :columns="VIEWER_TABLE_COLUMNS"
        :rows="VIEWER_STATIONS"
        row-key="code"
        density="compact"
        selection-mode="single"
        :cards-below="CARDS_BELOW"
        :selection="selection"
        :caption="tx({ es: 'Estaciones de aforo', en: 'Gauging stations' })"
        @update:selection="handleSelection"
        @row-hovered="hoveredCode = $event?.code ?? null"
      />
    </template>

    <GBMap map-library="leaflet" :center="[40.2, -4]" :zoom="7" :layers="VIEWER_LAYERS">
      <ViewerStationsBridge
        :hovered="hoveredCode"
        :selected="selectedCode"
        @select="selectStation"
      />
    </GBMap>
    <button
      type="button"
      class="demo-map-button"
      aria-label="Tabla de estaciones"
      title="Tabla de estaciones"
      :aria-pressed="props.bottomOpen"
      @click="emit('update:bottomOpen', !props.bottomOpen)"
    >
      <GBIcon :icon="mdiTable" />
    </button>
  </GBAppShell>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { mdiTable } from '@mdi/js'
import GBIcon from '@/core/components/GBIcon.vue'
import GBAppShell from '@/layout/components/GBAppShell.vue'
import GBAppPanelHeader from '@/layout/components/GBAppPanelHeader.vue'
import GBAppBrand from '@/layout/components/GBAppBrand.vue'
import GBAppSearch from '@/layout/components/GBAppSearch.vue'
import GBAppUserMenu from '@/layout/components/GBAppUserMenu.vue'
import { appSearchSuggestions, DEMO_LOGOS, DEMO_USER } from '../utils/layoutExample'
import GBMap from '@/map/components/GBMap.vue'
import GBTable from '@/table/components/GBTable.vue'
import ViewerStationDetail from './ViewerStationDetail.vue'
import ViewerStationsBridge from './ViewerStationsBridge.vue'
import { usePlaygroundText } from '../utils/text'
import type { AppShellEmits, AppShellProps } from '@/layout/types/AppShellProps'
import type { TableRowKey } from '@/table/types/table'
import { VIEWER_LAYER, VIEWER_STATIONS, VIEWER_TABLE_COLUMNS } from '../utils/viewerExample'

/**
 * Ejemplo de `GBAppShell` para el playground: un visor con mapa, secciones
 * de muestra, la marca, el buscador y el menú de usuario en la barra. El
 * botón de tabla sobre el mapa abre el panel inferior (en móvil, en el mismo
 * panel que las secciones) con una `GBTable` de estaciones enlazada con el
 * mapa: pasar por una fila resalta su punto, y elegir una estación en la
 * tabla o en el mapa abre su ficha en el panel de detalle y centra el mapa.
 * Los props y v-models del playground pasan tal cual al shell; los
 * contenidos de los slots son de ejemplo.
 */
const fetchSuggestions = appSearchSuggestions()
const DEMO_ITEMS: Record<string, string[]> = {
  capas: ['Estaciones SAIH', 'Zonas', 'Mapas meteo', 'EFAS', 'Avisos AEMET'],
  avisos: ['Aviso amarillo · Sierra de Gredos', 'Aviso naranja · Alto Tajo'],
  informes: ['Informe diario', 'Resumen semanal'],
  mapasbase: ['IGN', 'OpenStreetMap', 'Satélite', 'Oscuro'],
  ajustes: ['Unidades', 'Idioma', 'Tema'],
}
const VIEWER_LAYERS = [VIEWER_LAYER]
/** Por debajo de este ancho (el panel inferior en móvil), la tabla pasa a tarjetas. */
const CARDS_BELOW = 480

// Los booleanos sin valor serían false: se fijan los mismos valores por defecto que el shell.
const props = withDefaults(defineProps<AppShellProps>(), {
  activeSection: null,
  detailCloseButton: true,
  bottomCloseButton: true,
  bottomCollapsible: true,
})
const emit = defineEmits<AppShellEmits>()
const { tx } = usePlaygroundText()

const searchText = ref('')
/** Estación bajo el puntero en la tabla, que el mapa resalta. */
const hoveredCode = ref<string | null>(null)
/** Estación elegida (en la tabla o en el mapa), cuya ficha se muestra. */
const selectedCode = ref<string | null>(null)

const selection = computed<TableRowKey[]>(() => (selectedCode.value ? [selectedCode.value] : []))
const selectedStation = computed(
  () => VIEWER_STATIONS.find((station) => station.code === selectedCode.value) ?? null,
)

// Al cerrar el panel de detalle se suelta la estación, para que el mapa deje de señalarla.
watch(
  () => props.detailOpen,
  (open) => {
    if (!open) selectedCode.value = null
  },
)

function selectStation(code: string | null): void {
  selectedCode.value = code
  if (code) emit('update:detailOpen', true)
}

function handleSelection(keys: TableRowKey[]): void {
  const [key] = keys
  selectStation(typeof key === 'string' ? key : null)
}
</script>

<style scoped lang="scss">
/* Botón de tabla, como un control del mapa en su esquina superior derecha. */
.demo-map-button {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: var(--gb-z-map-control, 1000);
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  padding: 0;
  border: none;
  border-radius: var(--gb-radius, 10px);
  background: var(--gb-app-chrome, #1d283a);
  color: var(--gb-app-chrome-text, #ffffff);
  box-shadow: var(--gb-shadow-md, 0 4px 12px rgba(0, 0, 0, 0.2));
  cursor: pointer;

  &[aria-pressed='true'] {
    background: var(--gb-color-primary, light-dark(#2563eb, #60a5fa));
    color: var(--gb-color-primary-contrast, light-dark(#ffffff, #0f172a));
  }

  &:focus-visible {
    outline: none;
    box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
  }
}

.demo-list {
  margin: 0;
  padding: 0 16px 16px;
  list-style: none;

  & li {
    margin-bottom: 8px;
    padding: 12px 16px;
    border-radius: 4px;
    background: var(--gb-app-panel-surface, light-dark(#ffffff, #393939));
  }
}

.demo-detail {
  margin: 0;
  padding: 24px 64px 24px 24px;
  color: var(--gb-color-text-muted, light-dark(#64748b, #94a3b8));
}
</style>
