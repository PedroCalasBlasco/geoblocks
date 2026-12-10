<template>
  <span ref="root" class="st-thumb">
    <svg
      class="st-thumb__svg"
      :viewBox="`0 0 ${WIDTH} ${HEIGHT}`"
      :width="WIDTH"
      :height="HEIGHT"
      aria-hidden="true"
    >
      <g v-if="rasterSwatches.length > 0" :filter="rasterFilter ? `url(#${filterId})` : undefined">
        <filter
          v-if="rasterFilter"
          :id="filterId"
          color-interpolation-filters="sRGB"
          x="0"
          y="0"
          width="1"
          height="1"
        >
          <feColorMatrix type="matrix" :values="rasterFilter" />
        </filter>
        <rect
          v-for="swatch in rasterSwatches"
          :key="swatch.key"
          :x="swatch.x"
          :y="swatch.y"
          :width="swatch.width"
          :height="swatch.height"
          :fill="swatch.color"
        />
      </g>
      <template v-for="shape in shapes" :key="shape.key">
        <circle
          v-if="shape.kind === 'circle'"
          :cx="shape.x"
          :cy="shape.y"
          :r="shape.radius"
          :style="shape.style"
        />
        <GBMapMarkerSymbol
          v-else-if="shape.kind === 'marker'"
          :x="shape.x"
          :y="shape.y"
          :symbol="shape.marker.symbol"
          :width="shape.marker.symbol.size * SIZE_SCALE * shape.marker.scale"
          :opacity="shape.marker.opacity"
          :rotation="shape.marker.rotation"
        />
        <path v-else :d="shape.path" :style="shape.style" />
      </template>
    </svg>
  </span>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, useId } from 'vue'
import type { Geometry, Position } from 'geojson'
import GBMapMarkerSymbol from '@/map/components/GBMapMarkerSymbol.vue'
import { useResolvedTheme } from '@/core/composables/useTheme'
import type { GeoJsonFeature } from '@/map/types/layers'
import type { LayerStyle } from '@/map/types/style'
import { defined } from '@/core/utils/defined'
import { resolveCssColor } from '@/core/utils/readTokens'
import { resolveLayerStyle } from '@/map/layers/style/resolve'
import {
  createLeafletStyler,
  type LeafletFeatureStyle,
  type LeafletMarkerStyle,
  type LeafletStyler,
} from '@/map/layers/style/leaflet'
import {
  changesRasterColor,
  rasterColorMatrix,
  resolveRasterStyle,
} from '@/map/layers/style/raster'
import { markerGeometry } from '@/map/utils/markerSymbol'
import {
  TESTBED_BOUNDS,
  TESTBED_DATA,
  TESTBED_ZOOM,
  isRasterDataset,
  type TestbedDataset,
} from '../utils/styleTestbedData'

/**
 * Miniatura de un preset del banco de estilos: sus datos dibujados en SVG con
 * el mismo estilo que pinta Leaflet (`createLeafletStyler`), así que coincide
 * con el mapa. Los presets ráster dibujan una muestra de colores con la misma
 * matriz de color que Leaflet pone a sus teselas. Es instantánea, sigue al tema y no gasta un contexto WebGL por
 * miniatura (los navegadores limitan cuántos puede haber a la vez).
 *
 * @example
 * ```vue
 * <StyleThumbnail :style-value="preset.style" dataset="stations" />
 * ```
 */
type Shape =
  | {
      kind: 'circle'
      key: string
      x: number
      y: number
      radius: number
      style: Record<string, string>
    }
  | { kind: 'path'; key: string; path: string; style: Record<string, string> }
  /** `x` e `y` son la esquina de la caja del marcador, que tiene el ancla en su centro. */
  | { kind: 'marker'; key: string; x: number; y: number; marker: LeafletMarkerStyle }

const WIDTH = 84
const HEIGHT = 50
const PADDING = 3
/**
 * La miniatura enseña la zona de los datos en unos 80 px, una cuarta parte de
 * lo que ocupa en el mapa; los tamaños se reducen menos (a la mitad) para que
 * los símbolos se sigan distinguiendo.
 */
const SIZE_SCALE = 0.5
const MIN_RADIUS = 0.6
/** Con más elementos, se dibuja una muestra repartida (la miniatura no necesita los 10 000). */
const MAX_FEATURES = 600
const [[WEST, SOUTH], [EAST, NORTH]] = TESTBED_BOUNDS
/**
 * Muestra de colores de las miniaturas ráster, por filas: tonos vivos, colores
 * de un mapa topográfico y una escala de grises. Así se ve qué hace cada ajuste
 * sin descargar teselas.
 */
const RASTER_SAMPLE = [
  ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa'],
  ['#a5d6a7', '#dcedc8', '#f5e6c8', '#c8a165', '#90caf9', '#ffffff'],
  ['#000000', '#333333', '#666666', '#999999', '#cccccc', '#f5f5f5'],
]

const props = defineProps<{
  /** Estilo del preset. */
  styleValue: LayerStyle
  /** Datos sobre los que se dibuja. */
  dataset: TestbedDataset
}>()

// Al cambiar de tema hay que volver a resolver los colores de los tokens.
const resolvedTheme = useResolvedTheme(() => undefined)

// Un id por miniatura: el filtro se referencia por id, y hay muchas en la página.
const filterId = `st-thumb-raster-${useId()}`

const root = ref<HTMLElement | null>(null)
const isMounted = ref(false)

const shapes = computed<Shape[]>(() => {
  // Dependencias explícitas: el tema cambia los colores resueltos, y antes de
  // montar no hay elemento con el que resolverlos.
  void resolvedTheme.value
  if (!isMounted.value || isRasterDataset(props.dataset)) return []
  const styler = createLeafletStyler(resolveLayerStyle(props.styleValue, colorResolver()), 1)
  return sample(TESTBED_DATA[props.dataset].features).flatMap((feature, index) =>
    shapesOf(feature as GeoJsonFeature, styler, index),
  )
})

const rasterSwatches = computed(() => {
  if (!isRasterDataset(props.dataset)) return []
  const rowHeight = HEIGHT / RASTER_SAMPLE.length
  return RASTER_SAMPLE.flatMap((row, rowIndex) => {
    const width = WIDTH / row.length
    return row.map((color, column) => ({
      key: `${rowIndex}-${column}`,
      x: column * width,
      y: rowIndex * rowHeight,
      width,
      height: rowHeight,
      color,
    }))
  })
})

/** Los valores del `<feColorMatrix>` del preset, o `null` si no cambia el color (o es inválido). */
const rasterFilter = computed(() => {
  if (!isRasterDataset(props.dataset)) return null
  try {
    const raster = resolveRasterStyle(props.styleValue)
    return changesRasterColor(raster) ? rasterColorMatrix(raster).join(' ') : null
  } catch {
    // El JSON del preset se edita a mano: si no es válido, la muestra sin ajustes.
    return null
  }
})

onMounted(() => {
  isMounted.value = true
})

/** Resuelve los colores CSS con el tema de la miniatura, recordando los ya resueltos. */
function colorResolver(): (color: string) => string {
  const cache = new Map<string, string>()
  return (color) => {
    const element = root.value
    if (!element) return color
    const cached = cache.get(color)
    if (cached) return cached
    const resolved = resolveCssColor(element, color)
    cache.set(color, resolved)
    return resolved
  }
}

function sample<T>(items: readonly T[]): T[] {
  if (items.length <= MAX_FEATURES) return [...items]
  const step = items.length / MAX_FEATURES
  return Array.from({ length: MAX_FEATURES }, (_, index) =>
    defined(items[Math.floor(index * step)], 'elemento de la muestra'),
  )
}

function shapesOf(feature: GeoJsonFeature, styler: LeafletStyler, index: number): Shape[] {
  const geometry = feature.geometry as Geometry | null
  const key = String(index)
  const style = styler.featureStyle(feature, TESTBED_ZOOM)
  if (geometry?.type === 'Point') {
    const [x, y] = project(geometry.coordinates)
    const point = styler.pointSymbol(feature, TESTBED_ZOOM)
    if (point.type === 'marker') return [markerShape(key, x, y, point.marker)]
    const radius = Math.max(MIN_RADIUS, (style.radius ?? 0) * SIZE_SCALE)
    return [{ kind: 'circle', key, x, y, radius, style: svgStyle(style, true) }]
  }
  if (geometry?.type === 'LineString') {
    return [
      { kind: 'path', key, path: linePath(geometry.coordinates), style: svgStyle(style, false) },
    ]
  }
  if (geometry?.type === 'Polygon') {
    const path = geometry.coordinates.map((ring) => `${linePath(ring)}Z`).join('')
    return [{ kind: 'path', key, path, style: svgStyle(style, true) }]
  }
  return []
}

/** Un marcador a escala de la miniatura, con su ancla (el centro de su caja) en `(x, y)`. */
function markerShape(key: string, x: number, y: number, marker: LeafletMarkerStyle): Shape {
  const { width, height } = markerGeometry(marker.symbol)
  const scale = SIZE_SCALE * marker.scale
  return { kind: 'marker', key, x: x - (width * scale) / 2, y: y - (height * scale) / 2, marker }
}

function project([lng = 0, lat = 0]: Position): [number, number] {
  const x = PADDING + ((lng - WEST) / (EAST - WEST)) * (WIDTH - 2 * PADDING)
  const y = PADDING + ((NORTH - lat) / (NORTH - SOUTH)) * (HEIGHT - 2 * PADDING)
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10]
}

function linePath(coordinates: Position[]): string {
  return coordinates
    .map((position, index) => `${index === 0 ? 'M' : 'L'}${project(position).join(' ')}`)
    .join('')
}

/** Las opciones de Leaflet en propiedades CSS de SVG, con los tamaños a escala. */
function svgStyle(style: LeafletFeatureStyle, isFilled: boolean): Record<string, string> {
  const weight = (style.weight ?? 0) * SIZE_SCALE
  const hasStroke = style.stroke !== false && weight > 0
  return {
    fill: isFilled && style.fill !== false ? (style.fillColor ?? style.color ?? 'none') : 'none',
    fillOpacity: String(style.fillOpacity ?? 1),
    stroke: hasStroke ? (style.color ?? 'none') : 'none',
    strokeWidth: String(weight),
    strokeOpacity: String(style.opacity ?? 1),
    strokeLinecap: style.lineCap ?? 'round',
    strokeLinejoin: style.lineJoin ?? 'round',
    strokeDasharray: scaleDash(style.dashArray),
  }
}

function scaleDash(dash: LeafletFeatureStyle['dashArray']): string {
  if (!dash) return 'none'
  const values = Array.isArray(dash)
    ? dash
    : String(dash)
        .split(/[\s,]+/)
        .map(Number)
  return values.map((value) => Number(value) * SIZE_SCALE).join(' ')
}
</script>

<style scoped lang="scss">
.st-thumb {
  display: inline-flex;
  flex-shrink: 0;
  border: 1px solid var(--pg-border);
  border-radius: 6px;
  background-color: var(--pg-surface-muted);
  overflow: hidden;

  &__svg {
    display: block;
  }
}
</style>
