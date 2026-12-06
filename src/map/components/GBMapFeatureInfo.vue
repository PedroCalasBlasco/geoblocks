<template>
  <div
    class="gb-feature-info"
    :class="[`gb-feature-info--${props.position}`, `gb-feature-info--${resolvedTheme}`]"
    :style="rootStyle"
    @keydown.escape="close"
  >
    <section
      v-if="slotProps"
      class="gb-feature-info__card"
      :aria-labelledby="titleId"
      :aria-describedby="layerName ? layerId : undefined"
    >
      <header class="gb-feature-info__header">
        <div class="gb-feature-info__heading">
          <p :id="titleId" class="gb-feature-info__title">{{ slotProps.title }}</p>
          <p v-if="isLayerNameShown" :id="layerId" class="gb-feature-info__layer">
            {{ layerName }}
          </p>
        </div>
        <button
          type="button"
          class="gb-feature-info__close"
          :aria-label="t('featureInfo.close')"
          :title="t('featureInfo.close')"
          @click="close"
        >
          <GBIcon :icon="ICONS.close" />
        </button>
      </header>
      <div class="gb-feature-info__body">
        <slot v-bind="slotProps">
          <dl v-if="slotProps.rows.length" class="gb-feature-info__list">
            <div v-for="row in slotProps.rows" :key="row.key" class="gb-feature-info__row">
              <dt class="gb-feature-info__label">{{ row.label }}</dt>
              <dd class="gb-feature-info__value">
                <slot name="value" :row="row" :feature="slotProps.feature">
                  <a
                    v-if="row.type === 'link' && isWebLink(row.text)"
                    :href="row.text"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {{ row.text }}
                  </a>
                  <template v-else>{{ row.text }}</template>
                </slot>
              </dd>
            </div>
          </dl>
          <p v-else class="gb-feature-info__empty">{{ t('featureInfo.empty') }}</p>
        </slot>
      </div>
      <footer v-if="hasFooter" class="gb-feature-info__actions">
        <slot name="actions" v-bind="slotProps" />
      </footer>
    </section>
    <span class="gb-feature-info__status" role="status" aria-live="polite">
      {{ announcement }}
    </span>
  </div>
</template>

<script lang="ts">
/** Contador para ids únicos (`useId` llega en Vue 3.5 y la librería admite 3.4). */
let instanceCount = 0
</script>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { useMapAdapter } from '@/map/composables/useMapAdapter'
import type {
  FeatureInfoEmits,
  FeatureInfoProps,
  FeatureInfoSlotProps,
  FeatureInfoSlots,
} from '@/map/types/FeatureInfoProps'
import type { FeatureSelectedEvent } from '@/map/types/layers'
import { ICONS } from '@/core/icons/icons'
import {
  featureRows,
  fieldsFor,
  isWebLink,
  layerConfigFor,
  resolveTitle,
  type FeatureValueFormatters,
} from '@/map/utils/featureInfo'

/**
 * Tarjeta con los atributos del elemento clicado en una capa del mapa: se
 * abre con cada clic en un elemento (`feature-selected` de `GBMap`), lo
 * marca como seleccionado en su capa y se cierra con su botón, con Esc o con un clic en vacío. Con
 * `layers` se eligen las capas que la abren y, de cada una, el título y los
 * atributos; la plantilla se cambia por slots (`default`, `value`, `actions`).
 *
 * Es un componente **controlado**: el elemento admite `v-model:feature`, y
 * la selección le llega por el `MapAdapter` del mapa, así que funciona igual
 * con Leaflet y con MapLibre.
 *
 * @example
 * ```vue
 * <GBMap :layers="layers">
 *   <GBMapFeatureInfo
 *     :layers="[
 *       { id: 'reservoirs', title: 'Embalse de {name}', fields: [{ key: 'volume', unit: 'hm³' }] },
 *     ]"
 *   >
 *     <template #actions="{ feature }">
 *       <GBButton @click="openStation(feature.properties.id)">Ver ficha</GBButton>
 *     </template>
 *   </GBMapFeatureInfo>
 * </GBMap>
 * ```
 */

/** Si la tarjeta ha marcado un elemento en el mapa (para desmarcarlo al cerrar o desmontar). */
let hasMarked = false

const props = withDefaults(defineProps<FeatureInfoProps>(), {
  feature: null,
  layers: undefined,
  showLayerName: true,
  showFooter: true,
  highlight: true,
  closeOnMapClick: true,
  width: 300,
  mapAdapter: undefined,
  iconColor: undefined,
  position: 'top-right',
  offset: 20,
  theme: undefined,
})

const emit = defineEmits<FeatureInfoEmits>()
const slots = defineSlots<FeatureInfoSlots>()

/** Prop `theme` o, si no se pasa, el tema de `provideTheme` (ver `useResolvedTheme`). */
const resolvedTheme = useResolvedTheme(() => props.theme)
const { t, formatNumber, formatUnit, formatDate } = useLocale()
const adapter = useMapAdapter(props.mapAdapter)
const instanceId = ++instanceCount
const titleId = `gb-feature-info-title-${instanceId}`
const layerId = `gb-feature-info-layer-${instanceId}`
const formatters: FeatureValueFormatters = {
  formatNumber: (value, options) => formatNumber(value, options),
  formatUnit: (value, unit, options) => formatUnit(value, unit, options),
  formatDate: (date, format) => formatDate(date, format),
  formatBoolean: (value) => t(value ? 'featureInfo.yes' : 'featureInfo.no'),
}

/** Copia local de `feature`: sin `v-model`, el widget lleva su propio estado. */
const current = shallowRef<FeatureSelectedEvent | null>(props.feature)
const announcement = ref('')

const layerName = computed(() =>
  current.value ? adapter.getLayerName?.(current.value.layerId) : undefined,
)
const slotProps = computed<FeatureInfoSlotProps | null>(() => {
  const feature = current.value
  if (!feature) return null
  // Con v-model puede llegar un elemento de una capa sin configurar: se enseña con todo automático.
  const layer = layerConfigFor(props.layers, feature.layerId) ?? { id: feature.layerId }
  return {
    feature,
    rows: featureRows(feature, fieldsFor(feature, layer), formatters),
    title: resolveTitle(feature.properties, layer.title, writeTitleValue) || fallbackTitle(feature),
    layerName: layerName.value,
    close,
  }
})
const isLayerNameShown = computed(
  () => props.showLayerName && !!layerName.value && layerName.value !== slotProps.value?.title,
)
const hasFooter = computed(() => props.showFooter && !!slots.actions)

const rootStyle = computed(() => {
  const resolved = typeof props.offset === 'number' ? `${props.offset}px` : props.offset
  const [vertical, horizontal] = props.position.split('-') as ['top' | 'bottom', 'left' | 'right']
  const style: Record<string, string> = {
    [vertical]: resolved,
    [horizontal]: resolved,
    width: typeof props.width === 'number' ? `${props.width}px` : props.width,
    // La tarjeta no se sale del mapa: con muchos atributos, su cuerpo hace scroll.
    maxHeight: `calc(100% - 2 * ${resolved})`,
  }
  if (props.iconColor) style['--gb-feature-info-icon'] = props.iconColor
  return style
})

watch(
  () => props.feature,
  (value) => {
    current.value = value
  },
)
watch([current, () => props.highlight], markSelected)

const stopListening = adapter.onFeatureSelected?.(handleSelection)

onMounted(markSelected)

onBeforeUnmount(() => {
  stopListening?.()
  if (hasMarked) adapter.setSelectedFeature?.(null)
})

function handleSelection(event: FeatureSelectedEvent | null): void {
  if (!event) {
    if (props.closeOnMapClick && current.value) setFeature(null)
    return
  }
  if (!layerConfigFor(props.layers, event.layerId)) return
  setFeature(event)
}

/** Cierra la tarjeta. */
function close(): void {
  if (current.value) setFeature(null)
}

function setFeature(value: FeatureSelectedEvent | null): void {
  current.value = value
  announcement.value = slotProps.value
    ? t('featureInfo.opened', { title: slotProps.value.title })
    : ''
  emit('update:feature', value)
}

/** Un valor dentro del título: los números, con el formato del idioma. */
function writeTitleValue(value: unknown): string {
  return typeof value === 'number' ? formatNumber(value) : String(value)
}

/** Sin título en los atributos, el nombre de la capa (o «Elemento»). */
function fallbackTitle(feature: FeatureSelectedEvent): string {
  return adapter.getLayerName?.(feature.layerId) ?? t('featureInfo.untitled')
}

/** Marca el elemento en su capa (o lo desmarca al cerrar), con el aspecto de seleccionado de la capa. */
function markSelected(): void {
  const selection = props.highlight ? current.value : null
  // Sin haber marcado nada, no se desmarca: podría ser la selección de otro.
  if (!selection && !hasMarked) return
  adapter.setSelectedFeature?.(selection)
  hasMarked = selection !== null
}
</script>

<style scoped lang="scss">
.gb-feature-info {
  /* Colores de overlay sobre el mapa: tokens --gb-overlay-* (con su valor
     por defecto como fallback). El modo claro/oscuro lo elige color-scheme,
     que fijan las clases --light/--dark según la prop theme. */
  --gb-color-text: var(--gb-overlay-text, light-dark(#0f172a, #ffffff));
  --gb-color-border: var(--gb-overlay-border, light-dark(#cbd5e1, rgba(255, 255, 255, 0.45)));
  --gb-feature-info-bg: var(
    --gb-overlay-bg,
    light-dark(rgba(255, 255, 255, 0.96), rgba(24, 24, 27, 0.92))
  );
  --gb-feature-info-muted: var(--gb-color-text-muted, light-dark(#475569, #cbd5e1));
  --gb-feature-info-icon: var(--gb-color-text);
  position: absolute;
  z-index: var(--gb-z-map-control, 1000);
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  max-width: calc(100% - 2 * var(--gb-space-3, 12px));
  color: var(--gb-color-text);
  font-family: var(--gb-font-family, system-ui, sans-serif);
  font-size: var(--gb-font-size-sm, 0.875rem);
  line-height: 1.4;
  pointer-events: none;

  &--dark {
    color-scheme: dark;
  }

  &--light {
    color-scheme: light;
  }

  &__card {
    display: flex;
    flex-direction: column;
    min-height: 0;
    background-color: var(--gb-feature-info-bg);
    border: 1px solid var(--gb-color-border);
    border-radius: var(--gb-radius, 10px);
    backdrop-filter: blur(10px);
    box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));
    pointer-events: auto;

    p {
      margin: 0;
    }
  }

  &__header {
    display: flex;
    gap: var(--gb-space-2, 8px);
    align-items: flex-start;
    padding: var(--gb-space-3, 12px) var(--gb-space-2, 8px) var(--gb-space-2, 8px)
      var(--gb-space-3, 12px);
    border-bottom: 1px solid var(--gb-color-border);
  }

  &__heading {
    flex: 1;
    min-width: 0;
  }

  &__title {
    font-size: var(--gb-font-size-md, 1rem);
    font-weight: var(--gb-font-weight-semibold, 600);
    overflow-wrap: anywhere;
  }

  &__layer {
    color: var(--gb-feature-info-muted);
    font-size: var(--gb-font-size-xs, 0.75rem);
  }

  &__close {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    padding: 0;
    color: var(--gb-feature-info-icon);
    background: transparent;
    border: none;
    border-radius: var(--gb-radius-md, 8px);
    cursor: pointer;

    &:hover {
      background-color: var(
        --gb-color-surface-muted,
        light-dark(#f1f5f9, rgba(255, 255, 255, 0.1))
      );
    }

    &:focus-visible {
      outline: none;
      box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
    }
  }

  &__body {
    min-height: 0;
    padding: var(--gb-space-2, 8px) var(--gb-space-3, 12px) var(--gb-space-3, 12px);
    overflow-y: auto;
  }

  &__list {
    display: grid;
    grid-template-columns: minmax(0, auto) minmax(0, 1fr);
    gap: var(--gb-space-1, 4px) var(--gb-space-3, 12px);
    margin: 0;
  }

  /* Cada fila es un <div> (válido en <dl>) que reparte sus dos hijos en la rejilla. */
  &__row {
    display: contents;
  }

  &__label {
    color: var(--gb-feature-info-muted);
  }

  &__value {
    margin: 0;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;

    a {
      color: var(--gb-color-primary, light-dark(#2563eb, #60a5fa));
    }
  }

  &__empty {
    color: var(--gb-feature-info-muted);
  }

  &__actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--gb-space-2, 8px);
    padding: var(--gb-space-2, 8px) var(--gb-space-3, 12px);
    border-top: 1px solid var(--gb-color-border);
  }

  &__status {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
}
</style>
