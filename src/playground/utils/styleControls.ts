import type { LayerStyle } from '@/map/types/style'
import { LAYER_STYLE_DEFAULTS } from '@/map/layers/style/resolve'
import type { StyleControlOption, StyleControlSection } from '../types'

/**
 * Controles de formulario de la vista "Estilos" para los presets básicos:
 * colores, radios, grosores, opacidades y trazos. Editan el mismo objeto que
 * el editor JSON, así que los dos se mantienen sincronizados.
 */

/** Colores del tema que ofrece el selector, además de uno libre. */
export const THEME_COLOR_OPTIONS: StyleControlOption<string>[] = [
  { label: 'Primario del tema', value: 'var(--gb-color-primary)' },
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({
    label: `Categórico ${n}`,
    value: `var(--gb-data-cat-${n})`,
  })),
]

/** Patrones de trazo discontinuo; `undefined` es la línea continua. */
export const DASH_OPTIONS: StyleControlOption<number[] | undefined>[] = [
  { label: 'Continua', value: undefined },
  { label: 'Guiones', value: [6, 3] },
  { label: 'Guiones cortos', value: [4, 2] },
  { label: 'Puntos', value: [1, 3] },
  { label: 'Guion y punto', value: [8, 3, 1, 3] },
]

const OPACITY = { min: 0, max: 1, step: 0.05 } as const

export const STYLE_CONTROL_SECTIONS: StyleControlSection[] = [
  {
    id: 'general',
    title: 'General',
    fields: [{ path: ['color'], label: 'Color común', kind: 'color' }],
  },
  {
    id: 'point',
    title: 'Puntos',
    fields: [
      { path: ['point', 'color'], label: 'Color', kind: 'color' },
      {
        path: ['point', 'radius'],
        label: 'Radio (px)',
        kind: 'range',
        min: 1,
        max: 20,
        step: 0.5,
        fallback: LAYER_STYLE_DEFAULTS.pointRadius,
      },
      {
        path: ['point', 'opacity'],
        label: 'Opacidad',
        kind: 'range',
        ...OPACITY,
        fallback: LAYER_STYLE_DEFAULTS.pointOpacity,
      },
      {
        path: ['point', 'stroke', 'color'],
        label: 'Color del borde',
        kind: 'color',
        fallback: LAYER_STYLE_DEFAULTS.pointStrokeColor,
      },
      {
        path: ['point', 'stroke', 'width'],
        label: 'Grosor del borde (px)',
        kind: 'range',
        min: 0,
        max: 6,
        step: 0.5,
        fallback: LAYER_STYLE_DEFAULTS.pointStrokeWidth,
      },
    ],
  },
  {
    id: 'line',
    title: 'Líneas',
    fields: [
      { path: ['line', 'color'], label: 'Color', kind: 'color' },
      {
        path: ['line', 'width'],
        label: 'Grosor (px)',
        kind: 'range',
        min: 0.5,
        max: 12,
        step: 0.5,
        fallback: LAYER_STYLE_DEFAULTS.lineWidth,
      },
      {
        path: ['line', 'opacity'],
        label: 'Opacidad',
        kind: 'range',
        ...OPACITY,
        fallback: LAYER_STYLE_DEFAULTS.opacity,
      },
      { path: ['line', 'dash'], label: 'Trazo', kind: 'dash' },
    ],
  },
  {
    id: 'polygon',
    title: 'Polígonos',
    fields: [
      { path: ['polygon', 'fill'], label: 'Relleno', kind: 'color' },
      {
        path: ['polygon', 'fillOpacity'],
        label: 'Opacidad del relleno',
        kind: 'range',
        ...OPACITY,
        fallback: LAYER_STYLE_DEFAULTS.fillOpacity,
      },
      { path: ['polygon', 'stroke', 'color'], label: 'Color del borde', kind: 'color' },
      {
        path: ['polygon', 'stroke', 'width'],
        label: 'Grosor del borde (px)',
        kind: 'range',
        min: 0,
        max: 8,
        step: 0.5,
        fallback: LAYER_STYLE_DEFAULTS.polygonStrokeWidth,
      },
      { path: ['polygon', 'stroke', 'dash'], label: 'Trazo del borde', kind: 'dash' },
    ],
  },
]

const HEX_COLOR = /^#[0-9a-f]{6}$/i

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Lee la propiedad de `style` en `path`.
 *
 * @returns El valor, o `undefined` si falta algún tramo de la ruta.
 */
export function getStyleValue(style: LayerStyle, path: readonly string[]): unknown {
  let current: unknown = style
  for (const key of path) {
    if (!isPlainObject(current)) return undefined
    current = current[key]
  }
  return current
}

/**
 * Devuelve una copia de `style` con `value` en `path`, sin tocar el original.
 * Con `undefined` quita la propiedad y los objetos que se queden vacíos, para
 * que el JSON no acumule `{}` al volver a los valores por defecto.
 */
export function setStyleValue(
  style: LayerStyle,
  path: readonly string[],
  value: unknown,
): LayerStyle {
  return setIn(style, path, value) ?? {}
}

function setIn(
  target: unknown,
  path: readonly string[],
  value: unknown,
): Record<string, unknown> | undefined {
  const [key, ...rest] = path
  const copy: Record<string, unknown> = isPlainObject(target) ? { ...target } : {}
  if (key === undefined) return copy
  const next = rest.length === 0 ? value : setIn(copy[key], rest, value)
  if (next === undefined) delete copy[key]
  else copy[key] = next
  return Object.keys(copy).length === 0 ? undefined : copy
}

/**
 * Indica si un valor es una expresión (`get`, `match`, `zoom`...) en vez de
 * un literal: los controles no la editan y remiten al JSON.
 */
export function isStyleExpression(value: unknown): boolean {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Indica si un color es un hex de 6 cifras, el único que entiende `<input type="color">`. */
export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR.test(value)
}

/** Índice de `dash` en `DASH_OPTIONS`, o -1 si es un patrón que no está en la lista. */
export function dashOptionIndex(dash: unknown): number {
  const key = JSON.stringify(dash)
  return DASH_OPTIONS.findIndex((option) => JSON.stringify(option.value) === key)
}

/** Una parada `[zoom, valor]` de un valor que cambia con el zoom. */
export type ZoomStop = [number, number]

/** Zoom máximo que ofrecen las paradas (el de las teselas habituales). */
export const MAX_STOP_ZOOM = 22

/** Paradas con que empieza un valor al pasar de fijo a "por zoom". */
const INITIAL_STOP_ZOOMS = [6, 12] as const

/** Distancia en zoom de una parada nueva respecto a la última. */
const NEW_STOP_ZOOM_GAP = 2

/**
 * Indica si un valor es numérico por zoom (`{ zoom: [[z, n], ...] }`), el
 * único tipo de expresión que editan los controles.
 */
export function isNumberZoomValue(value: unknown): value is { zoom: ZoomStop[] } {
  if (!isPlainObject(value) || Object.keys(value).length !== 1) return false
  const stops = value.zoom
  return (
    Array.isArray(stops) &&
    stops.length > 0 &&
    stops.every(
      (stop) =>
        Array.isArray(stop) &&
        stop.length === 2 &&
        typeof stop[0] === 'number' &&
        typeof stop[1] === 'number',
    )
  )
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/**
 * Paradas iniciales a partir de un valor fijo: el valor en zoom 6 y el doble
 * en zoom 12 (o la mitad del rango si el valor es 0), dentro de los límites.
 */
export function initialZoomStops(fixed: number, min: number, max: number): ZoomStop[] {
  const [near, far] = INITIAL_STOP_ZOOMS
  const grown = fixed === 0 ? (min + max) / 2 : fixed * 2
  return [
    [near, clamp(fixed, min, max)],
    [far, clamp(grown, min, max)],
  ]
}

/** Copia de las paradas ordenada por zoom, como piden los dos motores. */
function sortStops(stops: ZoomStop[]): ZoomStop[] {
  return [...stops].sort(([a], [b]) => a - b)
}

/**
 * Cambia la parada `index`. Un zoom que ya usa otra parada se ignora: MapLibre
 * exige paradas estrictamente crecientes.
 */
export function updateZoomStop(stops: ZoomStop[], index: number, stop: ZoomStop): ZoomStop[] {
  const clash = stops.some(([zoom], i) => i !== index && zoom === stop[0])
  if (clash || index < 0 || index >= stops.length) return stops
  return sortStops(stops.map((current, i) => (i === index ? stop : current)))
}

/**
 * Añade una parada detrás de la última, con su mismo valor.
 *
 * @returns Las mismas paradas si la última ya está en `MAX_STOP_ZOOM`.
 */
export function addZoomStop(stops: ZoomStop[]): ZoomStop[] {
  const last = stops[stops.length - 1]
  if (!last) return [[INITIAL_STOP_ZOOMS[0], 0]]
  if (last[0] >= MAX_STOP_ZOOM) return stops
  return [...stops, [Math.min(last[0] + NEW_STOP_ZOOM_GAP, MAX_STOP_ZOOM), last[1]]]
}

/** Quita la parada `index`, siempre que queden al menos dos. */
export function removeZoomStop(stops: ZoomStop[], index: number): ZoomStop[] {
  if (stops.length <= 2) return stops
  return stops.filter((_, i) => i !== index)
}
