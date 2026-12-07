import type { GeoJsonFeature, GeoJsonFeatureCollection } from '@/map/types/layers'
import type { ColorValue, LayerStyle, StrokeStyle, StyleValueLegend } from '@/map/types/style'
import { classify, numericValues, type ClassificationMethod } from './classify'

/**
 * Ayudantes para los mapas temáticos de siempre. Cada uno devuelve un
 * `LayerStyle` normal (JSON, igual en los dos motores) que se puede usar tal
 * cual en `LayerConfig.style`, guardar o retocar; la leyenda sale de él con
 * `legendFromStyle`, como la de cualquier otro estilo.
 */

/** Valores de los que sacar las clases o el máximo: números, elementos o una colección. */
export type ThematicData = readonly number[] | readonly GeoJsonFeature[] | GeoJsonFeatureCollection

/** Opciones de {@link choropleth}. */
export interface ChoroplethOptions {
  /** Datos con los que calcular las clases. Hace falta esto o `breaks`. */
  data?: ThematicData
  /** Umbrales ya decididos (el primer valor de cada clase a partir de la segunda). Tienen prioridad sobre `data`. */
  breaks?: number[]
  /** Número de clases. @default 5 */
  classes?: number
  /** Cómo se calculan las clases a partir de `data`. @default 'quantile' */
  method?: ClassificationMethod
  /** Un color por clase, de menos a más. @default La rampa secuencial del tema (`--gb-data-seq-*`) */
  colors?: string[]
  /** Opacidad del relleno. @default 0.7 */
  fillOpacity?: number
  /** Borde de los polígonos. @default Del color de la superficie, de 1 px */
  stroke?: StrokeStyle
  /** Título y unidad para la leyenda. */
  legend?: Omit<StyleValueLegend, 'labels'>
}

/** Opciones de {@link styleByCategory}. */
export interface CategoryStyleOptions {
  /** Color de lo que no está en las categorías (y de la 9.ª en adelante). @default Gris neutro */
  default?: string
  /** Título y textos de las categorías para la leyenda. */
  legend?: StyleValueLegend
}

/** Opciones de {@link proportionalSymbols}. */
export interface ProportionalSymbolsOptions {
  /** Valor que corresponde a `maxRadius`. Si falta, el máximo de `data`. */
  max?: number
  /** Datos de los que sacar el máximo si no se da `max`. */
  data?: ThematicData
  /** Radio del valor máximo, en píxeles. @default 20 */
  maxRadius?: number
  /** Radio mínimo, para que los valores pequeños se sigan viendo. @default 2 */
  minRadius?: number
  /** Color de los círculos. @default El color de la capa */
  color?: ColorValue
  /** Opacidad de los círculos, para ver los que se solapan. @default 0.75 */
  opacity?: number
  /** Título y unidad para la leyenda. */
  legend?: Omit<StyleValueLegend, 'labels'>
}

const DEFAULT_CLASSES = 5
const DEFAULT_FILL_OPACITY = 0.7
const DEFAULT_CHOROPLETH_STROKE: StrokeStyle = {
  color: 'var(--gb-color-surface, #ffffff)',
  width: 1,
}
/** Pasos de la rampa secuencial del tema: `--gb-data-seq-100` a `--gb-data-seq-700`, de 50 en 50. */
const SEQ_FIRST = 100
const SEQ_LAST = 700
const SEQ_STEP = 50
/** La paleta categórica tiene 8 colores y no se cicla: la 9.ª categoría va a "Otros". */
const CATEGORY_COLORS = 8
const NEUTRAL_COLOR = 'var(--gb-color-text-muted, #64748b)'
const DEFAULT_MAX_RADIUS = 20
const DEFAULT_MIN_RADIUS = 2
const DEFAULT_SYMBOL_OPACITY = 0.75
/**
 * Paradas del radio en progresión geométrica (cada una 1,4 veces la anterior):
 * entre dos así, la interpolación lineal se aparta menos de un 1,5 % de la raíz
 * exacta. Con paradas a intervalos iguales, cerca de 0 el error pasa del 20 %.
 */
const RADIUS_STOP_RATIO = 1.4
const MAX_RADIUS_STOPS = 20
/** Cifras significativas de los valores de las paradas, y centésimas de píxel en el radio. */
const STOP_PRECISION = 4
const RADIUS_ROUNDING = 100
const POINT_OUTLINE: StrokeStyle = { color: '#ffffff', width: 1 }

/**
 * Coropletas: el relleno de cada polígono según la clase de su valor.
 *
 * @param property - Propiedad numérica de los elementos.
 * @param options - Datos o umbrales, número de clases, método y colores.
 * @returns Un `LayerStyle` con `polygon.fill` por clases (`steps`).
 *
 * @example
 * ```ts
 * style: choropleth('precipitacion', { data: cuencas, classes: 5, method: 'jenks', legend: { unit: 'mm' } })
 * ```
 */
export function choropleth(property: string, options: ChoroplethOptions): LayerStyle {
  const classes = options.classes ?? DEFAULT_CLASSES
  const breaks = options.breaks
    ? [...options.breaks].sort((a, b) => a - b)
    : classify(valuesOf(options.data, property), options.method ?? 'quantile', classes)
  if (!options.breaks && !options.data) {
    console.warn('GeoBlocks: choropleth necesita `data` o `breaks`; se pinta una sola clase.')
  }
  const colors = options.colors ?? sequentialColors(breaks.length + 1)
  function colorAt(index: number): string {
    return colors[Math.min(index, colors.length - 1)] ?? NEUTRAL_COLOR
  }
  return {
    polygon: {
      fill: {
        property,
        steps: breaks.map((threshold, index) => [threshold, colorAt(index + 1)]),
        default: colorAt(0),
        ...(options.legend ? { legend: options.legend } : {}),
      },
      fillOpacity: options.fillOpacity ?? DEFAULT_FILL_OPACITY,
      stroke: options.stroke ?? DEFAULT_CHOROPLETH_STROKE,
    },
  }
}

/**
 * Un color por categoría, con la paleta categórica del tema en orden. Se
 * aplica a todas las geometrías (el color común del estilo).
 *
 * @param property - Propiedad con la categoría.
 * @param categories - Las categorías en orden (cada una toma el siguiente
 *   `--gb-data-cat-N`; a partir de la 9.ª van a "Otros"), o un mapa
 *   categoría → color para fijarlos.
 * @param options - Color de "Otros" y textos para la leyenda.
 * @returns Un `LayerStyle` con `color` por categorías (`match`).
 *
 * @example
 * ```ts
 * style: styleByCategory('tipo', ['aforo', 'pluviometro', 'embalse'], {
 *   legend: { title: 'Tipo', labels: { pluviometro: 'Pluviómetro' } },
 * })
 * ```
 */
export function styleByCategory(
  property: string,
  categories: readonly string[] | Record<string, string>,
  options: CategoryStyleOptions = {},
): LayerStyle {
  return {
    color: {
      property,
      match: Array.isArray(categories)
        ? categoryPalette(categories)
        : { ...(categories as Record<string, string>) },
      default: options.default ?? NEUTRAL_COLOR,
      ...(options.legend ? { legend: options.legend } : {}),
    },
    point: { stroke: POINT_OUTLINE },
  }
}

/**
 * Símbolos proporcionales: círculos cuyo **área** (no su radio) es
 * proporcional al valor, que es como se leen bien las cantidades.
 *
 * @param property - Propiedad numérica de los elementos.
 * @param options - Valor máximo (o datos de los que sacarlo), radios y color.
 * @returns Un `LayerStyle` con `point.radius` interpolado sobre la raíz del valor.
 *
 * @example
 * ```ts
 * style: proportionalSymbols('caudal', { data: estaciones, maxRadius: 24, legend: { unit: 'm³/s' } })
 * ```
 */
export function proportionalSymbols(
  property: string,
  options: ProportionalSymbolsOptions = {},
): LayerStyle {
  const max = options.max ?? Math.max(0, ...valuesOf(options.data, property))
  const maxRadius = options.maxRadius ?? DEFAULT_MAX_RADIUS
  const minRadius = options.minRadius ?? DEFAULT_MIN_RADIUS
  if (!(max > 0)) {
    console.warn('GeoBlocks: proportionalSymbols necesita `max` o `data` con valores positivos.')
  }
  const safeStops: [number, number][] =
    max > 0 ? radiusStops(max, maxRadius, minRadius) : [[0, minRadius]]
  return {
    point: {
      radius: {
        property,
        interpolate: safeStops,
        ...(options.legend ? { legend: options.legend } : {}),
      },
      ...(options.color !== undefined ? { color: options.color } : {}),
      opacity: options.opacity ?? DEFAULT_SYMBOL_OPACITY,
      stroke: POINT_OUTLINE,
    },
  }
}

/**
 * Paradas de radio = maxRadius · √(valor / max), desde el radio mínimo (en el
 * valor 0) hasta el máximo, en progresión geométrica de radio.
 */
function radiusStops(max: number, maxRadius: number, minRadius: number): [number, number][] {
  const ratios: number[] = []
  for (let ratio = 1; ratios.length < MAX_RADIUS_STOPS; ratio /= RADIUS_STOP_RATIO) {
    ratios.unshift(ratio)
    if (maxRadius * ratio <= minRadius) break
  }
  return [
    [0, minRadius],
    // Redondeados para que el JSON se lea (y se copie) bien; el error que añade es mínimo.
    ...ratios.map((ratio): [number, number] => [
      Number((max * ratio * ratio).toPrecision(STOP_PRECISION)),
      Math.round(Math.max(minRadius, maxRadius * ratio) * RADIUS_ROUNDING) / RADIUS_ROUNDING,
    ]),
  ]
}

/** `count` colores repartidos por la rampa secuencial del tema, de claro a oscuro (en claro). */
export function sequentialColors(count: number): string[] {
  const steps = (SEQ_LAST - SEQ_FIRST) / SEQ_STEP
  if (count <= 1) return [`var(--gb-data-seq-${SEQ_FIRST + (steps / 2) * SEQ_STEP})`]
  return Array.from({ length: count }, (_, index) => {
    const step = Math.round((index * steps) / (count - 1))
    return `var(--gb-data-seq-${SEQ_FIRST + step * SEQ_STEP})`
  })
}

function categoryPalette(categories: readonly string[]): Record<string, string> {
  if (categories.length > CATEGORY_COLORS) {
    console.warn(
      `GeoBlocks: styleByCategory tiene ${categories.length} categorías; a partir de la 9.ª van a "Otros".`,
    )
  }
  return Object.fromEntries(
    categories
      .slice(0, CATEGORY_COLORS)
      .map((category, index) => [category, `var(--gb-data-cat-${index + 1})`]),
  )
}

function valuesOf(data: ThematicData | undefined, property: string): number[] {
  if (!data) return []
  if ('features' in data) return numericValues(data.features, property)
  if (data.every((item): item is number => typeof item === 'number')) return [...data]
  return numericValues(data as readonly GeoJsonFeature[], property)
}
