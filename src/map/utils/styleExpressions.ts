import type {
  StyleFilter,
  StyleFilterValue,
  StyleInterpolate,
  StyleMatch,
  StyleSteps,
  StyleValue,
  StyleValueLegend,
  StyleZoom,
} from '@/map/types/style'

/**
 * Utilidades puras sobre los valores y filtros de `LayerStyle`: saber de qué
 * forma es un valor, transformarlo y evaluarlo para un elemento concreto. Las
 * usa la traducción a Leaflet (que evalúa en JS) y la leyenda; MapLibre
 * traduce los mismos valores a sus expresiones.
 */

/** Propiedades de un elemento, tal como llegan en `feature.properties`. */
export type FeatureProperties = Record<string, unknown>

type Primitive = number | string

export function isStyleMatch<T extends Primitive>(value: StyleValue<T>): value is StyleMatch<T> {
  return typeof value === 'object' && 'match' in value
}

export function isStyleSteps<T extends Primitive>(value: StyleValue<T>): value is StyleSteps<T> {
  return typeof value === 'object' && 'steps' in value
}

export function isStyleInterpolate<T extends Primitive>(
  value: StyleValue<T>,
): value is StyleInterpolate<T> {
  return typeof value === 'object' && 'interpolate' in value
}

export function isStyleZoom<T extends Primitive>(value: StyleValue<T>): value is StyleZoom<T> {
  return typeof value === 'object' && 'zoom' in value
}

/** Si el valor cambia con el zoom (y hay que repintar al hacer zoom). */
export function usesZoom<T extends Primitive>(value: StyleValue<T> | undefined): boolean {
  return value !== undefined && isStyleZoom(value)
}

/** Las paradas ordenadas por su entrada, sin tocar el array original. */
export function sortStops<T>(stops: [number, T][]): [number, T][] {
  return [...stops].sort(([a], [b]) => a - b)
}

/**
 * Aplica `transform` a cada resultado posible de un valor (el fijo, cada
 * categoría, cada clase o parada), conservando su forma. Sirve, p. ej., para
 * resolver los tokens de color de todas las paradas de una rampa.
 *
 * @param value - Valor del estilo.
 * @param transform - Qué hacer con cada resultado.
 * @returns Un valor nuevo de la misma forma, con las paradas ordenadas.
 */
export function mapStyleValue<T extends Primitive, U extends Primitive>(
  value: StyleValue<T>,
  transform: (output: T) => U,
): StyleValue<U> {
  if (typeof value !== 'object') return transform(value)
  if (isStyleMatch(value)) {
    const match = Object.fromEntries(
      Object.entries(value.match).map(([key, output]) => [key, transform(output)]),
    )
    return {
      property: value.property,
      match,
      default: transform(value.default),
      ...legendOf(value),
    }
  }
  if (isStyleSteps(value)) {
    return {
      property: value.property,
      steps: sortStops(value.steps).map(([threshold, output]) => [threshold, transform(output)]),
      default: transform(value.default),
      ...legendOf(value),
    }
  }
  if (isStyleInterpolate(value)) {
    return {
      property: value.property,
      interpolate: sortStops(value.interpolate).map(([input, output]) => [
        input,
        transform(output),
      ]),
      ...legendOf(value),
    }
  }
  return { zoom: sortStops(value.zoom).map(([zoom, output]) => [zoom, transform(output)]) }
}

/** La explicación para la leyenda de un valor calculado, si la tiene (para copiarla). */
function legendOf(value: { legend?: StyleValueLegend }): { legend?: StyleValueLegend } {
  return value.legend ? { legend: value.legend } : {}
}

/** Texto con el que se busca una categoría: así lo hace también `to-string` en MapLibre. */
export function categoryKey(value: unknown): string {
  return value === null || value === undefined ? '' : String(value)
}

function numberOf(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/**
 * Evalúa un valor del estilo para un elemento.
 *
 * @param value - Valor del estilo (fijo o calculado).
 * @param properties - Propiedades del elemento.
 * @param zoom - Zoom actual del mapa.
 * @returns El valor que le toca al elemento. Los colores se interpolan en
 *   RGB, así que en las rampas deben llegar ya resueltos (`#rrggbb` o `rgb()`).
 */
export function evaluateStyleValue<T extends Primitive>(
  value: StyleValue<T>,
  properties: FeatureProperties,
  zoom: number,
): T {
  if (typeof value !== 'object') return value
  if (isStyleMatch(value)) {
    return value.match[categoryKey(properties[value.property])] ?? value.default
  }
  if (isStyleSteps(value)) {
    const input = numberOf(properties[value.property])
    if (input === null) return value.default
    let output = value.default
    for (const [threshold, stepOutput] of sortStops(value.steps)) {
      if (input >= threshold) output = stepOutput
    }
    return output
  }
  if (isStyleInterpolate(value)) {
    return interpolateStops(value.interpolate, numberOf(properties[value.property]))
  }
  return interpolateStops(value.zoom, zoom)
}

/** Interpolación lineal entre paradas; sin entrada, el primer valor. */
function interpolateStops<T extends Primitive>(stops: [number, T][], input: number | null): T {
  const sorted = sortStops(stops)
  const first = sorted[0]
  if (!first) throw new Error('Una rampa del estilo necesita al menos una parada.')
  if (input === null || input <= first[0]) return first[1]
  for (let index = 1; index < sorted.length; index++) {
    const lower = sorted[index - 1]
    const upper = sorted[index]
    if (!lower || !upper || input > upper[0]) continue
    const ratio = (input - lower[0]) / (upper[0] - lower[0])
    return interpolateOutput(lower[1], upper[1], ratio)
  }
  return (sorted[sorted.length - 1] ?? first)[1]
}

function interpolateOutput<T extends Primitive>(from: T, to: T, ratio: number): T {
  if (typeof from === 'number' && typeof to === 'number') {
    return (from + (to - from) * ratio) as T
  }
  if (typeof from === 'string' && typeof to === 'string') {
    return (interpolateColor(from, to, ratio) ?? (ratio < 1 ? from : to)) as T
  }
  return from
}

/** Un color RGBA con componentes de 0 a 255 (y alfa de 0 a 1). */
interface Rgba {
  r: number
  g: number
  b: number
  a: number
}

const HEX_SHORT = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i
const HEX_LONG = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})?$/i
const RGB_FUNCTION =
  /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+)(%?))?\s*\)$/i
const HEX_BASE = 16

/**
 * Lee un color `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb()` o `rgba()`, que es lo
 * que devuelve el navegador al resolver cualquier color CSS.
 *
 * @returns El color, o `null` si no tiene una de esas formas.
 */
export function parseColor(color: string): Rgba | null {
  const text = color.trim()
  const short = HEX_SHORT.exec(text)
  if (short) {
    const [r, g, b] = short.slice(1).map((digit) => parseInt(digit + digit, HEX_BASE))
    return { r: r ?? 0, g: g ?? 0, b: b ?? 0, a: 1 }
  }
  const long = HEX_LONG.exec(text)
  if (long) {
    const [r, g, b] = long.slice(1, 4).map((pair) => parseInt(pair, HEX_BASE))
    const alpha = long[4] ? parseInt(long[4], HEX_BASE) / 255 : 1
    return { r: r ?? 0, g: g ?? 0, b: b ?? 0, a: alpha }
  }
  const rgb = RGB_FUNCTION.exec(text)
  if (!rgb) return null
  const alphaText = rgb[4]
  const alpha = alphaText === undefined ? 1 : Number(alphaText) / (rgb[5] === '%' ? 100 : 1)
  return { r: Number(rgb[1]), g: Number(rgb[2]), b: Number(rgb[3]), a: alpha }
}

/**
 * Color intermedio entre dos colores, en RGB.
 *
 * @returns El color como `rgb()` o `rgba()`, o `null` si alguno no se puede leer.
 */
export function interpolateColor(from: string, to: string, ratio: number): string | null {
  const start = parseColor(from)
  const end = parseColor(to)
  if (!start || !end) return null
  function mix(a: number, b: number): number {
    return a + (b - a) * ratio
  }
  const [r, g, b] = [mix(start.r, end.r), mix(start.g, end.g), mix(start.b, end.b)].map(Math.round)
  const alpha = mix(start.a, end.a)
  return alpha >= 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${alpha})`
}

/**
 * Si las propiedades de un elemento cumplen un filtro del estilo. Sigue las
 * mismas reglas que su traducción a MapLibre: las comparaciones `<`, `>`...
 * solo se cumplen con valores numéricos, y `==` compara sin convertir tipos.
 *
 * @param filter - Filtro del estilo.
 * @param properties - Propiedades del elemento.
 */
export function matchesFilter(filter: StyleFilter, properties: FeatureProperties): boolean {
  switch (filter[0]) {
    case 'all':
      return filter.slice(1).every((part) => matchesFilter(part as StyleFilter, properties))
    case 'any':
      return filter.slice(1).some((part) => matchesFilter(part as StyleFilter, properties))
    case '!':
      return !matchesFilter(filter[1], properties)
    // Como `has` en MapLibre: basta con que la propiedad exista, aunque valga `null`.
    case 'has':
      return Object.hasOwn(properties, filter[1])
    case '!has':
      return !Object.hasOwn(properties, filter[1])
    case 'in':
      return filter[2].includes(valueOf(properties, filter[1]))
    case '!in':
      return !filter[2].includes(valueOf(properties, filter[1]))
    case '==':
      return valueOf(properties, filter[1]) === filter[2]
    case '!=':
      return valueOf(properties, filter[1]) !== filter[2]
    default:
      return compare(filter[0], numberOf(properties[filter[1]]), filter[2])
  }
}

/** El valor de una propiedad; `null` si falta, como `get` en MapLibre. */
function valueOf(properties: FeatureProperties, property: string): StyleFilterValue {
  const value = properties[property]
  if (value === undefined) return null
  return value as StyleFilterValue
}

function compare(operator: '<' | '<=' | '>' | '>=', value: number | null, limit: number): boolean {
  if (value === null) return false
  if (operator === '<') return value < limit
  if (operator === '<=') return value <= limit
  if (operator === '>') return value > limit
  return value >= limit
}
