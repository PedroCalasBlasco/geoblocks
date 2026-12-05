<template>
  <GBAppShell
    v-bind="props"
    @update:active-section="emit('update:activeSection', $event)"
    @update:detail-open="emit('update:detailOpen', $event)"
    @update:detail-width="emit('update:detailWidth', $event)"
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

    <GBMap
      map-library="leaflet"
      :center="[40.2, -4]"
      :zoom="7"
      @map-click="emit('update:detailOpen', true)"
    />
  </GBAppShell>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import GBAppShell from '@/layout/components/GBAppShell.vue'
import GBAppPanelHeader from '@/layout/components/GBAppPanelHeader.vue'
import GBAppBrand from '@/layout/components/GBAppBrand.vue'
import GBAppSearch from '@/layout/components/GBAppSearch.vue'
import GBAppUserMenu from '@/layout/components/GBAppUserMenu.vue'
import { appSearchSuggestions, DEMO_LOGOS, DEMO_USER } from '../utils/layoutExample'
import GBMap from '@/map/components/GBMap.vue'
import type { AppShellEmits, AppShellProps } from '@/layout/types/AppShellProps'

/**
 * Ejemplo de `GBAppShell` para el playground: un visor con mapa, secciones
 * de muestra, la marca, el buscador y el menú de usuario en la barra, y el
 * panel de detalle (vacío por ahora), que se abre al hacer clic en el mapa
 * o al elegir una sugerencia del buscador. Los props y v-models del playground pasan tal cual al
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

// Los booleanos sin valor serían false: se fijan los mismos valores por defecto que el shell.
const props = withDefaults(defineProps<AppShellProps>(), {
  activeSection: null,
  detailCloseButton: true,
})
const emit = defineEmits<AppShellEmits>()

const searchText = ref('')
</script>

<style scoped lang="scss">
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
