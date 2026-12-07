import type {
  ColorValue,
  LayerStyle,
  NumberValue,
  StyleFilter,
  StyleValue,
  SymbolStyle,
} from '@/map/types/style'
import { mapStyleValue, usesZoom } from '@/map/utils/styleExpressions'

/**
 * Resolución común de un `LayerStyle`, antes de traducirlo a un motor: rellena
 * los valores por defecto, mezcla cada regla con el estilo de la capa y
 * resuelve los colores (tokens del tema incluidos). Toda decisión que deba
 * verse igual en Leaflet y en MapLibre se toma aquí, no en un motor.
 */

/** Color de las capas sin color propio: el primario del tema. */
export const DEFAULT_LAYER_COLOR = 'var(--gb-color-primary, #2563eb)'

/** Valores por defecto del estilo, los mismos en los dos motores. */
export const LAYER_STYLE_DEFAULTS = {
  pointRadius: 5,
  pointOpacity: 1,
  pointStrokeColor: '#ffffff',
  pointStrokeWidth: 0,
  lineWidth: 2,
  lineCap: 'round',
  lineJoin: 'round',
  fillOpacity: 0.35,
  polygonStrokeWidth: 2,
  opacity: 1,
} as const

/** Puntos, con todo resuelto. */
export interface ResolvedPointStyle {
  radius: NumberValue
  color: ColorValue
  opacity: NumberValue
  strokeColor: ColorValue
  strokeWidth: NumberValue
  strokeOpacity: NumberValue
}

/** Líneas, con todo resuelto. */
export interface ResolvedLineStyle {
  color: ColorValue
  width: NumberValue
  opacity: NumberValue
  /** Patrón de discontinuidad, o `null` si es continua. */
  dash: number[] | null
  cap: 'butt' | 'round' | 'square'
  join: 'miter' | 'round' | 'bevel'
}

/** Polígonos, con todo resuelto. */
export interface ResolvedPolygonStyle {
  fill: ColorValue
  fillOpacity: NumberValue
  strokeColor: ColorValue
  strokeWidth: NumberValue
  strokeOpacity: NumberValue
  /** Patrón de discontinuidad del borde, o `null` si es continuo. */
  strokeDash: number[] | null
}

/** Cómo se pinta cada geometría, con todo resuelto. */
export interface ResolvedSymbolizer {
  point: ResolvedPointStyle
  line: ResolvedLineStyle
  polygon: ResolvedPolygonStyle
}

/** Una regla, ya mezclada con el estilo de la capa. */
export interface ResolvedRule {
  label: string
  filter: StyleFilter
  symbolizer: ResolvedSymbolizer
}

/** Un `LayerStyle` listo para traducir a un motor. */
export interface ResolvedLayerStyle {
  /** Reglas en orden: un elemento usa la primera que cumple. */
  rules: ResolvedRule[]
  /** Estilo de los elementos que no cumplen ninguna regla. */
  base: ResolvedSymbolizer
  /** Si algún valor cambia con el zoom (Leaflet tiene que repintar al hacer zoom). */
  usesZoom: boolean
}

/** Convierte un color CSS (también `var(--gb-*)`) en uno que entiendan los motores. */
export type ColorResolver = (color: string) => string

/**
 * Resuelve el estilo de una capa.
 *
 * @param style - Estilo de la capa; sin él, el estilo por defecto.
 * @param resolveColor - Cómo convertir los colores CSS para el tema del mapa.
 * @returns El estilo resuelto, igual para los dos motores.
 */
export function resolveLayerStyle(
  style: LayerStyle | undefined,
  resolveColor: ColorResolver,
): ResolvedLayerStyle {
  const base = style ?? {}
  const rules = (base.rules ?? []).map((rule) => ({
    label: rule.label,
    filter: rule.filter,
    symbolizer: resolveSymbolizer(mergeSymbolStyle(base, rule.style), resolveColor),
  }))
  const resolvedBase = resolveSymbolizer(base, resolveColor)
  const symbolizers = [resolvedBase, ...rules.map((rule) => rule.symbolizer)]
  return { rules, base: resolvedBase, usesZoom: symbolizers.some(symbolizerUsesZoom) }
}

/**
 * Mezcla una regla sobre el estilo de la capa: la regla gana en lo que indica.
 * Si la regla cambia el color común, los colores propios de cada geometría de
 * la capa dejan de aplicarse (si no, una regla `{ color }` no cambiaría nada
 * en una capa con `point.color`); los bordes conservan el suyo.
 */
export function mergeSymbolStyle(base: SymbolStyle, patch: SymbolStyle): SymbolStyle {
  const hasOwnColor = patch.color !== undefined
  const point = { ...base.point, ...(hasOwnColor ? { color: undefined } : {}), ...patch.point }
  const line = { ...base.line, ...(hasOwnColor ? { color: undefined } : {}), ...patch.line }
  const polygon = { ...base.polygon, ...(hasOwnColor ? { fill: undefined } : {}), ...patch.polygon }
  return {
    color: patch.color ?? base.color,
    point: { ...point, stroke: { ...base.point?.stroke, ...patch.point?.stroke } },
    line,
    polygon: { ...polygon, stroke: { ...base.polygon?.stroke, ...patch.polygon?.stroke } },
  }
}

function resolveSymbolizer(style: SymbolStyle, resolveColor: ColorResolver): ResolvedSymbolizer {
  function color(value: ColorValue): ColorValue {
    return mapStyleValue(value, resolveColor)
  }
  function number(value: NumberValue): NumberValue {
    return mapStyleValue(value, (output) => output)
  }
  const common = style.color ?? DEFAULT_LAYER_COLOR
  const { point = {}, line = {}, polygon = {} } = style
  const fill = polygon.fill ?? common
  return {
    point: {
      radius: number(point.radius ?? LAYER_STYLE_DEFAULTS.pointRadius),
      color: color(point.color ?? common),
      opacity: number(point.opacity ?? LAYER_STYLE_DEFAULTS.pointOpacity),
      strokeColor: color(point.stroke?.color ?? LAYER_STYLE_DEFAULTS.pointStrokeColor),
      strokeWidth: number(point.stroke?.width ?? LAYER_STYLE_DEFAULTS.pointStrokeWidth),
      strokeOpacity: number(point.stroke?.opacity ?? LAYER_STYLE_DEFAULTS.opacity),
    },
    line: {
      color: color(line.color ?? common),
      width: number(line.width ?? LAYER_STYLE_DEFAULTS.lineWidth),
      opacity: number(line.opacity ?? LAYER_STYLE_DEFAULTS.opacity),
      dash: line.dash?.length ? line.dash : null,
      cap: line.cap ?? LAYER_STYLE_DEFAULTS.lineCap,
      join: line.join ?? LAYER_STYLE_DEFAULTS.lineJoin,
    },
    polygon: {
      fill: color(fill),
      fillOpacity: number(polygon.fillOpacity ?? LAYER_STYLE_DEFAULTS.fillOpacity),
      strokeColor: color(polygon.stroke?.color ?? fill),
      strokeWidth: number(polygon.stroke?.width ?? LAYER_STYLE_DEFAULTS.polygonStrokeWidth),
      strokeOpacity: number(polygon.stroke?.opacity ?? LAYER_STYLE_DEFAULTS.opacity),
      strokeDash: polygon.stroke?.dash?.length ? polygon.stroke.dash : null,
    },
  }
}

function symbolizerUsesZoom(symbolizer: ResolvedSymbolizer): boolean {
  const values: (ColorValue | NumberValue | number[] | string | null)[] = [
    ...Object.values(symbolizer.point),
    ...Object.values(symbolizer.line),
    ...Object.values(symbolizer.polygon),
  ]
  return values.some(
    (value) =>
      typeof value === 'object' &&
      value !== null &&
      !Array.isArray(value) &&
      usesZoom(value as StyleValue<number | string>),
  )
}
