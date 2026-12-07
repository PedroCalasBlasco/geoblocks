import type {
  ColorValue,
  LayerStyle,
  MarkerAnchor,
  NumberValue,
  PointStyle,
  PointSymbolType,
  StyleFilter,
  StyleValue,
  SymbolStyle,
} from '@/map/types/style'
import { keepIconPath, type MarkerSymbolShape } from '@/map/utils/markerSymbol'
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
  pointType: 'circle',
  markerShape: 'pin',
  markerSize: 28,
  iconSize: 24,
  markerStrokeWidth: 1.5,
  iconColor: '#ffffff',
  rotation: 0,
  lineWidth: 2,
  lineCap: 'round',
  lineJoin: 'round',
  fillOpacity: 0.35,
  polygonStrokeWidth: 2,
  opacity: 1,
} as const

/** Aspecto del marcador seleccionado en los dos motores: más grande, con borde blanco y el brillo de `selectionColor`. */
export const SELECTED_MARKER = {
  /** Píxeles que crece el ancho del marcador. */
  grow: 4,
  strokeColor: '#ffffff',
  strokeWidth: 2,
} as const

/** Puntos, con todo resuelto. */
export interface ResolvedPointStyle {
  type: PointSymbolType
  radius: NumberValue
  color: ColorValue
  opacity: NumberValue
  strokeColor: ColorValue
  strokeWidth: NumberValue
  strokeOpacity: NumberValue
  /** Forma del marcador; `'none'` con `type: 'icon'`. */
  shape: MarkerSymbolShape
  size: NumberValue
  /** Trazado SVG del icono, fijo o por dato; `''` sin icono. */
  icon: StyleValue<string>
  iconColor: ColorValue
  rotation: NumberValue
  anchor: MarkerAnchor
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
  /** Color del brillo de los marcadores seleccionados: el primario del tema. */
  selectionColor: string
}

/** Convierte un color CSS (también `var(--gb-*)`) en uno que entiendan los motores. */
export type ColorResolver = (color: string) => string

/** Convierte el icono de un estilo (trazado o nombre) en un trazado SVG, o `''` si no puede. */
export type IconPathResolver = (icon: string) => string

/**
 * Resuelve el estilo de una capa.
 *
 * @param style - Estilo de la capa; sin él, el estilo por defecto.
 * @param resolveColor - Cómo convertir los colores CSS para el tema del mapa.
 * @param resolveIcon - Cómo convertir los iconos en trazados. @default Solo los trazados
 * @returns El estilo resuelto, igual para los dos motores.
 * @throws Si un marcador o un icono tiene colores o borde que dependen del zoom.
 */
export function resolveLayerStyle(
  style: LayerStyle | undefined,
  resolveColor: ColorResolver,
  resolveIcon: IconPathResolver = keepIconPath,
): ResolvedLayerStyle {
  const base = style ?? {}
  const resolvers = { color: resolveColor, icon: resolveIcon }
  const rules = (base.rules ?? []).map((rule) => ({
    label: rule.label,
    filter: rule.filter,
    symbolizer: resolveSymbolizer(mergeSymbolStyle(base, rule.style), resolvers),
  }))
  const resolvedBase = resolveSymbolizer(base, resolvers)
  const symbolizers = [resolvedBase, ...rules.map((rule) => rule.symbolizer)]
  return {
    rules,
    base: resolvedBase,
    usesZoom: symbolizers.some(symbolizerUsesZoom),
    selectionColor: resolveColor(DEFAULT_LAYER_COLOR),
  }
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

/** Cómo se convierten los colores y los iconos del estilo. */
interface StyleResolvers {
  color: ColorResolver
  icon: IconPathResolver
}

function color(value: ColorValue, resolvers: StyleResolvers): ColorValue {
  return mapStyleValue(value, resolvers.color)
}

function number(value: NumberValue): NumberValue {
  return mapStyleValue(value, (output) => output)
}

function resolveSymbolizer(style: SymbolStyle, resolvers: StyleResolvers): ResolvedSymbolizer {
  const common = style.color ?? DEFAULT_LAYER_COLOR
  const { line = {}, polygon = {} } = style
  const fill = polygon.fill ?? common
  return {
    point: resolvePoint(style.point ?? {}, common, resolvers),
    line: {
      color: color(line.color ?? common, resolvers),
      width: number(line.width ?? LAYER_STYLE_DEFAULTS.lineWidth),
      opacity: number(line.opacity ?? LAYER_STYLE_DEFAULTS.opacity),
      dash: line.dash?.length ? line.dash : null,
      cap: line.cap ?? LAYER_STYLE_DEFAULTS.lineCap,
      join: line.join ?? LAYER_STYLE_DEFAULTS.lineJoin,
    },
    polygon: {
      fill: color(fill, resolvers),
      fillOpacity: number(polygon.fillOpacity ?? LAYER_STYLE_DEFAULTS.fillOpacity),
      strokeColor: color(polygon.stroke?.color ?? fill, resolvers),
      strokeWidth: number(polygon.stroke?.width ?? LAYER_STYLE_DEFAULTS.polygonStrokeWidth),
      strokeOpacity: number(polygon.stroke?.opacity ?? LAYER_STYLE_DEFAULTS.opacity),
      strokeDash: polygon.stroke?.dash?.length ? polygon.stroke.dash : null,
    },
  }
}

function resolvePoint(
  point: PointStyle,
  common: ColorValue,
  resolvers: StyleResolvers,
): ResolvedPointStyle {
  const type = point.type ?? LAYER_STYLE_DEFAULTS.pointType
  const isMarker = type === 'marker'
  const shape = isMarker ? (point.shape ?? LAYER_STYLE_DEFAULTS.markerShape) : 'none'
  const resolved: ResolvedPointStyle = {
    type,
    radius: number(point.radius ?? LAYER_STYLE_DEFAULTS.pointRadius),
    color: color(point.color ?? common, resolvers),
    opacity: number(point.opacity ?? LAYER_STYLE_DEFAULTS.pointOpacity),
    strokeColor: color(point.stroke?.color ?? LAYER_STYLE_DEFAULTS.pointStrokeColor, resolvers),
    strokeWidth: number(
      point.stroke?.width ??
        (isMarker ? LAYER_STYLE_DEFAULTS.markerStrokeWidth : LAYER_STYLE_DEFAULTS.pointStrokeWidth),
    ),
    strokeOpacity: number(point.stroke?.opacity ?? LAYER_STYLE_DEFAULTS.opacity),
    shape,
    size: number(
      point.size ?? (isMarker ? LAYER_STYLE_DEFAULTS.markerSize : LAYER_STYLE_DEFAULTS.iconSize),
    ),
    icon: mapStyleValue(point.icon ?? '', resolvers.icon),
    iconColor: color(point.iconColor ?? LAYER_STYLE_DEFAULTS.iconColor, resolvers),
    rotation: number(point.rotation ?? LAYER_STYLE_DEFAULTS.rotation),
    anchor: point.anchor ?? (shape === 'pin' ? 'bottom' : 'center'),
  }
  if (type !== 'circle') assertImageValuesWithoutZoom(resolved)
  return resolved
}

/**
 * MapLibre compone cada marcador como una imagen, con su id calculado a partir
 * de los colores y el borde; el zoom solo puede ir en el primer nivel de una
 * propiedad, así que esos valores no pueden depender de él (en ningún motor,
 * para que el mismo estilo valga en los dos).
 */
function assertImageValuesWithoutZoom(point: ResolvedPointStyle): void {
  const values: StyleValue<string | number>[] = [
    point.color,
    point.strokeColor,
    point.strokeWidth,
    point.iconColor,
  ]
  if (values.some((value) => typeof value === 'object' && usesZoom(value))) {
    throw new Error(
      'En los marcadores y los iconos, los colores y el borde no pueden depender del zoom: ' +
        'solo el tamaño, el giro y la opacidad.',
    )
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
