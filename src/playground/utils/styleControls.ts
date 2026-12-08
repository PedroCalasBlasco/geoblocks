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
