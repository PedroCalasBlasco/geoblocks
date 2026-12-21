<template>
  <div class="layers-demo">
    <aside class="layers-demo__panel" :class="props.theme && `gb-${props.theme}`">
      <GBAppPanelHeader :title="tx(TEXT.layers)" />
      <div class="layers-demo__groups">
        <GBCollapsible :title="tx(TEXT.zones)" :badge="zones.length" :theme="props.theme">
          <GBTreeList
            v-model="zones"
            :items="PANEL_ZONE_TREE"
            selection="single"
            :label="tx(TEXT.zones)"
            :dense="props.dense"
            :theme="props.theme"
            @update:model-value="emit('log', 'zonas', $event)"
          />
        </GBCollapsible>
        <GBCollapsible :title="tx(TEXT.stations)" :badge="stations.length" :theme="props.theme">
          <GBTreeList
            v-model="stations"
            v-model:opacities="opacities"
            :items="PANEL_STATION_TREE"
            :label="tx(TEXT.stationLayers)"
            :dense="props.dense"
            :theme="props.theme"
            @update:model-value="emit('log', 'estaciones', $event)"
            @update:opacities="emit('log', 'opacidades', $event)"
          />
        </GBCollapsible>
        <GBCollapsible :title="tx(TEXT.scenarios)" :default-open="false" :theme="props.theme">
          <GBTreeList
            v-model="scenario"
            :items="eventsTree"
            selection="single"
            :label="tx(TEXT.pastEvents)"
            :dense="props.dense"
            :theme="props.theme"
            @expand="loadEvents"
            @node-action="handleAction"
          />
        </GBCollapsible>
      </div>
    </aside>
    <GBMap
      class="layers-demo__map"
      map-library="leaflet"
      :center="[40.1, -4.1]"
      :zoom="7"
      :layers="layers"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import GBCollapsible from '@/forms/components/GBCollapsible.vue'
import GBTreeList from '@/forms/components/GBTreeList.vue'
import type { TreeNode } from '@/forms/types/TreeListProps'
import GBAppPanelHeader from '@/layout/components/GBAppPanelHeader.vue'
import GBMap from '@/map/components/GBMap.vue'
import { PANEL_STATION_TREE, PANEL_ZONE_TREE, panelLayers } from '../utils/treeListExample'
import { usePlaygroundText } from '../utils/text'
import type { LocalizedText } from '../types'

/**
 * Ejemplo combinado: un panel lateral (como el de una sección de
 * `GBAppShell`) con `GBCollapsible` + `GBTreeList` que enciende capas de
 * `GBMap`. Zonas con selección única, estaciones con selección múltiple y
 * opacidad, y eventos pasados que se "cargan" al desplegarlos.
 */
const TEXT = {
  layers: { es: 'Capas', en: 'Layers' },
  zones: { es: 'Zonas', en: 'Zones' },
  stations: { es: 'Estaciones', en: 'Stations' },
  stationLayers: { es: 'Capas de estaciones', en: 'Station layers' },
  scenarios: { es: 'Escenarios', en: 'Scenarios' },
  pastEvents: { es: 'Eventos pasados', en: 'Past events' },
  loadingEvents: { es: 'Cargando eventos…', en: 'Loading events…' },
  noEvents: { es: 'No hay eventos guardados', en: 'No saved events' },
  delete: { es: 'Borrar', en: 'Delete' },
} satisfies Record<string, LocalizedText>

const props = withDefaults(defineProps<{ dense?: boolean; theme?: 'light' | 'dark' }>(), {
  dense: false,
  theme: undefined,
})
const emit = defineEmits<{ log: [name: string, payload?: unknown] }>()

const { tx } = usePlaygroundText()

const zones = ref<string[]>(['subcuencas'])
const stations = ref<string[]>(['AR', 'E'])
const opacities = ref<Record<string, number>>({ E: 0.6 })
const scenario = ref<string[]>([])

/** Eventos: se piden al desplegar el grupo (aquí, un retardo simulado). */
const events = ref<TreeNode[]>([])
const isLoadingEvents = ref(false)

const layers = computed(() => panelLayers([...zones.value, ...stations.value], opacities.value))
const eventsTree = computed<TreeNode[]>(() => [
  {
    id: 'eventos',
    label: tx(TEXT.pastEvents),
    children: events.value.map((event) => ({
      ...event,
      actions: [
        {
          id: 'borrar',
          label: `${tx(TEXT.delete)} ${event.label}`,
          icon: 'mdi:delete-outline',
          danger: true,
        },
      ],
    })),
    emptyText: tx(isLoadingEvents.value ? TEXT.loadingEvents : TEXT.noEvents),
  },
])

function loadEvents(node: TreeNode): void {
  emit('log', 'expand', node.id)
  if (node.id !== 'eventos' || events.value.length || isLoadingEvents.value) return
  isLoadingEvents.value = true
  setTimeout(() => {
    events.value = [
      { id: 'ev-2023', label: 'Avenida de diciembre de 2023', description: 'Tajo en Toledo' },
      { id: 'ev-2021', label: 'Borrasca Filomena', description: 'Enero de 2021' },
    ]
    isLoadingEvents.value = false
  }, 900)
}

function handleAction({ node, action }: { node: TreeNode; action: string }): void {
  emit('log', 'node-action', { node: node.id, action })
  if (action === 'borrar') events.value = events.value.filter((event) => event.id !== node.id)
}
</script>

<style scoped lang="scss">
.layers-demo {
  display: grid;
  grid-template-columns: minmax(260px, 320px) 1fr;
  height: 600px;
  border-radius: 8px;
  overflow: hidden;

  &__panel {
    display: flex;
    flex-direction: column;
    min-height: 0;
    background: var(--gb-color-surface-muted, light-dark(#f1f5f9, #334155));
    color: var(--gb-color-text, light-dark(#0f172a, #f1f5f9));
  }

  &__groups {
    display: flex;
    flex-direction: column;
    gap: 8px;
    padding: 0 12px 12px;
    overflow-y: auto;
  }

  &__map {
    min-height: 0;
  }
}

@media (max-width: 640px) {
  .layers-demo {
    grid-template-columns: 1fr;
    grid-template-rows: auto 300px;
    height: auto;
  }
}
</style>
