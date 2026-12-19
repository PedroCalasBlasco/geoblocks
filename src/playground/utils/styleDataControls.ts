import type { VectorFieldGrid, VectorFieldOptions } from '@/map/types/layers'
import { PARTICLE_SPEED_PROPERTY } from '@/map/layers/style/particles'
import { parseVectorField, vectorFieldSettings } from '@/map/utils/vectorField'
import type {
  LocalizedText,
  StyleControlField,
  StylePropertySummary,
  StyleValueMode,
} from '../types'
import {
  categoricalToken,
  initialZoomStops,
  isNumberZoomValue,
  isStopList,
  sequentialToken,
  type Stop,
} from './styleControls'

/**
 * Lógica de los modos de la vista "Estilos" que calculan un valor (color o
 * número) con el zoom o con una propiedad de los datos: detectar el modo de
 * un valor, pasar de uno a otro con valores iniciales razonables sacados de
 * los datos, y editar las categorías de un `match`.
 */

/** Un valor visual de un control: un color (texto) o un número. */
export type VisualValue = string | number

/** Un valor por categorías, como lo editan los controles. */
export interface MatchValue {
  property: string
  match: Record<string, VisualValue>
  default: VisualValue
  legend?: unknown
}

/** Un valor por clases (umbrales), como lo editan los controles. */
export interface StepsValue {
  property: string
  steps: Stop<VisualValue>[]
  default: VisualValue
  legend?: unknown
}

/** Un valor interpolado con una propiedad, como lo editan los controles. */
export interface InterpolateValue {
  property: string
  interpolate: Stop<VisualValue>[]
  legend?: unknown
}

/** Texto de cada modo en el selector. */
export const VALUE_MODE_LABELS: Record<StyleValueMode, LocalizedText> = {
  fixed: { es: 'Fijo', en: 'Fixed' },
  zoom: { es: 'Por zoom', en: 'By zoom' },
  match: { es: 'Por categorías', en: 'By category' },
  steps: { es: 'Por clases', en: 'By class' },
  interpolate: { es: 'Rampa continua', en: 'Continuous ramp' },
}

/** Categorías como máximo de un `match`: las de la paleta categórica, sin ciclar. */
export const MAX_CATEGORIES = 8

/** Cuantiles de los cortes iniciales de unas clases (cinco clases). */
const STEP_QUANTILES = [0.2, 0.4, 0.6, 0.8]

/** Rampa secuencial de las clases: la primera es el `default`, por debajo del primer corte. */
const STEP_COLOR_RAMP = [100, 250, 400, 550, 700]

/** Extremos secuenciales de una rampa continua de color. */
const INTERPOLATE_COLOR_RAMP = [200, 700]

/** Color del resto de categorías: neutro, para que no compita con las elegidas. */
const MATCH_DEFAULT_COLOR = '#9ca3af'

/** Fracciones del rango de un deslizador entre las que se reparten los números iniciales. */
const NUMBER_RAMP_RANGE = [0.15, 0.75] as const

/** Cifras significativas de los cortes iniciales (30, 120, 1.5...). */
const NICE_DIGITS = 2

const DATA_MODES: StyleValueMode[] = ['match', 'steps', 'interpolate']

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Resume las propiedades de unos elementos para ofrecerlas en los modos de datos. */
export function summarizeProperties(
  features: { properties?: Record<string, unknown> | null }[],
): StylePropertySummary[] {
  const seen = new Map<string, unknown[]>()
  for (const feature of features) {
    for (const [name, value] of Object.entries(feature.properties ?? {})) {
      if (value === null || value === undefined) continue
      const list = seen.get(name) ?? []
      list.push(value)
      seen.set(name, list)
    }
  }
  return [...seen].map(([name, values]) => summarize(name, values))
}

/**
 * Las propiedades de las que puede depender el color de las partículas de un
 * campo de vectores: la velocidad (`speed`) y cada banda de la rejilla, con
 * los valores de las celdas con dato (tras la dirección, el gradiente y el umbral).
 *
 * @param options - Las opciones de la capa, con la rejilla ya resuelta en `data`.
 * @returns El resumen de `speed` y de cada banda; nada si la rejilla no tiene datos.
 */
export function vectorFieldProperties(options: VectorFieldOptions): StylePropertySummary[] {
  // Un campo en el tiempo se resume con el instante que se ve.
  const data = options.data ?? options.times?.[options.current ?? 0]?.data
  const field = parseVectorField(data as VectorFieldGrid, vectorFieldSettings(options))
  const speeds = [...field.u].map((u, index) => Math.hypot(u, field.v[index] ?? NaN))
  const withData = speeds.flatMap((speed, index) => (Number.isNaN(speed) ? [] : [index]))
  if (withData.length === 0) return []
  const bands = Object.entries(field.bands).map(([name, values]) =>
    summarize(
      name,
      withData.map((index) => values[index] ?? NaN).filter((value) => !Number.isNaN(value)),
    ),
  )
  const speedSummary = summarize(
    PARTICLE_SPEED_PROPERTY,
    withData.map((index) => speeds[index] ?? 0),
  )
  return [speedSummary, ...bands]
}

function summarize(name: string, values: unknown[]): StylePropertySummary {
  const isNumeric = values.every((value) => typeof value === 'number')
  const numbers = isNumeric ? (values as number[]).slice().sort((a, b) => a - b) : []
  const distinct = [...new Set(values.map(String))]
  const categories = isNumeric
    ? [...new Set(numbers)].map(String)
    : distinct.sort((a, b) => a.localeCompare(b))
  return {
    name,
    isNumeric,
    categories: categories.length <= MAX_CATEGORIES ? categories : null,
    values: numbers,
  }
}

/** Indica si una propiedad sirve para un modo de datos. */
export function supportsMode(property: StylePropertySummary, mode: StyleValueMode): boolean {
  if (mode === 'match') return property.categories !== null
  if (mode === 'steps' || mode === 'interpolate') return property.isNumeric
  return false
}

/**
 * Modos que ofrece un control: los que fije el propio control o, si no, los
 * de su tipo. El zoom solo para números, y una opción de lista no se
 * interpola (no hay nada entre dos tramas).
 */
export function modesFor(field: StyleControlField): StyleValueMode[] {
  if (field.modes) return field.modes
  if (field.kind === 'range') return ['fixed', 'zoom', ...DATA_MODES]
  if (field.kind === 'color') return ['fixed', ...DATA_MODES]
  if (isListField(field)) return ['fixed', 'match', 'steps']
  return ['fixed']
}

/**
 * Indica si los valores del control salen de una lista (opciones o iconos):
 * se reparten en orden en categorías y clases y nunca se interpolan.
 */
function isListField(field: StyleControlField): boolean {
  return field.kind === 'choice' || field.kind === 'icon'
}

/** Indica si un valor es un literal válido para el control (color, número u opción). */
export function isVisualValue(value: unknown, field: StyleControlField): value is VisualValue {
  if (field.kind === 'range') return typeof value === 'number'
  // Un icono puede ser cualquier nombre o trazado, no solo los sugeridos.
  if (field.kind === 'icon') return typeof value === 'string'
  if (field.kind === 'choice') return field.options?.some((o) => o.value === value) ?? false
  return typeof value === 'string'
}

/**
 * `count` valores iniciales de una lista para categorías o clases: el primero
 * de la lista va al `default` y estos siguen desde el segundo, en orden.
 */
function choiceRamp(field: StyleControlField, count: number): string[] {
  const options = field.options ?? []
  return Array.from({ length: count }, (_, i) => options[(i + 1) % options.length]?.value ?? '')
}

function choiceDefault(field: StyleControlField): string {
  return field.options?.[0]?.value ?? ''
}

/** Indica si un valor es un `match` que editan los controles. */
export function isMatchValue(value: unknown, field: StyleControlField): value is MatchValue {
  return (
    isPlainObject(value) &&
    typeof value.property === 'string' &&
    isPlainObject(value.match) &&
    Object.values(value.match).every((v) => isVisualValue(v, field)) &&
    isVisualValue(value.default, field)
  )
}

/** Indica si un valor es unas clases (`steps`) que editan los controles. */
export function isStepsValue(value: unknown, field: StyleControlField): value is StepsValue {
  return (
    isPlainObject(value) &&
    typeof value.property === 'string' &&
    isStopList(value.steps, (v): v is VisualValue => isVisualValue(v, field)) &&
    isVisualValue(value.default, field)
  )
}

/** Indica si un valor es una rampa (`interpolate`) que editan los controles. */
export function isInterpolateValue(
  value: unknown,
  field: StyleControlField,
): value is InterpolateValue {
  return (
    isPlainObject(value) &&
    typeof value.property === 'string' &&
    isStopList(value.interpolate, (v): v is VisualValue => isVisualValue(v, field))
  )
}

/**
 * Modo de un valor. Sin valor o con un literal es `fixed`.
 *
 * @returns `null` si es una expresión que los controles no editan (se edita en el JSON).
 */
export function valueModeOf(value: unknown, field: StyleControlField): StyleValueMode | null {
  if (value === undefined || isVisualValue(value, field)) return 'fixed'
  if (field.kind === 'range' && isNumberZoomValue(value)) return 'zoom'
  if (isMatchValue(value, field)) return 'match'
  if (isStepsValue(value, field)) return 'steps'
  if (isInterpolateValue(value, field)) return 'interpolate'
  return null
}

/**
 * Valor fijo que representa a un valor de cualquier modo: el literal, el
 * `default` de categorías y clases o la primera parada de zoom y rampas.
 */
export function representativeValue(value: unknown, field: StyleControlField): unknown {
  if (isVisualValue(value, field)) return value
  if (isNumberZoomValue(value)) return value.zoom[0]?.[1]
  if (isMatchValue(value, field) || isStepsValue(value, field)) return value.default
  if (isInterpolateValue(value, field)) return value.interpolate[0]?.[1]
  return undefined
}

function propertyOf(value: unknown): string | undefined {
  return isPlainObject(value) && typeof value.property === 'string' ? value.property : undefined
}

/**
 * Valor de `field` en otro modo. Los modos de datos usan la propiedad que ya
 * tenía el valor si sirve (y entonces conservan su leyenda) o la primera que
 * sirva; sin ninguna, el valor no cambia.
 */
export function switchValueMode(
  mode: StyleValueMode,
  value: unknown,
  field: StyleControlField,
  properties: StylePropertySummary[],
): unknown {
  const fixed = representativeValue(value, field)
  if (mode === 'fixed') return fixed
  if (mode === 'zoom') {
    const { min = 0, max = 1 } = field
    return {
      zoom: initialZoomStops(typeof fixed === 'number' ? fixed : fallbackNumber(field), min, max),
    }
  }
  const current = propertyOf(value)
  const kept = properties.find((p) => p.name === current && supportsMode(p, mode))
  const property = kept ?? properties.find((p) => supportsMode(p, mode))
  if (!property) return value
  const next = initialDataValue(mode, property, field)
  const legend = isPlainObject(value) ? value.legend : undefined
  return kept && legend !== undefined ? { ...next, legend } : next
}

/** Valor del mismo modo de datos con otra propiedad, con valores iniciales nuevos. */
export function changeDataProperty(
  value: unknown,
  name: string,
  field: StyleControlField,
  properties: StylePropertySummary[],
): unknown {
  const mode = valueModeOf(value, field)
  const property = properties.find((p) => p.name === name)
  if (!mode || !property || !supportsMode(property, mode)) return value
  return initialDataValue(mode, property, field)
}

/** Valor inicial de un modo de datos para una propiedad. */
export function initialDataValue(
  mode: StyleValueMode,
  property: StylePropertySummary,
  field: StyleControlField,
): MatchValue | StepsValue | InterpolateValue | undefined {
  if (mode === 'match') return initialMatch(property, field)
  if (mode === 'steps') return initialSteps(property, field)
  if (mode === 'interpolate') return initialInterpolate(property, field)
  return undefined
}

function initialMatch(property: StylePropertySummary, field: StyleControlField): MatchValue {
  const categories = property.categories ?? []
  return {
    property: property.name,
    match: Object.fromEntries(
      categories.map((category, i) => [category, matchValues(field, categories.length)[i] ?? 0]),
    ),
    default: matchDefault(field),
  }
}

function matchValues(field: StyleControlField, count: number): VisualValue[] {
  if (field.kind === 'color')
    return Array.from({ length: count }, (_, i) => categoricalToken(i + 1))
  if (isListField(field)) return choiceRamp(field, count)
  return numberRamp(field, count)
}

function matchDefault(field: StyleControlField): VisualValue {
  if (field.kind === 'color') return MATCH_DEFAULT_COLOR
  if (isListField(field)) return choiceDefault(field)
  return fallbackNumber(field)
}

function initialSteps(property: StylePropertySummary, field: StyleControlField): StepsValue {
  const breaks = quantileBreaks(property.values)
  // Uno más que cortes: el primero es el `default`, por debajo del primer corte.
  const values = stepValues(field, breaks.length + 1)
  return {
    property: property.name,
    steps: breaks.map((threshold, i) => [threshold, values[i + 1] ?? 0]),
    default: values[0] ?? 0,
  }
}

function stepValues(field: StyleControlField, count: number): VisualValue[] {
  if (field.kind === 'color') {
    return STEP_COLOR_RAMP.slice(STEP_COLOR_RAMP.length - count).map(sequentialToken)
  }
  if (isListField(field)) return [choiceDefault(field), ...choiceRamp(field, count - 1)]
  return numberRamp(field, count)
}

function initialInterpolate(
  property: StylePropertySummary,
  field: StyleControlField,
): InterpolateValue {
  const min = property.values[0] ?? 0
  const lastValue = property.values[property.values.length - 1] ?? min
  // Una rampa necesita dos claves distintas, aunque todos los datos valgan lo mismo.
  const max = lastValue > min ? lastValue : min + 1
  const [low, high] =
    field.kind === 'color' ? INTERPOLATE_COLOR_RAMP.map(sequentialToken) : numberRamp(field, 2)
  return {
    property: property.name,
    interpolate: [
      [min, low ?? 0],
      [max, high ?? 0],
    ],
  }
}

/** Cortes por cuantiles, redondeados y sin repetir; al menos uno. */
export function quantileBreaks(values: number[]): number[] {
  if (values.length === 0) return [0]
  const breaks = STEP_QUANTILES.map((q) =>
    roundNice(values[Math.min(values.length - 1, Math.floor(q * values.length))] ?? 0),
  )
  const unique = [...new Set(breaks)].sort((a, b) => a - b)
  return unique.length > 0 ? unique : [0]
}

/** Redondea a `NICE_DIGITS` cifras significativas, sin restos de coma flotante. */
export function roundNice(value: number): number {
  return value === 0 ? 0 : Number(value.toPrecision(NICE_DIGITS))
}

/**
 * `count` números repartidos de forma uniforme dentro del rango del
 * deslizador (del 15 % al 75 %), redondeados a su paso.
 */
export function numberRamp(field: StyleControlField, count: number): number[] {
  const { min = 0, max = 1, step = 1 } = field
  const [from, to] = NUMBER_RAMP_RANGE
  const low = min + (max - min) * from
  const high = min + (max - min) * to
  return Array.from({ length: count }, (_, i) => {
    const raw = count === 1 ? low : low + ((high - low) * i) / (count - 1)
    return Number((Math.round(raw / step) * step).toPrecision(12))
  })
}

function fallbackNumber(field: StyleControlField): number {
  return typeof field.fallback === 'number' ? field.fallback : (field.min ?? 0)
}

/** Copia de un `match` con el valor de una categoría cambiado o añadido. */
export function setCategoryValue(value: MatchValue, category: string, v: VisualValue): MatchValue {
  return { ...value, match: { ...value.match, [category]: v } }
}

/** Copia de un `match` sin una categoría (sus elementos pasan al `default`). */
export function removeCategory(value: MatchValue, category: string): MatchValue {
  const { [category]: _removed, ...match } = value.match
  return { ...value, match }
}

/**
 * Valor para una categoría nueva: el primer color categórico que no se usa
 * (o el `default` si ya están todos) o, en números y opciones, el de la
 * última categoría.
 */
export function nextCategoryValue(value: MatchValue, field: StyleControlField): VisualValue {
  const used = Object.values(value.match)
  if (field.kind !== 'color') return used[used.length - 1] ?? value.default
  for (let n = 1; n <= MAX_CATEGORIES; n++) {
    const token = categoricalToken(n)
    if (!used.includes(token)) return token
  }
  return value.default
}

/**
 * Tamaños de grupo de ejemplo para `point_count`: los grupos no existen hasta
 * que el motor agrupa, así que las clases iniciales salen de estos.
 */
const POINT_COUNT_SAMPLE = [2, 5, 10, 25, 50, 100, 250, 500, 1000]

/** Una operación de un resumen de grupo y la propiedad numérica que resume. */
export type AggregateEntry = ['sum' | 'max' | 'min', string]

function isAggregateEntry(value: unknown): value is AggregateEntry {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    ['sum', 'max', 'min'].includes(value[0]) &&
    typeof value[1] === 'string'
  )
}

/** Los resúmenes válidos de `cluster.aggregate`, por nombre. */
export function aggregateEntries(value: unknown): [string, AggregateEntry][] {
  if (!isPlainObject(value)) return []
  return Object.entries(value).filter((entry): entry is [string, AggregateEntry] =>
    isAggregateEntry(entry[1]),
  )
}

/**
 * Propiedades de los grupos de puntos, para el tamaño y el color de los
 * grupos: `point_count` y cada resumen de `aggregate`, con valores de ejemplo
 * sacados de la propiedad que resume (en la suma, acumulados).
 */
export function clusterProperties(
  aggregate: unknown,
  features: StylePropertySummary[],
): StylePropertySummary[] {
  const count: StylePropertySummary = {
    name: 'point_count',
    isNumeric: true,
    categories: null,
    values: POINT_COUNT_SAMPLE,
  }
  const summaries = aggregateEntries(aggregate).map(([name, [operation, source]]) => {
    const values = features.find((p) => p.name === source)?.values ?? []
    const sample = operation === 'sum' ? cumulativeSums(values) : values
    return summarize(name, sample)
  })
  return [count, ...summaries]
}

function cumulativeSums(values: number[]): number[] {
  let total = 0
  return values.map((value) => (total += value))
}

/** Nombre libre para un resumen nuevo: `resumen1`, `resumen2`... */
export function nextAggregateName(aggregate: unknown): string {
  const used = new Set(aggregateEntries(aggregate).map(([name]) => name))
  let n = 1
  while (used.has(`resumen${n}`)) n++
  return `resumen${n}`
}

/** Un anillo de grupo (`cluster.donut`), como lo editan los controles. */
export interface DonutValue {
  property: string
  colors: Record<string, string>
  default?: string
  width?: number
  legend?: unknown
}

/** Color del resto de puntos de un anillo, el de la librería. */
const DONUT_DEFAULT_COLOR = '#888888'

/**
 * Un anillo como un `match` de colores, para editarlo con el mismo control
 * que las categorías.
 *
 * @returns `null` si no es un anillo que editen los controles.
 */
export function donutAsMatch(value: unknown): MatchValue | null {
  if (!isPlainObject(value) || typeof value.property !== 'string') return null
  const { colors } = value
  if (!isPlainObject(colors) || !Object.values(colors).every((c) => typeof c === 'string')) {
    return null
  }
  return {
    property: value.property,
    match: colors as Record<string, string>,
    default: typeof value.default === 'string' ? value.default : DONUT_DEFAULT_COLOR,
    ...(value.legend !== undefined ? { legend: value.legend } : {}),
  }
}

/** El anillo que resulta de editar su `match`, conservando su grosor. */
export function matchAsDonut(match: MatchValue, previous: unknown): DonutValue {
  const width =
    isPlainObject(previous) && typeof previous.width === 'number' ? previous.width : undefined
  return {
    property: match.property,
    colors: Object.fromEntries(Object.entries(match.match).map(([k, v]) => [k, String(v)])),
    ...(match.default !== DONUT_DEFAULT_COLOR ? { default: String(match.default) } : {}),
    ...(width !== undefined ? { width } : {}),
    ...(match.legend !== undefined ? { legend: match.legend } : {}),
  }
}

/** Anillo inicial: la primera propiedad por categorías, con la paleta categórica. */
export function initialDonut(properties: StylePropertySummary[]): DonutValue | undefined {
  const property = properties.find((p) => supportsMode(p, 'match'))
  if (!property) return undefined
  const categories = property.categories ?? []
  return {
    property: property.name,
    colors: Object.fromEntries(categories.map((c, i) => [c, categoricalToken(i + 1)])),
  }
}
