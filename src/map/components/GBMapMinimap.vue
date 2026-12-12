<template>
  <div
    class="gb-map-minimap"
    :class="[
      `gb-map-minimap--${props.position}`,
      `gb-map-minimap--${props.size}`,
      `gb-map-minimap--${resolvedTheme}`,
      { 'gb-map-minimap--collapsed': isCollapsed },
    ]"
    :style="rootStyle"
  >
    <div
      v-if="!isCollapsed"
      ref="mapEl"
      class="gb-map-minimap__map"
      role="application"
      tabindex="0"
      :aria-label="t('minimap.label')"
      :aria-describedby="hintId"
      :style="sizeStyle"
      @keydown="handleKeydown"
    />
    <span :id="hintId" class="gb-map-minimap__hint">{{ t('minimap.hint') }}</span>
    <button
      v-if="props.collapsible"
      type="button"
      class="gb-map-minimap__toggle"
      :aria-label="toggleLabel"
      :title="toggleLabel"
      :aria-expanded="!isCollapsed"
      @click="setCollapsed(!isCollapsed)"
    >
      <GBIcon :icon="toggleIcon" :size="MAP_BUTTON_ICON_SIZES[props.size]" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { useMapAdapter } from '@/map/composables/useMapAdapter'
import type { MinimapHandle, MinimapOptions } from '@/map/types/map'
import type { MinimapEmits, MinimapProps } from '@/map/types/MinimapProps'
import { ICONS } from '@/core/icons/icons'
import { MAP_BUTTON_ICON_SIZES } from '@/map/utils/mapButton'
import { centerFromKey } from '@/map/utils/minimap'

/**
 * Mapa de situación: un mapa pequeño, con un zoom menor que el del mapa,
 * que lo sigue y enseña su vista como un recuadro. Un clic en él centra ahí
 * el mapa y arrastrar el recuadro lo mueve; enfocado, las flechas lo mueven
 * y + y − cambian el zoom. Es una segunda instancia del mismo motor que el
 * mapa (`MapAdapter.createMinimap`), con su misma capa base o la de
 * `basemap`.
 *
 * Es un componente **controlado**: si está plegado llega por
 * `v-model:collapsed` y su botón lo avisa con `update:collapsed`. Sin
 * `v-model`, lleva su propio estado. Plegado, el minimapa se destruye.
 *
 * @example
 * ```vue
 * <GBMap>
 *   <GBMapMinimap v-model:collapsed="isMinimapCollapsed" :zoom-offset="4" />
 * </GBMap>
 * ```
 */

/** Teclas que cambian el zoom del mapa, con el paso de cada una. */
const ZOOM_KEYS: Record<string, number> = { '+': 1, '=': 1, '-': -1, _: -1 }

const props = withDefaults(defineProps<MinimapProps>(), {
  zoomOffset: 5,
  minZoom: 0,
  maxZoom: 18,
  basemap: undefined,
  width: 200,
  height: 150,
  collapsed: false,
  collapsible: true,
  accentColor: undefined,
  mapAdapter: undefined,
  iconColor: undefined,
  size: 'md',
  position: 'bottom-right',
  offset: 20,
  theme: undefined,
})

const emit = defineEmits<MinimapEmits>()

const resolvedTheme = useResolvedTheme(() => props.theme)
const { t } = useLocale()
const adapter = useMapAdapter(props.mapAdapter)
const hintId = useId()

const mapEl = ref<HTMLElement | null>(null)
const isCollapsed = ref(props.collapsed)
let handle: MinimapHandle | null = null

const minimapOptions = computed<MinimapOptions>(() => ({
  zoomOffset: props.zoomOffset,
  minZoom: props.minZoom,
  maxZoom: props.maxZoom,
  baseLayer: props.basemap,
  footprint: props.accentColor ? { color: props.accentColor } : undefined,
}))
const toggleLabel = computed(() => t(isCollapsed.value ? 'minimap.expand' : 'minimap.collapse'))
/** Desplegado, la flecha apunta hacia la esquina donde se recoge. */
const toggleIcon = computed(() => {
  if (isCollapsed.value) return ICONS.mapOutline
  return props.position.startsWith('top') ? ICONS.chevronUp : ICONS.chevronDown
})
const rootStyle = computed(() => {
  const resolved = typeof props.offset === 'number' ? `${props.offset}px` : props.offset
  const [vertical, horizontal] = props.position.split('-') as ['top' | 'bottom', 'left' | 'right']
  const style: Record<string, string> = { [vertical]: resolved, [horizontal]: resolved }
  if (props.iconColor) style['--gb-map-minimap-icon'] = props.iconColor
  return style
})
const sizeStyle = computed(() => ({ width: `${props.width}px`, height: `${props.height}px` }))

watch(
  () => props.collapsed,
  (value) => {
    isCollapsed.value = value
  },
)
// Se crea al aparecer su contenedor y se recrea si cambian sus opciones.
watch([mapEl, minimapOptions], ([el, options], _previous, onCleanup) => {
  if (!el || !adapter.createMinimap) return
  const created = adapter.createMinimap(el, options)
  handle = created
  onCleanup(() => {
    created.destroy()
    if (handle === created) handle = null
  })
})
watch(sizeStyle, async () => {
  await nextTick()
  handle?.resize()
})

function setCollapsed(value: boolean): void {
  isCollapsed.value = value
  emit('update:collapsed', value)
}

function handleKeydown(event: KeyboardEvent): void {
  const zoomStep = ZOOM_KEYS[event.key]
  if (zoomStep !== undefined) {
    event.preventDefault()
    adapter.setZoom(adapter.getZoom() + zoomStep)
    return
  }
  const bounds = adapter.getBounds?.()
  const center = bounds ? centerFromKey(event.key, adapter.getCenter(), bounds) : null
  if (!center) return
  event.preventDefault()
  adapter.setCenter?.(center)
}
</script>

<style scoped lang="scss">
@use '../styles/map-button';

.gb-map-minimap {
  /* Colores de overlay sobre el mapa: tokens --gb-overlay-* (con su valor
     por defecto como fallback). El modo claro/oscuro lo elige color-scheme,
     que fijan las clases --light/--dark según la prop theme. */
  --gb-color-text: var(--gb-overlay-text, light-dark(#0f172a, #ffffff));
  --gb-color-border: var(--gb-overlay-border, light-dark(#cbd5e1, rgba(255, 255, 255, 0.45)));
  --gb-map-minimap-bg: var(
    --gb-overlay-bg,
    light-dark(rgba(255, 255, 255, 0.92), rgba(24, 24, 27, 0.85))
  );
  --gb-map-minimap-icon: var(--gb-color-text);
  /* El marco: sin él, el minimapa se confunde con el mapa que tiene detrás. */
  --gb-map-minimap-frame: 4px;
  --gb-map-minimap-inset: calc(var(--gb-map-minimap-frame) + var(--gb-space-1, 4px));
  padding: var(--gb-map-minimap-frame);
  position: absolute;
  z-index: var(--gb-z-map-control, 1000);
  overflow: hidden;
  background-color: var(--gb-map-minimap-bg);
  border: 1px solid var(--gb-color-border);
  border-radius: var(--gb-radius, 10px);
  backdrop-filter: blur(10px);
  box-shadow: var(--gb-shadow, 0 2px 8px rgba(15, 23, 42, 0.16));

  @include map-button.sizes;

  &--dark {
    color-scheme: dark;
  }

  &--light {
    color-scheme: light;
  }

  &__map {
    display: block;
    overflow: hidden;
    border-radius: calc(var(--gb-radius, 10px) - var(--gb-map-minimap-frame));
    /* Los panes de Leaflet (z-index 400 y más) no deben tapar el botón. */
    isolation: isolate;

    &:focus-visible {
      outline: none;
    }
  }

  /* El anillo de foco va en el marco: dentro del minimapa lo taparían sus capas. */
  &:has(.gb-map-minimap__map:focus-visible) {
    box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
  }

  /* Solo para lectores de pantalla. */
  &__hint {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  &__toggle {
    position: absolute;
    z-index: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    width: calc(var(--gb-map-button-size) / 2 + 8px);
    height: calc(var(--gb-map-button-size) / 2 + 8px);
    padding: 0;
    color: var(--gb-map-minimap-icon);
    background-color: var(--gb-map-minimap-bg);
    border: 1px solid var(--gb-color-border);
    border-radius: var(--gb-radius-sm, 4px);
    cursor: pointer;

    &:hover {
      background-color: var(--gb-color-surface-muted, light-dark(#f1f5f9, rgba(39, 39, 42, 0.95)));
    }

    &:focus-visible {
      outline: none;
      box-shadow: var(--gb-focus-ring, 0 0 0 2px #2563eb);
    }
  }

  /* Desplegado, el botón va en la esquina del minimapa que mira al centro del mapa. */
  &--top-left &__toggle,
  &--top-right &__toggle {
    bottom: var(--gb-map-minimap-inset);
  }

  &--bottom-left &__toggle,
  &--bottom-right &__toggle {
    top: var(--gb-map-minimap-inset);
  }

  &--top-left &__toggle,
  &--bottom-left &__toggle {
    right: var(--gb-map-minimap-inset);
  }

  &--top-right &__toggle,
  &--bottom-right &__toggle {
    left: var(--gb-map-minimap-inset);
  }

  /* Plegado, solo queda el botón, del tamaño de los demás botones del mapa. */
  &--collapsed {
    width: var(--gb-map-button-size);
    height: var(--gb-map-button-size);
    padding: 0;
    border: none;
  }

  &--collapsed &__toggle {
    inset: 0;
    width: 100%;
    height: 100%;
    border-radius: inherit;
  }
}
</style>
