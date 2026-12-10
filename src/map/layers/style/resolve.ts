import type {
  ColorValue,
  FeatureStates,
  FeatureStateStyle,
  LabelPosition,
  LabelStyle,
  LayerStyle,
  LineGradientStop,
  LineStyle,
  MarkerAnchor,
  PolygonStyle,
  NumberValue,
  PointStyle,
  PointSymbolType,
  StyleFilter,
  StyleValue,
  SymbolStyle,
} from '@/map/types/style'
import { parseLabelTemplate, type LabelTextPart } from '@/map/utils/labelText'
import { keepIconPath, PIN_HEIGHT, type MarkerSymbolShape } from '@/map/utils/markerSymbol'
import { mapStyleValue, usesZoom } from '@/map/utils/styleExpressions'
import { resolveCluster, type ResolvedCluster } from './cluster'
import { resolveHeatmap, type ResolvedHeatmap } from './heatmap'
import {
  resolveLineArrows,
  resolveLineCasing,
  resolveLineFlow,
  resolveLineGradient,
  resolveLineWaves,
  type ResolvedLineArrows,
  type ResolvedLineCasing,
  type ResolvedLineFlow,
  type ResolvedLineWaves,
} from './line'
import { resolvePointPulse, type ResolvedPointPulse } from './pulse'
import {
  resolvePolygonExtrusion,
  resolvePolygonPattern,
  type ResolvedPolygonExtrusion,
  type ResolvedPolygonPattern,
} from './polygon'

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
  labelSize: 12,
  labelColor: 'var(--gb-color-text, #0f172a)',
  labelHaloColor: 'var(--gb-color-surface, #ffffff)',
  labelHaloWidth: 1.5,
  labelPosition: 'bottom',
  /** Píxeles entre el símbolo del punto y su etiqueta. */
  labelGap: 3,
  labelDecimals: 2,
} as const

/** Cómo cambia un elemento en un estado, con todo resuelto. */
export interface ResolvedFeatureState {
  /** Píxeles que crecen radios y grosores (el doble, el ancho de los marcadores). */
  grow: number
  /** Color fijo del elemento, o `null` para el suyo. */
  color: string | null
  /** Factor de la opacidad. */
  opacity: number
  /** Lo que se suma a la opacidad del relleno de los polígonos. */
  fillOpacity: number
  /** Color del borde de círculos y marcadores, o `null` para el suyo. */
  strokeColor: string | null
  /** Grosor mínimo de ese borde; `0` deja el suyo. */
  strokeWidth: number
  /** Brillo: `true` del color del elemento, un color, o `null` sin brillo. */
  glow: string | true | null
}

/** El aspecto de cada estado; `null` si el estado no cambia nada. */
export interface ResolvedFeatureStates {
  hover: ResolvedFeatureState | null
  selected: ResolvedFeatureState | null
  dimmed: ResolvedFeatureState | null
}

/** Estado de un elemento, por prioridad: seleccionado, bajo el puntero, atenuado o normal. */
export type FeatureState = 'normal' | 'hover' | 'selected' | 'dimmed'

/**
 * Aspecto por defecto de cada estado, el mismo en los dos motores. El
 * seleccionado es el de antes de los estados configurables; el hover, una
 * versión más suave sin brillo.
 */
export const DEFAULT_FEATURE_STATES: Record<
  Exclude<FeatureState, 'normal'>,
  ResolvedFeatureState
> = {
  hover: {
    grow: 1,
    color: null,
    opacity: 1,
    fillOpacity: 0.1,
    strokeColor: '#ffffff',
    strokeWidth: 1.5,
    glow: null,
  },
  selected: {
    grow: 2,
    color: null,
    opacity: 1,
    fillOpacity: 0.15,
    strokeColor: '#ffffff',
    strokeWidth: 2,
    glow: true,
  },
  dimmed: {
    grow: 0,
    color: null,
    opacity: 0.35,
    fillOpacity: 0,
    strokeColor: null,
    strokeWidth: 0,
    glow: null,
  },
}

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
  /** Pulso animado, o `null` sin él. */
  pulse: ResolvedPointPulse | null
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
  /** Borde, o `null` sin él. */
  casing: ResolvedLineCasing | null
  /** Flechas, o `null` sin ellas. */
  arrows: ResolvedLineArrows | null
  /** Paradas del degradado con sus colores resueltos, o `null` sin él. */
  gradient: LineGradientStop[] | null
  /** Flujo animado, o `null` sin él. */
  flow: ResolvedLineFlow | null
  /** Oleaje animado, o `null` sin él. */
  waves: ResolvedLineWaves | null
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
  /** Trama encima del relleno, o `null` sin ella. */
  pattern: ResolvedPolygonPattern | null
  /** Extrusión en 3D (solo MapLibre), o `null` si es plano. */
  extrusion: ResolvedPolygonExtrusion | null
}

/** Etiqueta, con todo resuelto. */
export interface ResolvedLabelStyle {
  /** Trozos de la plantilla del texto. */
  parts: LabelTextPart[]
  size: NumberValue
  color: ColorValue
  haloColor: ColorValue
  /** Grosor del contorno; `0` sin contorno. */
  haloWidth: NumberValue
  bold: boolean
  position: LabelPosition
  /** Separación con el punto, en píxeles. */
  offset: number
  /**
   * La misma separación en ems del tamaño de letra (`text-radial-offset` de
   * MapLibre): con un tamaño calculado, cada valor o parada se divide por el
   * suyo, y entre paradas se interpola en ems en los dos motores.
   */
  offsetEm: NumberValue
  /** Zoom desde el que se ve; `0` en todos. */
  minZoom: number
  allowOverlap: boolean
  decimals: number
}

/** Cómo se pinta cada geometría, con todo resuelto. */
export interface ResolvedSymbolizer {
  point: ResolvedPointStyle
  line: ResolvedLineStyle
  polygon: ResolvedPolygonStyle
  /** Etiqueta, o `null` si no tiene. */
  label: ResolvedLabelStyle | null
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
  /** Color del brillo de los marcadores (`glow: true`): el primario del tema. */
  selectionColor: string
  /** Aspecto de cada estado. */
  states: ResolvedFeatureStates
  /** Trozos de la plantilla del tooltip, o `null` sin tooltip. */
  tooltip: LabelTextPart[] | null
  /** Grupos de puntos, o `null` si la capa no agrupa. */
  cluster: ResolvedCluster | null
  /** Mapa de calor, o `null` si la capa no lo tiene. */
  heatmap: ResolvedHeatmap | null
  /** Control de las animaciones de la capa. */
  animation: ResolvedLayerAnimation
}

/** Control de las animaciones de una capa, con todo resuelto. */
export interface ResolvedLayerAnimation {
  /** Multiplica la velocidad de todos los efectos. */
  speed: number
  /** Si los efectos se pintan en su versión quieta. */
  isPaused: boolean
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
 * @throws Si un marcador o un icono tiene colores o borde que dependen del zoom, o
 *   si los grupos tienen un valor que depende del zoom o un agregado con un nombre reservado,
 *   o si el mapa de calor no es válido (ver `resolveHeatmap`), o el borde, las flechas o el
 *   degradado de una línea (ver `style/line.ts`), o la trama o la extrusión de un polígono
 *   (ver `style/polygon.ts`).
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
  const tooltip = parseLabelTemplate(base.tooltip ?? '')
  return {
    rules,
    base: resolvedBase,
    usesZoom: symbolizers.some(symbolizerUsesZoom),
    selectionColor: resolveColor(DEFAULT_LAYER_COLOR),
    states: resolveStates(base.states ?? {}, resolveColor),
    tooltip: tooltip.length > 0 ? tooltip : null,
    cluster: resolveCluster(base, resolveColor, DEFAULT_LAYER_COLOR),
    heatmap: resolveHeatmap(base, resolveColor),
    animation: resolveAnimation(base.animation),
  }
}

/**
 * El control de las animaciones de una capa, con sus valores por defecto.
 *
 * @param animation - `LayerStyle.animation`.
 * @returns La velocidad y si está en pausa.
 * @throws Si la velocidad es negativa o no es un número.
 */
export function resolveAnimation(animation: LayerStyle['animation']): ResolvedLayerAnimation {
  const speed = animation?.speed ?? 1
  if (!(speed >= 0) || !Number.isFinite(speed)) {
    throw new Error(`animation.speed tiene que ser un número no negativo, y es ${String(speed)}.`)
  }
  return { speed, isPaused: animation?.paused ?? false }
}

/**
 * El aspecto de cada estado: el que indica el estilo sobre el de por defecto.
 * `false` deja el estado sin cambio; el atenuado solo existe si se pide.
 */
function resolveStates(states: FeatureStates, resolveColor: ColorResolver): ResolvedFeatureStates {
  function resolve(
    state: Exclude<FeatureState, 'normal'>,
    own: FeatureStateStyle | boolean | undefined,
  ): ResolvedFeatureState | null {
    if (own === false) return null
    const fallback = DEFAULT_FEATURE_STATES[state]
    if (own === true || own === undefined) return fallback
    const glow = own.glow === undefined ? fallback.glow : own.glow
    return {
      grow: own.grow ?? fallback.grow,
      color: own.color === undefined ? fallback.color : resolveColor(own.color),
      opacity: own.opacity ?? fallback.opacity,
      fillOpacity: own.fillOpacity ?? fallback.fillOpacity,
      strokeColor:
        own.strokeColor === undefined ? fallback.strokeColor : resolveColor(own.strokeColor),
      strokeWidth: own.strokeWidth ?? fallback.strokeWidth,
      glow: typeof glow === 'string' ? resolveColor(glow) : glow || null,
    }
  }
  return {
    hover: resolve('hover', states.hover),
    selected: resolve('selected', states.selected),
    dimmed: states.dimmed ? resolve('dimmed', states.dimmed) : null,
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
    label: mergeLabel(base.label, patch.label),
  }
}

/** La etiqueta de una regla: `false` la quita y un objeto cambia solo lo que indica. */
function mergeLabel(
  base: LabelStyle | false | undefined,
  patch: LabelStyle | false | undefined,
): LabelStyle | false | undefined {
  if (patch === undefined) return base
  if (patch === false) return false
  const own = base || {}
  const halo = patch.halo === undefined ? own.halo : patch.halo && { ...own.halo, ...patch.halo }
  return { ...own, ...patch, halo }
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
  const point = resolvePoint(style.point ?? {}, common, resolvers)
  return {
    point,
    label: style.label ? resolveLabel(style.label, point, resolvers) : null,
    line: resolveLine(line, common, resolvers),
    polygon: resolvePolygon(polygon, fill, resolvers),
  }
}

function resolvePolygon(
  polygon: PolygonStyle,
  fill: ColorValue,
  resolvers: StyleResolvers,
): ResolvedPolygonStyle {
  const fillColor = color(fill, resolvers)
  function mapColor(value: ColorValue): ColorValue {
    return color(value, resolvers)
  }
  const pattern = resolvePolygonPattern(polygon.pattern, fillColor, mapColor)
  return {
    fill: fillColor,
    fillOpacity: number(polygon.fillOpacity ?? LAYER_STYLE_DEFAULTS.fillOpacity),
    strokeColor: color(polygon.stroke?.color ?? fill, resolvers),
    strokeWidth: number(polygon.stroke?.width ?? LAYER_STYLE_DEFAULTS.polygonStrokeWidth),
    strokeOpacity: number(polygon.stroke?.opacity ?? LAYER_STYLE_DEFAULTS.opacity),
    strokeDash: polygon.stroke?.dash?.length ? polygon.stroke.dash : null,
    pattern,
    extrusion: resolvePolygonExtrusion(polygon.extrusion, fillColor, mapColor, pattern !== null),
  }
}

function resolveLine(
  line: LineStyle,
  common: ColorValue,
  resolvers: StyleResolvers,
): ResolvedLineStyle {
  const lineColor = color(line.color ?? common, resolvers)
  const dash = line.dash?.length ? line.dash : null
  function mapColor(value: ColorValue): ColorValue {
    return color(value, resolvers)
  }
  return {
    color: lineColor,
    width: number(line.width ?? LAYER_STYLE_DEFAULTS.lineWidth),
    opacity: number(line.opacity ?? LAYER_STYLE_DEFAULTS.opacity),
    dash,
    cap: line.cap ?? LAYER_STYLE_DEFAULTS.lineCap,
    join: line.join ?? LAYER_STYLE_DEFAULTS.lineJoin,
    casing: resolveLineCasing(line.casing, mapColor),
    arrows: resolveLineArrows(line.arrows, lineColor, mapColor),
    gradient: resolveLineGradient(line.gradient, dash, resolvers.color),
    flow: resolveLineFlow(line.flow, mapColor),
    waves: resolveLineWaves(line.waves, lineColor, mapColor),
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
  const pointColor = color(point.color ?? common, resolvers)
  const resolved: ResolvedPointStyle = {
    type,
    radius: number(point.radius ?? LAYER_STYLE_DEFAULTS.pointRadius),
    color: pointColor,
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
    pulse: resolvePointPulse(point.pulse, pointColor, (value) => color(value, resolvers)),
  }
  if (type !== 'circle') assertImageValuesWithoutZoom(resolved)
  return resolved
}

function resolveLabel(
  label: LabelStyle,
  point: ResolvedPointStyle,
  resolvers: StyleResolvers,
): ResolvedLabelStyle | null {
  const parts = parseLabelTemplate(label.text ?? '')
  if (parts.length === 0) return null
  const position = label.position ?? LAYER_STYLE_DEFAULTS.labelPosition
  const halo = label.halo === false ? { width: 0 } : (label.halo ?? {})
  const size = number(label.size ?? LAYER_STYLE_DEFAULTS.labelSize)
  const offset = label.offset ?? pointExtent(point, position) + LAYER_STYLE_DEFAULTS.labelGap
  return {
    parts,
    size,
    color: color(label.color ?? LAYER_STYLE_DEFAULTS.labelColor, resolvers),
    haloColor: color(halo.color ?? LAYER_STYLE_DEFAULTS.labelHaloColor, resolvers),
    haloWidth: number(halo.width ?? LAYER_STYLE_DEFAULTS.labelHaloWidth),
    bold: label.bold ?? false,
    position,
    offset,
    offsetEm: mapStyleValue(size, (value) => (value > 0 ? offset / value : 0)),
    minZoom: label.minZoom ?? 0,
    allowOverlap: label.allowOverlap ?? false,
    decimals: label.decimals ?? LAYER_STYLE_DEFAULTS.labelDecimals,
  }
}

/**
 * Lo que ocupa el símbolo de un punto desde su coordenada hacia `position`,
 * en píxeles (con el mayor valor posible si el tamaño es calculado): así la
 * etiqueta por defecto no lo tapa. El pin anclado abajo está todo encima.
 */
function pointExtent(point: ResolvedPointStyle, position: LabelPosition): number {
  if (position === 'center') return 0
  const stroke = largest(point.strokeWidth) / 2
  if (point.type === 'circle') return largest(point.radius) + stroke
  const width = largest(point.size)
  const height = point.shape === 'pin' ? width * PIN_HEIGHT : width
  if (position === 'left' || position === 'right') return width / 2 + stroke
  if (point.anchor === 'center') return height / 2 + stroke
  return position === 'top' ? height + stroke : stroke
}

/** El mayor valor que puede tomar un número del estilo. */
function largest(value: NumberValue): number {
  if (typeof value === 'number') return value
  const outputs =
    'match' in value
      ? [value.default, ...Object.values(value.match)]
      : 'steps' in value
        ? [value.default, ...value.steps.map(([, output]) => output)]
        : ('interpolate' in value ? value.interpolate : value.zoom).map(([, output]) => output)
  return Math.max(0, ...outputs)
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
  const label = symbolizer.label
  const values: unknown[] = [
    ...Object.values(symbolizer.point),
    // Del borde y las flechas, solo sus valores: no son valores del estilo.
    symbolizer.line.color,
    symbolizer.line.width,
    symbolizer.line.opacity,
    symbolizer.line.casing?.color,
    symbolizer.line.arrows?.color,
    symbolizer.line.arrows?.size,
    symbolizer.polygon.fill,
    symbolizer.polygon.fillOpacity,
    symbolizer.polygon.strokeColor,
    symbolizer.polygon.strokeWidth,
    symbolizer.polygon.strokeOpacity,
    symbolizer.polygon.extrusion?.height,
    symbolizer.polygon.extrusion?.base,
    symbolizer.polygon.extrusion?.color,
    ...(label ? [label.size, label.color, label.haloColor, label.haloWidth] : []),
  ]
  return values.some(
    (value) =>
      typeof value === 'object' &&
      value !== null &&
      !Array.isArray(value) &&
      usesZoom(value as StyleValue<number | string>),
  )
}
