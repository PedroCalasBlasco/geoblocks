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
      <p class="demo-detail">
        Panel de detalle (por ahora vacío). Se abre al hacer clic en el mapa; aquí irán las fichas
        de estación, hidrogramas, avisos...
      </p>
    </template>

    <template #bottom>
      <table class="demo-table">
        <thead>
          <tr>
            <th scope="col">Código</th>
            <th scope="col">Estación</th>
            <th scope="col">Río</th>
            <th scope="col" class="demo-table__number">Caudal</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="station in DEMO_STATIONS" :key="station.code">
            <td>{{ station.code }}</td>
            <td>{{ station.name }}</td>
            <td>{{ station.river }}</td>
            <td class="demo-table__number">{{ formatUnit(station.flow, 'm³/s') }}</td>
          </tr>
        </tbody>
      </table>
    </template>

    <GBMap
      map-library="leaflet"
      :center="[40.2, -4]"
      :zoom="7"
      @map-click="emit('update:detailOpen', true)"
    />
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
import { ref } from 'vue'
import { mdiTable } from '@mdi/js'
import GBIcon from '@/core/components/GBIcon.vue'
import GBAppShell from '@/layout/components/GBAppShell.vue'
import GBAppPanelHeader from '@/layout/components/GBAppPanelHeader.vue'
import GBAppBrand from '@/layout/components/GBAppBrand.vue'
import GBAppSearch from '@/layout/components/GBAppSearch.vue'
import GBAppUserMenu from '@/layout/components/GBAppUserMenu.vue'
import { appSearchSuggestions, DEMO_LOGOS, DEMO_USER } from '../utils/layoutExample'
import GBMap from '@/map/components/GBMap.vue'
import { useLocale } from '@/core/composables/useLocale'
import type { AppShellEmits, AppShellProps } from '@/layout/types/AppShellProps'

/**
 * Ejemplo de `GBAppShell` para el playground: un visor con mapa, secciones
 * de muestra, la marca, el buscador y el menú de usuario en la barra, y el
 * panel de detalle (vacío por ahora), que se abre al hacer clic en el mapa
 * o al elegir una sugerencia del buscador. El botón de tabla sobre el mapa
 * abre el panel inferior (en móvil, en el mismo panel que las secciones). Los props y v-models del playground pasan tal cual al
 * shell; los contenidos de los slots son de ejemplo.
 */
const fetchSuggestions = appSearchSuggestions()
const DEMO_ITEMS: Record<string, string[]> = {
  capas: ['Estaciones SAIH', 'Zonas', 'Mapas meteo', 'EFAS', 'Avisos AEMET'],
  avisos: ['Aviso amarillo · Sierra de Gredos', 'Aviso naranja · Alto Tajo'],
  informes: ['Informe diario', 'Resumen semanal'],
  mapasbase: ['IGN', 'OpenStreetMap', 'Satélite', 'Oscuro'],
  ajustes: ['Unidades', 'Idioma', 'Tema'],
}
/** Estaciones de ejemplo para el panel inferior (provisional hasta que llegue `GBTable`). */
const DEMO_STATIONS = [
  { code: '3E01', name: 'Talavera de la Reina', river: 'Tajo', flow: 48.2 },
  { code: '3E02', name: 'Aranjuez', river: 'Tajo', flow: 12.6 },
  { code: '3E14', name: 'Toledo', river: 'Tajo', flow: 21.9 },
  { code: '3E21', name: 'Bolarque', river: 'Tajo', flow: 7.4 },
  { code: '3A05', name: 'Alcalá de Henares', river: 'Henares', flow: 3.1 },
  { code: '3A11', name: 'Guadalajara', river: 'Henares', flow: 2.4 },
  { code: '3B02', name: 'Puente Largo', river: 'Jarama', flow: 15.8 },
  { code: '3C07', name: 'Navalcarnero', river: 'Guadarrama', flow: 1.2 },
]

// Los booleanos sin valor serían false: se fijan los mismos valores por defecto que el shell.
const props = withDefaults(defineProps<AppShellProps>(), {
  activeSection: null,
  detailCloseButton: true,
  bottomCloseButton: true,
  bottomCollapsible: true,
})
const emit = defineEmits<AppShellEmits>()
const { formatUnit } = useLocale()

const searchText = ref('')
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

.demo-table {
  width: 100%;
  border-collapse: collapse;
  font-size: var(--gb-font-size-sm, 0.875rem);

  & th,
  & td {
    padding: 8px 16px;
    border-bottom: 1px solid var(--gb-color-border, light-dark(#cbd5e1, #475569));
    text-align: left;
  }

  & th {
    position: sticky;
    top: 0;
    background: var(--gb-app-panel-bg, light-dark(#e7e7e7, #212121));
    font-weight: var(--gb-font-weight-semibold, 600);
  }

  /* Más específico que th/td, para que la columna se alinee a la derecha. */
  & .demo-table__number {
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
}

.demo-detail {
  margin: 0;
  padding: 24px 64px 24px 24px;
  color: var(--gb-color-text-muted, light-dark(#64748b, #94a3b8));
}
</style>
