import type * as L from 'leaflet'
import type { GeoJsonFeature } from '@/map/types/layers'
import type { LabelPosition, LayerStyle, LineGradientStop, StyleValue } from '@/map/types/style'
import type { PatternColors, PatternKind } from '@/core/utils/patterns'
import { formatLabelText } from '@/map/utils/labelText'
import type { MarkerSymbol } from '@/map/utils/markerSymbol'
import { nearestSpeedLevel } from '@/map/utils/lineFlow'
import {
  evaluateStyleValue,
  isStyleZoom,
  matchesFilter,
  parseColor,
  sortStops,
  type FeatureProperties,
} from '@/map/utils/styleExpressions'
import type {
  FeatureState,
  ResolvedFeatureState,
  ResolvedFeatureStates,
  ResolvedLabelStyle,
  ResolvedLayerStyle,
  ResolvedLineStyle,
  ResolvedPointStyle,
  ResolvedPolygonStyle,
  ResolvedSymbolizer,
} from './resolve'
import type { ResolvedLineFlow, ResolvedLineWaves } from './line'
import type { ResolvedPointPulse } from './pulse'

/**
 * Traducción pura de un `ResolvedLayerStyle` a opciones de Leaflet. Leaflet
 * pide el estilo elemento a elemento, así que aquí se evalúan en JS los
 * valores calculados y las reglas, con la misma semántica que sus
 * expresiones en MapLibre.
 */

/** Clase de los trazados con estilo de `LayerStyle`: su selección no la pinta el CSS de GBMap. */
export const STYLED_FEATURE_CLASS = 'gb-feature--styled'

/** Geometría con que se pinta una sub-capa MVT en Leaflet. */
export type VectorTileGeometry = 'point' | 'line' | 'polygon'

/** La tesela de la trama de un polígono en Leaflet: la trama y sus colores. */
export interface LeafletFillPattern {
  kind: PatternKind
  colors: PatternColors
}

/**
 * Opciones de un elemento de Leaflet: trazado o círculo. `glow` es el color
 * del brillo del estado (`''` sin brillo) y `pattern` la tesela de la trama
 * de un polígono: Leaflet no los entiende, y la capa los pinta con CSS y con
 * un `<pattern>` de SVG.
 */
export type LeafletFeatureStyle = L.PathOptions & {
  radius?: number
  glow?: string
  pattern?: LeafletFillPattern
}

/** Un marcador de Leaflet, listo para `markerSvg` y `L.divIcon`. */
export interface LeafletMarkerStyle {
  symbol: MarkerSymbol
  /**
   * Escala de dibujo: con un tamaño que cambia con el zoom, el marcador se
   * compone al mayor y se escala (como `icon-size` en MapLibre).
   */
  scale: number
  /** Giro, en grados. */
  rotation: number
  /** Opacidad del marcador entero, con la de la capa ya aplicada. */
  opacity: number
}

/** Cómo se pinta un punto en Leaflet: un círculo (`L.circleMarker`) o un marcador (`L.marker`). */
export type LeafletPointSymbol =
  { type: 'circle'; style: LeafletFeatureStyle } | { type: 'marker'; marker: LeafletMarkerStyle }

/** La etiqueta de un elemento en Leaflet, con todo evaluado. */
export interface LeafletLabelStyle {
  /** Texto, ya escrito con las propiedades del elemento. */
  text: string
  size: number
  color: string
  haloColor: string
  /** Grosor del contorno; `0` sin contorno. */
  haloWidth: number
  bold: boolean
  position: LabelPosition
  offset: number
  allowOverlap: boolean
  /** Opacidad del texto: la del atenuado, si el elemento lo está (las etiquetas solo se atenúan). */
  opacity: number
}

/** Las flechas de una línea en Leaflet, con todo evaluado. */
export interface LeafletLineArrows {
  color: string
  /** Lado de cada flecha, en píxeles. */
  size: number
  /** Píxeles de pantalla entre flechas. */
  spacing: number
  /** Si apuntan del último vértice al primero. */
  reverse: boolean
  /** Opacidad, con la de la capa y la del estado. */
  opacity: number
}

/**
 * Lo que una línea pinta además de su trazado: el borde (otro trazado
 * debajo), las flechas y el degradado (trozos de colores debajo de un
 * trazado transparente, que es el que recibe los clics).
 */
export interface LeafletLineDecoration {
  casing: LeafletFeatureStyle | null
  arrows: LeafletLineArrows | null
  /** Paradas del degradado y el estilo de sus trozos (sin color), o `null` sin él. */
  gradient: { stops: LineGradientStop[]; style: LeafletFeatureStyle } | null
}

/**
 * El flujo animado de una línea (`LineStyle.flow`): otro trazado discontinuo
 * encima, cuyo patrón avanza con `stroke-dashoffset`.
 */
export interface LeafletLineFlow {
  /** Estilo del trazado, con el patrón en píxeles y extremos rectos. */
  style: LeafletFeatureStyle
  /** Largo del patrón (trazo + hueco), en píxeles. */
  period: number
  /** Índice del nivel de velocidad del elemento (`ResolvedLineFlow.speedLevels`). */
  level: number
  /** Velocidad de ese nivel, en patrones por segundo. */
  speed: number
  /** Si avanza hacia el primer vértice. */
  reverse: boolean
}

/**
 * El pulso de un punto (`PointStyle.pulse`): un círculo debajo del punto que
 * crece desde el borde del símbolo y se desvanece (`pulseShape`).
 */
export interface LeafletPointPulse {
  color: string
  /** Radio del borde del símbolo, en píxeles, con lo que crece el estado. */
  radius: number
  /** Opacidad del punto, con la de la capa y la del estado: la del disco al salir. */
  opacity: number
  /** Píxeles que crece el disco a lo largo del pulso. */
  growth: number
  /** Segundos de cada pulso. */
  period: number
}

/**
 * El oleaje de una línea (`LineStyle.waves`): ondas paralelas que salen de su
 * borde (`waveRings`), desplazadas en píxeles porque Leaflet no tiene `line-offset`.
 */
export interface LeafletLineWaves {
  color: string
  /** Grosor de cada onda, en píxeles. */
  width: number
  /** Opacidad de la línea, con la de la capa y la del estado: la de la onda al salir. */
  opacity: number
  /** Píxeles del eje de la línea a su borde, donde empiezan las ondas. */
  edge: number
  count: number
  spacing: number
  period: number
  /** `1` a la derecha de la línea y `-1` a la izquierda. */
  side: 1 | -1
}

/** Estilo de los elementos de una capa, según sus propiedades y el zoom. */
export interface LeafletStyler {
  /**
   * Estilo de un elemento de `L.GeoJSON`: un círculo para los puntos y un
   * trazado para líneas y polígonos.
   */
  featureStyle(feature: GeoJsonFeature, zoom: number, state?: FeatureState): LeafletFeatureStyle
  /**
   * Cómo se pinta un punto: un círculo o, con `type: 'marker'` o `'icon'`, un
   * marcador. Para un marcador, `featureStyle` da su aproximación como círculo.
   */
  pointSymbol(feature: GeoJsonFeature, zoom: number, state?: FeatureState): LeafletPointSymbol
  /**
   * Etiqueta de un elemento, o `null` si no tiene, si su texto queda vacío o
   * si el zoom no llega a su `minZoom`.
   */
  label(feature: GeoJsonFeature, zoom: number, state?: FeatureState): LeafletLabelStyle | null
  /**
   * Borde, flechas y degradado de una línea, o `null` si no es una línea o
   * no tiene ninguno.
   */
  lineDecoration(
    feature: GeoJsonFeature,
    zoom: number,
    state?: FeatureState,
  ): LeafletLineDecoration | null
  /** El pulso de un punto, o `null` si no es un punto o no lo tiene. */
  pointPulse(feature: GeoJsonFeature, zoom: number, state?: FeatureState): LeafletPointPulse | null
  /** El oleaje de una línea, o `null` si no es una línea o no lo tiene. */
  lineWaves(feature: GeoJsonFeature, zoom: number, state?: FeatureState): LeafletLineWaves | null
  /** El flujo animado de una línea, o `null` si no es una línea o no lo tiene. */
  lineFlow(feature: GeoJsonFeature, zoom: number, state?: FeatureState): LeafletLineFlow | null
  /** Estilo de un elemento de tesela MVT (`leaflet.vectorgrid`), con la geometría de su sub-capa. */
  vectorTileStyle(
    properties: FeatureProperties,
    zoom: number,
    geometry: VectorTileGeometry,
  ): LeafletFeatureStyle
}

/** Lo que se sabe de un elemento para decidir su estado. */
export interface FeatureStateFlags {
  isSelected: boolean
  isHovered: boolean
  /** Si la capa tiene un elemento seleccionado (y atenúa al resto). */
  isDimming: boolean
}

/**
 * El estado con que se pinta un elemento, con la misma prioridad que en
 * MapLibre: seleccionado, luego señalado (si la capa tiene ese estado) y
 * luego atenuado (si la capa tiene selección y atenúa). Un elemento
 * seleccionado sin estado `selected` se pinta normal, nunca atenuado.
 *
 * @param states - Estados resueltos de la capa.
 * @param flags - Si está seleccionado o señalado y si la capa atenúa.
 * @returns El estado para `LeafletStyler`.
 */
export function featureStateOf(
  states: ResolvedFeatureStates,
  flags: FeatureStateFlags,
): FeatureState {
  if (flags.isSelected) return 'selected'
  if (flags.isHovered && states.hover) return 'hover'
  if (flags.isDimming && states.dimmed) return 'dimmed'
  return 'normal'
}

/**
 * Crea el estilo de Leaflet de una capa.
 *
 * @param style - Estilo resuelto.
 * @param opacity - Opacidad de la capa, que multiplica todas las del estilo.
 * @param locale - Idioma de `Intl` de los números de las etiquetas. @default 'es-ES'
 */
export function createLeafletStyler(
  style: ResolvedLayerStyle,
  opacity: number,
  locale = 'es-ES',
): LeafletStyler {
  function symbolizerFor(properties: FeatureProperties): ResolvedSymbolizer {
    return (
      style.rules.find((rule) => matchesFilter(rule.filter, properties))?.symbolizer ?? style.base
    )
  }

  function active(state: FeatureState): ResolvedFeatureState | null {
    return state === 'normal' ? null : style.states[state]
  }

  return {
    featureStyle(feature, zoom, state = 'normal') {
      const properties = feature.properties ?? {}
      const symbolizer = symbolizerFor(properties)
      const evaluate = evaluatorFor(properties, zoom)
      switch (feature.geometry?.type) {
        case 'Point':
        case 'MultiPoint':
          return circleStyle(symbolizer.point, evaluate, opacity, active(state))
        case 'LineString':
        case 'MultiLineString':
          return hiddenForGradient(
            symbolizer.line,
            lineStyle(symbolizer.line, evaluate, opacity, active(state)),
          )
        default:
          return polygonStyle(symbolizer.polygon, evaluate, opacity, active(state))
      }
    },
    pointSymbol(feature, zoom, state = 'normal') {
      const properties = feature.properties ?? {}
      const point = symbolizerFor(properties).point
      const evaluate = evaluatorFor(properties, zoom)
      if (point.type === 'circle') {
        return { type: 'circle', style: circleStyle(point, evaluate, opacity, active(state)) }
      }
      const marker = markerStyle(point, evaluate, opacity, active(state), style.selectionColor)
      return { type: 'marker', marker }
    },
    pointPulse(feature, zoom, state = 'normal') {
      if (feature.geometry?.type !== 'Point') return null
      const properties = feature.properties ?? {}
      const point = symbolizerFor(properties).point
      if (!point.pulse) return null
      return pointPulse(point, point.pulse, evaluatorFor(properties, zoom), opacity, active(state))
    },
    label(feature, zoom, state = 'normal') {
      const properties = feature.properties ?? {}
      const label = symbolizerFor(properties).label
      if (!label || zoom < label.minZoom) return null
      const fade = state === 'dimmed' ? (style.states.dimmed?.opacity ?? 1) : 1
      return labelStyle(label, evaluatorFor(properties, zoom), properties, locale, fade)
    },
    lineDecoration(feature, zoom, state = 'normal') {
      const type = feature.geometry?.type
      if (type !== 'LineString' && type !== 'MultiLineString') return null
      const properties = feature.properties ?? {}
      const line = symbolizerFor(properties).line
      if (!line.casing && !line.arrows && !line.gradient) return null
      return lineDecoration(line, evaluatorFor(properties, zoom), opacity, active(state))
    },
    lineWaves(feature, zoom, state = 'normal') {
      const type = feature.geometry?.type
      if (type !== 'LineString' && type !== 'MultiLineString') return null
      const properties = feature.properties ?? {}
      const line = symbolizerFor(properties).line
      if (!line.waves) return null
      return lineWaves(line, line.waves, evaluatorFor(properties, zoom), opacity, active(state))
    },
    lineFlow(feature, zoom, state = 'normal') {
      const type = feature.geometry?.type
      if (type !== 'LineString' && type !== 'MultiLineString') return null
      const properties = feature.properties ?? {}
      const line = symbolizerFor(properties).line
      if (!line.flow) return null
      return lineFlow(line, line.flow, evaluatorFor(properties, zoom), opacity, active(state))
    },
    vectorTileStyle(properties, zoom, geometry) {
      const symbolizer = symbolizerFor(properties)
      const evaluate = evaluatorFor(properties, zoom)
      if (geometry === 'point') return circleStyle(symbolizer.point, evaluate, opacity, null)
      if (geometry === 'line') return lineStyle(symbolizer.line, evaluate, opacity, null)
      // `leaflet.vectorgrid` no pinta un `<pattern>`: el polígono, con su relleno liso.
      return polygonStyle(symbolizer.polygon, evaluate, opacity, null, false)
    },
  }
}

/**
 * Geometría de una sub-capa MVT, para Leaflet: `leaflet.vectorgrid` pide el
 * estilo de cada elemento sin decir si es un punto, una línea o un polígono.
 * Una sub-capa suele tener una sola geometría, y el estilo dice cuál: si solo
 * define `point` o solo `line` (en la capa o en sus reglas), esa; si no, polígono.
 *
 * @param style - Estilo de la capa.
 */
export function vectorTileGeometry(style: LayerStyle | undefined): VectorTileGeometry {
  const parts = [style, ...(style?.rules ?? []).map((rule) => rule.style)]
  function defines(key: 'point' | 'line' | 'polygon'): boolean {
    return parts.some((part) => part?.[key] !== undefined)
  }
  if (defines('point') && !defines('line') && !defines('polygon')) return 'point'
  if (defines('line') && !defines('point') && !defines('polygon')) return 'line'
  return 'polygon'
}

/** Evalúa valores del estilo para un elemento y un zoom concretos. */
type Evaluator = <T extends number | string>(value: StyleValue<T>) => T

function evaluatorFor(properties: FeatureProperties, zoom: number): Evaluator {
  return (value) => evaluateStyleValue(value, properties, zoom)
}

/** `line-dasharray` de MapLibre va en múltiplos del grosor; `dashArray` de Leaflet, en píxeles. */
function dashArray(dash: number[] | null, width: number): string | undefined {
  return dash ? dash.map((step) => step * width).join(' ') : undefined
}

/**
 * Ancho con que se compone el marcador: el suyo, redondeado, o con un tamaño
 * por zoom, el mayor de sus paradas (y se escala al dibujarlo).
 */
function markerBaseSize(size: ResolvedPointStyle['size'], evaluate: Evaluator): number {
  if (typeof size === 'object' && isStyleZoom(size)) {
    return Math.round(Math.max(...sortStops(size.zoom).map(([, output]) => output)))
  }
  return Math.round(evaluate(size))
}

/** El color del brillo de un estado: el del elemento con `glow: true`, o `''` sin brillo. */
function glowColor(state: ResolvedFeatureState | null, own: string): string {
  if (!state?.glow) return ''
  return state.glow === true ? own : state.glow
}

function markerStyle(
  point: ResolvedPointStyle,
  evaluate: Evaluator,
  opacity: number,
  state: ResolvedFeatureState | null,
  selectionColor: string,
): LeafletMarkerStyle {
  const baseSize = markerBaseSize(point.size, evaluate)
  const isZoomSize = typeof point.size === 'object' && isStyleZoom(point.size)
  return {
    symbol: {
      shape: point.shape,
      size: baseSize + (state?.grow ?? 0) * 2,
      color: state?.color ?? evaluate(point.color),
      strokeColor: state?.strokeColor ?? evaluate(point.strokeColor),
      strokeWidth: Math.max(state?.strokeWidth ?? 0, evaluate(point.strokeWidth)),
      icon: evaluate(point.icon),
      iconColor: evaluate(point.iconColor),
      anchor: point.anchor,
      glow: glowColor(state, selectionColor),
    },
    scale: isZoomSize && baseSize > 0 ? evaluate(point.size) / baseSize : 1,
    rotation: evaluate(point.rotation),
    opacity: evaluate(point.opacity) * opacity * (state?.opacity ?? 1),
  }
}

function labelStyle(
  label: ResolvedLabelStyle,
  evaluate: Evaluator,
  properties: FeatureProperties,
  locale: string,
  opacity: number,
): LeafletLabelStyle | null {
  const text = formatLabelText(label.parts, properties, { locale, decimals: label.decimals })
  if (text.trim() === '') return null
  const size = evaluate(label.size)
  return {
    text,
    size,
    color: evaluate(label.color),
    haloColor: evaluate(label.haloColor),
    haloWidth: evaluate(label.haloWidth),
    bold: label.bold,
    position: label.position,
    // En ems por el tamaño, como `text-radial-offset` (ver `offsetEm`).
    offset: evaluate(label.offsetEm) * size,
    allowOverlap: label.allowOverlap,
    opacity,
  }
}

function circleStyle(
  point: ResolvedPointStyle,
  evaluate: Evaluator,
  opacity: number,
  state: ResolvedFeatureState | null,
): LeafletFeatureStyle {
  // Un marcador sin `L.marker` (teselas MVT) se aproxima con un círculo de su ancho.
  const radius = point.type === 'circle' ? evaluate(point.radius) : evaluate(point.size) / 2
  const weight = Math.max(state?.strokeWidth ?? 0, evaluate(point.strokeWidth))
  const color = state?.color ?? evaluate(point.color)
  const factor = opacity * (state?.opacity ?? 1)
  return {
    className: STYLED_FEATURE_CLASS,
    radius: radius + (state?.grow ?? 0),
    fill: true,
    fillColor: color,
    fillOpacity: evaluate(point.opacity) * factor,
    stroke: weight > 0,
    color: state?.strokeColor ?? evaluate(point.strokeColor),
    weight,
    opacity: evaluate(point.strokeOpacity) * factor,
    glow: glowColor(state, color),
  }
}

function lineStyle(
  line: ResolvedLineStyle,
  evaluate: Evaluator,
  opacity: number,
  state: ResolvedFeatureState | null,
): LeafletFeatureStyle {
  const width = evaluate(line.width)
  const color = state?.color ?? evaluate(line.color)
  return {
    className: STYLED_FEATURE_CLASS,
    fill: false,
    stroke: true,
    color,
    weight: width + (state?.grow ?? 0),
    opacity: evaluate(line.opacity) * opacity * (state?.opacity ?? 1),
    dashArray: dashArray(line.dash, width),
    lineCap: line.cap,
    lineJoin: line.join,
    glow: glowColor(state, color),
  }
}

function polygonStyle(
  polygon: ResolvedPolygonStyle,
  evaluate: Evaluator,
  opacity: number,
  state: ResolvedFeatureState | null,
  hasPattern = true,
): LeafletFeatureStyle {
  const strokeWidth = evaluate(polygon.strokeWidth)
  const weight = strokeWidth + (state?.grow ?? 0)
  const factor = opacity * (state?.opacity ?? 1)
  const ownFill = evaluate(polygon.fillOpacity)
  // Como en MapLibre: el tope de 1 solo en los estados, que suben la opacidad.
  const fillOpacity = state ? Math.min(1, ownFill + state.fillOpacity) : ownFill
  const strokeColor = evaluate(polygon.strokeColor)
  const fillColor = state?.color ?? evaluate(polygon.fill)
  const pattern = hasPattern ? fillPattern(polygon, evaluate, fillColor, fillOpacity) : null
  return {
    className: STYLED_FEATURE_CLASS,
    fill: true,
    fillColor,
    // Con trama, la opacidad del relleno va en el fondo de la tesela, y la trama queda opaca.
    fillOpacity: (pattern ? 1 : fillOpacity) * factor,
    ...(pattern ? { pattern } : {}),
    stroke: weight > 0,
    color: strokeColor,
    weight,
    opacity: evaluate(polygon.strokeOpacity) * factor,
    dashArray: dashArray(polygon.strokeDash, strokeWidth),
    lineJoin: 'round',
    glow: glowColor(state, state?.color ?? strokeColor),
  }
}

/**
 * La tesela de la trama de un polígono, como la pintan las dos capas de
 * MapLibre: de fondo el relleno con su opacidad (la capa `fill`) y encima la
 * trama opaca (la capa `fill-pattern`). Sin trama, o si el color del relleno
 * no se puede leer (un token sin resolver), `null`: el relleno liso.
 */
function fillPattern(
  polygon: ResolvedPolygonStyle,
  evaluate: Evaluator,
  fillColor: string,
  fillOpacity: number,
): LeafletFillPattern | null {
  const pattern = polygon.pattern
  if (!pattern) return null
  const kind = evaluate(pattern.kind)
  const fill = parseColor(fillColor)
  if (kind === 'none' || !fill) return null
  const alpha = fill.a * fillOpacity
  return {
    kind,
    colors: {
      background: `rgba(${fill.r}, ${fill.g}, ${fill.b}, ${alpha})`,
      stroke: evaluate(pattern.color),
    },
  }
}

/**
 * Con degradado, el trazado de la línea queda transparente (pero recibe los
 * clics) y sin brillo: los trozos del degradado se ven debajo y llevan el brillo.
 */
function hiddenForGradient(
  line: ResolvedLineStyle,
  style: LeafletFeatureStyle,
): LeafletFeatureStyle {
  return line.gradient ? { ...style, opacity: 0, glow: '' } : style
}

/**
 * El pulso de un punto, como la capa `-pulse` de MapLibre: parte del borde
 * del símbolo (el radio del círculo o la mitad del ancho del marcador), que
 * crece con el estado como el punto.
 */
function pointPulse(
  point: ResolvedPointStyle,
  pulse: ResolvedPointPulse,
  evaluate: Evaluator,
  opacity: number,
  state: ResolvedFeatureState | null,
): LeafletPointPulse {
  const own = point.type === 'circle' ? evaluate(point.radius) : evaluate(point.size) / 2
  return {
    color: evaluate(pulse.color),
    radius: own + (state?.grow ?? 0),
    opacity: evaluate(point.opacity) * opacity * (state?.opacity ?? 1),
    growth: pulse.radius,
    period: pulse.period,
  }
}

/**
 * El oleaje de una línea, como las capas `-wave-N` de MapLibre: parte del
 * borde de la línea (la mitad de su grosor, sin lo que suman los estados) y
 * se atenúa con ella.
 */
function lineWaves(
  line: ResolvedLineStyle,
  waves: ResolvedLineWaves,
  evaluate: Evaluator,
  opacity: number,
  state: ResolvedFeatureState | null,
): LeafletLineWaves {
  return {
    color: evaluate(waves.color),
    width: waves.width,
    opacity: evaluate(line.opacity) * opacity * (state?.opacity ?? 1),
    edge: evaluate(line.width) / 2,
    count: waves.count,
    spacing: waves.spacing,
    period: waves.period,
    side: waves.side,
  }
}

/**
 * El trazado del flujo, como la capa `-flow` de MapLibre: el grosor de la
 * línea (sin el que suman los estados) por `flow.width`, su opacidad, extremos
 * rectos (con redondos cada trazo sería más largo que en el patrón) y el
 * patrón en múltiplos de ese grosor.
 */
function lineFlow(
  line: ResolvedLineStyle,
  flow: ResolvedLineFlow,
  evaluate: Evaluator,
  opacity: number,
  state: ResolvedFeatureState | null,
): LeafletLineFlow {
  const own = lineStyle(line, evaluate, opacity, state)
  const weight = evaluate(line.width) * flow.width
  const level = nearestSpeedLevel(flow.speedLevels, evaluate(flow.speed))
  return {
    style: {
      className: STYLED_FEATURE_CLASS,
      fill: false,
      stroke: true,
      color: evaluate(flow.color),
      weight,
      opacity: own.opacity,
      dashArray: dashArray(flow.dash, weight),
      lineCap: 'butt',
      lineJoin: line.join,
    },
    period: (flow.dash[0] + flow.dash[1]) * weight,
    level,
    speed: flow.speedLevels[level] ?? 0,
    reverse: flow.reverse,
  }
}

function lineDecoration(
  line: ResolvedLineStyle,
  evaluate: Evaluator,
  opacity: number,
  state: ResolvedFeatureState | null,
): LeafletLineDecoration {
  const own = lineStyle(line, evaluate, opacity, state)
  const { casing, arrows, gradient } = line
  return {
    casing: casing
      ? {
          ...own,
          color: evaluate(casing.color),
          weight: (own.weight ?? 0) + 2 * casing.width,
          dashArray: undefined,
          glow: '',
        }
      : null,
    arrows: arrows
      ? {
          color: evaluate(arrows.color),
          size: evaluate(arrows.size),
          spacing: arrows.spacing,
          reverse: arrows.reverse,
          opacity: own.opacity ?? 1,
        }
      : null,
    gradient: gradient ? { stops: gradient, style: own } : null,
  }
}
