<template>
  <ul class="gb-legend-items" :style="listStyle">
    <template v-for="row in rows" :key="row.key">
      <li v-if="row.kind === 'group'" class="gb-legend-items__group">{{ row.label }}</li>
      <li v-else-if="row.ramp" class="gb-legend-items__ramp">
        <span class="gb-legend-items__label">{{ row.item.label }}</span>
        <span class="gb-legend-items__ramp-bar" :style="{ background: row.ramp }" />
        <span class="gb-legend-items__ramp-labels">
          <span v-for="step in row.item.ramp?.steps ?? []" :key="step.id">{{ step.label }}</span>
        </span>
      </li>
      <li v-else class="gb-legend-items__item">
        <img
          v-if="row.item.type === 'image' && row.item.image"
          class="gb-legend-items__image"
          :src="row.item.image"
          :alt="row.item.label"
        />
        <span v-else-if="row.item.symbol" class="gb-legend-items__symbol">
          <GBMapMarkerSymbol
            v-if="row.marker"
            :symbol="row.marker"
            :width="row.markerWidth"
            :opacity="row.item.symbol.opacity"
          />
          <span
            v-else
            class="gb-legend-items__swatch"
            :class="`gb-legend-items__swatch--${row.item.symbol.type}`"
            :style="row.swatch"
          />
        </span>
        <span class="gb-legend-items__label">{{ row.item.label }}</span>
      </li>
    </template>
  </ul>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import GBMapMarkerSymbol from './GBMapMarkerSymbol.vue'
import type { LegendItem, LegendRamp, LegendSymbol } from '@/map/types/legend'
import { legendMarker, type MarkerSymbol } from '@/map/utils/markerSymbol'
import { patternBackground } from '@/map/utils/patternCss'

/**
 * Filas de la leyenda de una capa (pieza interna de `GBMapLegend`): símbolos,
 * imágenes del servidor y rampas, con un subtítulo cada vez que empieza un
 * grupo (`LegendItem.group`). Los símbolos con tamaño propio (`size`, p. ej.
 * círculos proporcionales) se dibujan a su tamaño real, y la columna de
 * símbolos toma el ancho del mayor para que los textos queden alineados.
 *
 * @example
 * ```vue
 * <GBMapLegendItems :items="items" />
 * ```
 */
type Row =
  | { kind: 'group'; key: string; label: string }
  | {
      kind: 'item'
      key: string
      item: LegendItem
      swatch: Record<string, string>
      ramp?: string
      /** El marcador, si la fila es de un marcador o un icono de `LayerStyle`. */
      marker?: MarkerSymbol
      markerWidth?: number
    }

/** Lado del símbolo sin tamaño propio, en píxeles (el mismo que el CSS). */
const DEFAULT_SWATCH = 14
/** Tamaño máximo de un símbolo, para que un círculo enorme no rompa el panel. */
const MAX_SWATCH = 40
const MIN_SWATCH = 2
/**
 * Ancho del mayor marcador de la lista: en el mapa suelen medir 24-32 px, y
 * a ese tamaño cada fila de la leyenda sería el doble de alta. Todos se
 * reducen en la misma proporción, para que los tamaños sigan comparándose.
 */
const MAX_MARKER_WIDTH = 20

const props = defineProps<{
  /** Filas de la leyenda de una capa, en orden. */
  items: LegendItem[]
}>()

/** Cuánto se reducen los marcadores de la lista (ver {@link MAX_MARKER_WIDTH}). */
const markerScale = computed(() => {
  const widths = props.items.map((item) => (item.symbol?.type === 'marker' ? item.symbol.size : 0))
  const largest = Math.max(0, ...widths)
  return largest > MAX_MARKER_WIDTH ? MAX_MARKER_WIDTH / largest : 1
})

const rows = computed<Row[]>(() => {
  const result: Row[] = []
  let previousGroup: string | undefined
  for (const item of props.items) {
    if (item.group && item.group !== previousGroup) {
      result.push({ kind: 'group', key: `group-${item.id}`, label: item.group })
    }
    previousGroup = item.group
    const marker = legendMarker(item.symbol)
    result.push({
      kind: 'item',
      key: item.id,
      item,
      swatch: swatchStyle(item),
      ramp: rampOf(item),
      marker,
      markerWidth: marker ? marker.size * markerScale.value : undefined,
    })
  }
  return result
})

/** Ancho de la columna de símbolos: el del mayor, para alinear los textos. */
const listStyle = computed(() => {
  const sizes = props.items.map((item) => clampSize(symbolWidth(item)))
  return { '--gb-legend-symbol-width': `${Math.max(DEFAULT_SWATCH, ...sizes)}px` }
})

/** Ancho del símbolo de una fila: su tamaño propio o, en un marcador, su caja con el borde. */
function symbolWidth(item: LegendItem): number {
  if (item.symbol?.type === 'marker') {
    return (item.symbol.size + (item.symbol.strokeWidth ?? 0)) * markerScale.value
  }
  return typeof item.size === 'number' ? item.size : 0
}

function swatchStyle(item: LegendItem): Record<string, string> {
  const symbol = item.symbol
  if (!symbol) return {}
  const style: Record<string, string> = {
    backgroundColor: fillOf(symbol.color, symbol.fillOpacity),
    opacity: String(symbol.opacity),
  }
  if (symbol.type === 'line') Object.assign(style, lineSwatch(symbol))
  else if (symbol.strokeColor) style.borderColor = symbol.strokeColor
  // La trama, encima del relleno (que va en `background-color`).
  if (symbol.pattern)
    style.backgroundImage = patternBackground(symbol.pattern.kind, symbol.pattern.color)
  if (typeof item.size !== 'number') return style
  const size = `${clampSize(item.size)}px`
  if (symbol.type === 'line') return { ...style, height: size }
  return { ...style, width: size, height: size }
}

/** Lo propio de una línea: su borde como sombra (la línea no tiene caja) y su degradado. */
function lineSwatch(symbol: LegendSymbol): Record<string, string> {
  const style: Record<string, string> = {}
  if (symbol.strokeColor && symbol.strokeWidth) {
    style.boxShadow = `0 0 0 ${symbol.strokeWidth}px ${symbol.strokeColor}`
  }
  if (symbol.gradient?.length) {
    const stops = symbol.gradient.map(([position, color]) => `${color} ${position * 100}%`)
    style.background = `linear-gradient(to right, ${stops.join(', ')})`
  }
  return style
}

/** El relleno con su propia opacidad, sin aclarar el borde. */
function fillOf(color: string, opacity: number | undefined): string {
  if (opacity === undefined || opacity >= 1) return color
  return `color-mix(in srgb, ${color} ${Math.round(opacity * 100)}%, transparent)`
}

function rampOf(item: LegendItem): string | undefined {
  return item.type === 'ramp' && item.ramp ? rampGradient(item.ramp) : undefined
}

/** Degradado CSS a partir de las muestras de una `LegendRamp`, repartidas a lo ancho. */
function rampGradient(ramp: LegendRamp): string {
  const last = Math.max(ramp.steps.length - 1, 1)
  const stops = ramp.steps.map((step, index) => `${step.color} ${(index / last) * 100}%`)
  return `linear-gradient(to right, ${stops.join(', ')})`
}

function clampSize(size: number): number {
  return Math.min(MAX_SWATCH, Math.max(MIN_SWATCH, size))
}
</script>

<style scoped lang="scss">
.gb-legend-items {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: var(--gb-space-1, 4px);

  &__group {
    margin-top: var(--gb-space-1, 4px);
    font-weight: 600;
  }

  &__item {
    display: flex;
    align-items: center;
    gap: var(--gb-space-2, 6px);
  }

  &__symbol {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: var(--gb-legend-symbol-width, 14px);
  }

  &__swatch {
    display: inline-block;
    width: 14px;
    height: 14px;
    flex-shrink: 0;
    border: 1px solid var(--gb-color-border);

    &--circle {
      border-radius: 50%;
    }

    &--square,
    &--polygon {
      border-radius: 2px;
    }

    &--line {
      width: 16px;
      height: 3px;
      border: none;
      border-radius: 1px;
    }
  }

  &__image {
    max-width: 100%;
    height: auto;
  }

  &__label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  &__ramp {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  &__ramp-bar {
    height: 10px;
    border: 1px solid var(--gb-color-border);
    border-radius: 2px;
  }

  &__ramp-labels {
    display: flex;
    justify-content: space-between;
    font-size: 0.68rem;
    color: var(--gb-color-text-muted);
  }
}
</style>
