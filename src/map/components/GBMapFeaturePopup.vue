<template>
  <div ref="layerEl" class="gb-map-popup-layer">
    <div
      v-if="slotProps"
      ref="popupEl"
      class="gb-map-popup"
      :class="popupClasses"
      :style="positionStyle"
      role="dialog"
      :aria-label="slotProps.layer.name || t('mapPopup.label')"
      @keydown.escape.stop="close"
    >
      <button
        v-if="isPinned"
        type="button"
        class="gb-map-popup__close"
        :aria-label="t('mapPopup.close')"
        :title="t('mapPopup.close')"
        @click="close"
      >
        <GBIcon :icon="ICONS.close" />
      </button>
      <div ref="contentEl" class="gb-map-popup__content">
        <slot v-bind="slotProps" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, onUpdated, ref, shallowRef, watch } from 'vue'
import GBIcon from '@/core/components/GBIcon.vue'
import { useLocale } from '@/core/composables/useLocale'
import { useResolvedTheme } from '@/core/composables/useTheme'
import { useMapAdapter } from '@/map/composables/useMapAdapter'
import type { GBMapFeaturePopupProps, MapPopupSlotProps } from '@/map/types/GBMapFeaturePopupProps'
import type { FeatureSelectedEvent } from '@/map/types/layers'
import type { MapAdapterEvent } from '@/map/types/map'
import { ICONS } from '@/core/icons/icons'
import { placePopup, popupAnchor, type PopupPlacement } from '@/map/utils/popupPlacement'

/**
 * Popup de las capas del mapa con contenido del proyecto: `GBMap` lo pinta
 * cuando recibe el slot `#popup`, y le pasa ese slot. Se abre sobre el
 * elemento que se clica (o que se señala, con `trigger: 'hover'`), apunta a
 * él con una flecha y lo sigue al mover el mapa. Se coloca encima del punto
 * o debajo si no cabe, sin salirse por los lados.
 *
 * Lo pinta Vue sobre el mapa, no el popup de Leaflet ni el de MapLibre: así
 * es igual en los dos motores y admite componentes reactivos. Si el slot no
 * pinta nada para un elemento (p. ej. un `v-if` por capa), no sale el marco.
 *
 * Controlado por el mapa: lee la selección del `MapAdapter` y no guarda
 * nada más que el elemento abierto.
 *
 * @example
 * ```vue
 * <GBMapFeaturePopup :layers="layers" trigger="click" v-slot="{ properties }">
 *   <strong>{{ properties.name }}</strong>
 * </GBMapFeaturePopup>
 * ```
 */

/** Separación entre el punto y el popup: lo que ocupa la flecha. */
const ARROW_GAP_PX = 12
/** Distancia mínima del popup a los bordes del mapa. */
const EDGE_MARGIN_PX = 8
/** Distancia mínima de la flecha a las esquinas redondeadas del popup. */
const ARROW_INSET_PX = 16
/** Eventos del mapa tras los que el punto cambia de sitio en la pantalla. */
const VIEW_EVENTS: MapAdapterEvent[] = ['move', 'zoom', 'rotate']

const props = withDefaults(defineProps<GBMapFeaturePopupProps>(), {
  trigger: 'click',
  theme: undefined,
})

defineSlots<{ default?: (props: MapPopupSlotProps) => unknown }>()

const adapter = useMapAdapter()
const { t } = useLocale()
const resolvedTheme = useResolvedTheme(() => props.theme)

const layerEl = ref<HTMLDivElement | null>(null)
const popupEl = ref<HTMLDivElement | null>(null)
const contentEl = ref<HTMLDivElement | null>(null)
const current = shallowRef<FeatureSelectedEvent | null>(null)
const placement = shallowRef<PopupPlacement | null>(null)
const hasContent = ref(false)
let stopListening: () => void = noop
let resizeObserver: ResizeObserver | null = null
let mapRoot: HTMLElement | null = null
/** Si este popup marcó el elemento: solo entonces lo desmarca (podría ser de otro widget). */
let hasMarked = false

const isPinned = computed(() => props.trigger === 'click')

const slotProps = computed<MapPopupSlotProps | null>(() => {
  const event = current.value
  const layer = event && props.layers.find((candidate) => candidate.id === event.layerId)
  if (!event || !layer || layer.visible === false) return null
  return {
    feature: event.feature,
    properties: event.properties,
    layer,
    coordinates: popupAnchor(event),
    close,
  }
})

const popupClasses = computed(() => [
  `gb-map-popup--${resolvedTheme.value}`,
  `gb-map-popup--${placement.value?.side ?? 'above'}`,
  {
    'gb-map-popup--hidden': !placement.value?.isVisible || !hasContent.value,
    'gb-map-popup--passive': !isPinned.value,
  },
])

const positionStyle = computed(() => ({
  left: `${placement.value?.left ?? 0}px`,
  top: `${placement.value?.top ?? 0}px`,
  '--gb-map-popup-arrow-x': `${placement.value?.arrowX ?? 0}px`,
  maxHeight: toPixels(placement.value?.maxHeight ?? null),
}))

watch(() => props.trigger, listen)
// Una capa que se quita o se oculta se lleva su popup.
watch(slotProps, (next) => {
  if (!next && current.value) close()
})
watch(popupEl, observeSize)

onMounted(() => {
  listen()
  for (const event of VIEW_EVENTS) adapter.on(event, updatePlacement)
  mapRoot = layerEl.value?.closest<HTMLElement>('.gb-map-container') ?? null
  mapRoot?.addEventListener('keydown', handleMapKeydown)
})

// El contenido del slot se pinta en este componente: al cambiar, se vuelve a medir.
onUpdated(updatePlacement)

onBeforeUnmount(() => {
  stopListening()
  for (const event of VIEW_EVENTS) adapter.off(event, updatePlacement)
  mapRoot?.removeEventListener('keydown', handleMapKeydown)
  resizeObserver?.disconnect()
  if (hasMarked) adapter.setSelectedFeature?.(null)
})

/** Escucha la selección (clic) o el elemento señalado (hover), según `trigger`. */
function listen(): void {
  stopListening()
  close()
  stopListening =
    (isPinned.value ? adapter.onFeatureSelected?.(open) : adapter.onFeatureHovered?.(open)) ?? noop
}

/** Abre el popup sobre un elemento o, con `null` (clic fuera, puntero fuera), lo cierra. */
function open(event: FeatureSelectedEvent | null): void {
  if (!event) {
    close()
    return
  }
  current.value = event
  placement.value = null
  if (isPinned.value) {
    adapter.setSelectedFeature?.(event)
    hasMarked = true
  }
}

/** Cierra el popup y desmarca el elemento, si lo marcó él. */
function close(): void {
  if (!current.value) return
  current.value = null
  placement.value = null
  if (hasMarked) adapter.setSelectedFeature?.(null)
  hasMarked = false
}

function handleMapKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && current.value) close()
}

/** Coloca el popup junto a su punto con su tamaño real, ya pintado. */
function updatePlacement(): void {
  const event = current.value
  const popup = popupEl.value
  const layer = layerEl.value
  const anchor = event && adapter.project?.(toLatLng(popupAnchor(event)))
  if (!event || !popup || !layer || !anchor) return
  hasContent.value = hasRenderedContent(contentEl.value)
  const next = placePopup({
    anchor,
    popup: { width: popup.offsetWidth, height: naturalHeight(popup, contentEl.value) },
    viewport: { width: layer.clientWidth, height: layer.clientHeight },
    gap: ARROW_GAP_PX,
    margin: EDGE_MARGIN_PX,
    arrowInset: ARROW_INSET_PX,
  })
  // Solo si cambia: si no, cada repintado volvería a llamar a onUpdated.
  if (!isSamePlacement(placement.value, next)) placement.value = next
}

/** Vuelve a colocar el popup cuando su contenido cambia de tamaño (p. ej. una gráfica que carga). */
function observeSize(element: HTMLDivElement | null): void {
  resizeObserver?.disconnect()
  if (!element || typeof ResizeObserver === 'undefined') return
  resizeObserver = new ResizeObserver(updatePlacement)
  resizeObserver.observe(element)
}

/** Un alto en px para `:style`, o nada sin límite. */
function toPixels(value: number | null): string | undefined {
  return value === null ? undefined : `${value}px`
}

function toLatLng([lng, lat]: [number, number]): { lat: number; lng: number } {
  return { lat, lng }
}

/**
 * Alto del popup con todo su contenido, aunque ahora esté recortado por
 * `maxHeight`: si se midiera el alto recortado, al quitar el límite
 * volvería a no caber, y el popup oscilaría entre los dos.
 */
function naturalHeight(popup: HTMLElement, content: HTMLElement | null): number {
  if (!content) return popup.offsetHeight
  return popup.offsetHeight - content.clientHeight + content.scrollHeight
}

/** Si el slot pintó algo: un `v-if` falso deja solo un comentario. */
function hasRenderedContent(element: HTMLElement | null): boolean {
  if (!element) return false
  return element.childElementCount > 0 || (element.textContent ?? '').trim() !== ''
}

function isSamePlacement(a: PopupPlacement | null, b: PopupPlacement): boolean {
  return (
    a !== null &&
    a.left === b.left &&
    a.top === b.top &&
    a.side === b.side &&
    a.arrowX === b.arrowX &&
    a.isVisible === b.isVisible &&
    a.maxHeight === b.maxHeight
  )
}

function noop(): void {}
</script>

<style scoped lang="scss">
.gb-map-popup-layer {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.gb-map-popup {
  /* Superficie opaca, no la translúcida de los overlays (--gb-overlay-*):
     el contenido es del proyecto (textos largos, gráficas) y el mapa de
     detrás no puede restarle contraste. El modo lo elige color-scheme, que
     fijan las clases --light/--dark. */
  --gb-map-popup-bg: var(--gb-color-surface, light-dark(#ffffff, #1e293b));
  --gb-map-popup-border: var(--gb-color-border, light-dark(#cbd5e1, #475569));
  --gb-map-popup-arrow: 8px;
  position: absolute;
  /* Bajo los controles del mapa: un popup grande no tapa sus botones. */
  z-index: calc(var(--gb-z-map-control, 1000) - 1);
  box-sizing: border-box;
  display: flex;
  width: max-content;
  min-width: 120px;
  max-width: var(--gb-map-popup-max-width, min(320px, calc(100% - 16px)));
  color: var(--gb-color-text, light-dark(#0f172a, #f1f5f9));
  font-family: var(--gb-font-family, system-ui, sans-serif);
  font-size: var(--gb-font-size-sm, 0.875rem);
  line-height: 1.4;
  background-color: var(--gb-map-popup-bg);
  border: 1px solid var(--gb-map-popup-border);
  border-radius: var(--gb-radius, 10px);
  box-shadow: var(--gb-shadow-lg, 0 8px 24px rgba(15, 23, 42, 0.18));
  pointer-events: auto;

  /* La flecha: un cuadrado girado con el borde del popup en sus dos lados de fuera. */
  &::after {
    position: absolute;
    left: var(--gb-map-popup-arrow-x);
    width: calc(var(--gb-map-popup-arrow) * 1.4);
    height: calc(var(--gb-map-popup-arrow) * 1.4);
    content: '';
    background-color: var(--gb-map-popup-bg);
    border: 1px solid var(--gb-map-popup-border);
    transform: translate(-50%, -50%) rotate(45deg);
  }

  &--above::after {
    top: 100%;
    border-top: none;
    border-left: none;
  }

  &--below::after {
    top: 0;
    border-right: none;
    border-bottom: none;
  }

  /* Mientras se mide (o si el slot no pinta nada, o el punto sale del mapa). */
  &--hidden {
    visibility: hidden;
  }

  &--passive {
    pointer-events: none;
  }

  &--dark {
    color-scheme: dark;
  }

  &--light {
    color-scheme: light;
  }

  &__content {
    flex: 1;
    min-width: 0;
    max-height: var(--gb-map-popup-max-height, 360px);
    padding: var(--gb-space-3, 12px);
    overflow: auto;
    overflow-wrap: anywhere;
    scrollbar-width: thin;
  }

  &__close {
    display: flex;
    flex: none;
    order: 1;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    margin: var(--gb-space-1, 4px) var(--gb-space-1, 4px) 0 0;
    padding: 0;
    color: var(--gb-color-text-muted, light-dark(#475569, #cbd5e1));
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
}
</style>
