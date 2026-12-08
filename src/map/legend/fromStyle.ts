import { es, type MessageKey } from '@/core/i18n/messages'
import { formatNumber, formatUnit } from '@/core/utils/format'
import type { LegendContext, LegendItem, LegendRamp, LegendSymbol } from '@/map/types/legend'
import type {
  ClusterStyle,
  ColorValue,
  LayerStyle,
  NumberValue,
  StyleInterpolate,
  StyleMatch,
  StyleSteps,
  StyleValue,
  SymbolStyle,
} from '@/map/types/style'
import type { ResolvedCluster, ResolvedDonut } from '@/map/layers/style/cluster'
import type { ResolvedHeatmap } from '@/map/layers/style/heatmap'
import {
  LAYER_STYLE_DEFAULTS,
  resolveLayerStyle,
  type ResolvedPointStyle,
  type ResolvedPolygonStyle,
  type ResolvedRule,
  type ResolvedSymbolizer,
} from '@/map/layers/style/resolve'
import {
  evaluateStyleValue,
  isStyleInterpolate,
  isStyleMatch,
  isStyleSteps,
  sortStops,
} from '@/map/utils/styleExpressions'

/**
 * Leyenda a partir del `LayerStyle` de una capa: sale del mismo objeto que
 * pinta el mapa, así que no se desincroniza. Una fila por regla, un grupo
 * por cada valor que dependa de los datos (categorías, clases, rampa o
 * tamaños) y, si no hay nada de eso, el símbolo de la capa.
 */

/** Geometría de la que se dibuja el símbolo de una fila. */
export type LegendGeometry = 'point' | 'line' | 'polygon'

/** Opciones de {@link legendFromStyle}. */
export interface StyleLegendOptions {
  /** Texto de la fila cuando la capa tiene un solo símbolo (normalmente, su nombre). */
  label: string
  /**
   * Geometrías que tiene la capa, si se saben (p. ej. de sus datos). Si no,
   * se deducen del estilo (`point`, `line`, `polygon`); sin pistas, polígono.
   */
  geometries?: LegendGeometry[]
  /** Textos y formatos en el idioma activo. @default Español */
  context?: LegendContext
}

type DataDriven<T> = StyleMatch<T> | StyleSteps<T> | StyleInterpolate<T>

/** Un canal visual de una geometría que puede explicar la leyenda. */
interface Channel {
  geometry: LegendGeometry
  kind: 'color' | 'size' | 'icon'
  value: DataDriven<string | number>
}

const GEOMETRY_ORDER: LegendGeometry[] = ['point', 'line', 'polygon']
const GEOMETRY_LABEL: Record<LegendGeometry, MessageKey> = {
  point: 'legend.point',
  line: 'legend.line',
  polygon: 'legend.polygon',
}
/** Zoom con el que se evalúan en la leyenda los valores que cambian con el zoom. */
const REFERENCE_ZOOM = 10
/** Color de lo que no explica una fila (p. ej. el relleno en el grupo de tamaños). */
const NEUTRAL_COLOR = 'var(--gb-color-text-muted, #64748b)'
/** Lado del símbolo de polígono, en píxeles. */
const POLYGON_SWATCH = 14
/** Diámetro del círculo de las filas de los grupos de puntos, en píxeles. */
const CLUSTER_SWATCH = 16
/** Los tamaños de ejemplo de una interpolación: el máximo, su cuarta parte y su dieciseisava parte. */
const SIZE_SAMPLE_DIVISORS = [1, 4, 16]

/** Español, para cuando no se pasa el idioma activo. */
export const DEFAULT_LEGEND_CONTEXT: LegendContext = {
  t: (key, params) =>
    params
      ? es[key].replace(/\{(\w+)\}/g, (match, name: string) =>
          name in params ? String(params[name]) : match,
        )
      : es[key],
  formatNumber: (value, options) => formatNumber(value, options),
  formatUnit: (value, unit, options) => formatUnit(value, unit, options),
}

/**
 * Genera la leyenda de un estilo.
 *
 * @param style - Estilo de la capa; sin él, el estilo por defecto.
 * @param options - Texto de la capa, geometrías e idioma.
 * @returns Las filas de la leyenda, en orden.
 *
 * @example
 * ```ts
 * legendFromStyle(choropleth('lluvia', { breaks: [10, 50] }), { label: 'Cuencas' })
 * // [{ label: 'Menos de 10', ... }, { label: '10 – 50', ... }, { label: '50 o más', ... }]
 * ```
 */
export function legendFromStyle(
  style: LayerStyle | undefined,
  options: StyleLegendOptions,
): LegendItem[] {
  const context = options.context ?? DEFAULT_LEGEND_CONTEXT
  const resolved = resolveLayerStyle(style, (color) => color, context.resolveIcon)
  const heatmap = resolved.heatmap ? [heatmapItem(style, resolved.heatmap, context)] : []
  // Sin `maxZoom`, la capa no pinta otra cosa que el mapa de calor.
  if (resolved.heatmap?.maxZoom === null) return heatmap
  const items = symbolizerItems(style, resolved, options, context)
  const clusters = resolved.cluster ? clusterItems(style, resolved.cluster, context) : []
  return [...heatmap, ...items, ...clusters]
}

function symbolizerItems(
  style: LayerStyle | undefined,
  resolved: ReturnType<typeof resolveLayerStyle>,
  options: StyleLegendOptions,
  context: LegendContext,
): LegendItem[] {
  // Con grupos, la capa solo pinta sus puntos.
  const geometries: LegendGeometry[] = resolved.cluster
    ? ['point']
    : options.geometries?.length
      ? options.geometries
      : styleGeometries(style)
  const primary = defaultGeometry(geometries)
  const groups = groupItems(resolved.base, geometries, context)
  // Una regla que solo cambia la etiqueta se pinta igual que el resto: no es una fila.
  const rules = resolved.rules.flatMap((rule, index) => {
    const own = style?.rules?.[index]?.style
    if (own && onlyChangesLabel(own)) return []
    return [ruleItem(rule, index, ruleGeometry(own, geometries, primary))]
  })
  if (rules.length > 0) {
    const rest = groups.length > 0 ? groups : [otherItem(resolved.base, primary, context)]
    return [...rules, ...rest]
  }
  if (groups.length > 0) return groups
  return plainItems(resolved.base, geometries, options.label, context)
}

/**
 * Geometrías de unos datos GeoJSON, en el orden punto, línea, polígono.
 *
 * @param features - Elementos de la capa.
 * @returns Las geometrías que aparecen; vacío si no hay ninguna.
 */
export function featureGeometries(
  features: readonly { geometry: { type: string } | null }[],
): LegendGeometry[] {
  const found = new Set<LegendGeometry>()
  for (const feature of features) {
    const geometry = geometryOfType(feature.geometry?.type)
    if (geometry) found.add(geometry)
  }
  return GEOMETRY_ORDER.filter((geometry) => found.has(geometry))
}

function geometryOfType(type: string | undefined): LegendGeometry | null {
  if (type === 'Point' || type === 'MultiPoint') return 'point'
  if (type === 'LineString' || type === 'MultiLineString') return 'line'
  if (type === 'Polygon' || type === 'MultiPolygon') return 'polygon'
  return null
}

function onlyChangesLabel(style: SymbolStyle): boolean {
  const keys = Object.keys(style)
  return keys.length > 0 && keys.every((key) => key === 'label')
}

/** Las geometrías que el estilo (o alguna regla) configura por separado. */
function styleGeometries(style: LayerStyle | undefined): LegendGeometry[] {
  const parts: SymbolStyle[] = [style ?? {}, ...(style?.rules ?? []).map((rule) => rule.style)]
  return GEOMETRY_ORDER.filter((geometry) => parts.some((part) => part[geometry] !== undefined))
}

/** La geometría de las filas que no tienen otra: la de más área primero (polígono). */
function defaultGeometry(geometries: LegendGeometry[]): LegendGeometry {
  return [...geometries].reverse()[0] ?? 'polygon'
}

function ruleGeometry(
  style: SymbolStyle | undefined,
  geometries: LegendGeometry[],
  primary: LegendGeometry,
): LegendGeometry {
  // La geometría que la regla configura, si la capa la tiene; si no, la de siempre.
  return geometries.find((geometry) => style?.[geometry] !== undefined) ?? primary
}

function ruleItem(rule: ResolvedRule, index: number, geometry: LegendGeometry): LegendItem {
  return symbolItem(`rule-${index}`, rule.label, fixedSymbol(rule.symbolizer, geometry))
}

function otherItem(
  base: ResolvedSymbolizer,
  geometry: LegendGeometry,
  context: LegendContext,
): LegendItem {
  return symbolItem('other', context.t('legend.other'), fixedSymbol(base, geometry))
}

function plainItems(
  base: ResolvedSymbolizer,
  geometries: LegendGeometry[],
  label: string,
  context: LegendContext,
): LegendItem[] {
  if (geometries.length <= 1) {
    return [symbolItem('default', label, fixedSymbol(base, defaultGeometry(geometries)))]
  }
  return geometries.map((geometry) =>
    symbolItem(geometry, context.t(GEOMETRY_LABEL[geometry]), fixedSymbol(base, geometry)),
  )
}

// ---------------------------------------------------------------- Grupos por dato

/** Un grupo por cada valor calculado distinto (un `color` común cuenta una vez). */
function groupItems(
  base: ResolvedSymbolizer,
  geometries: LegendGeometry[],
  context: LegendContext,
): LegendItem[] {
  const channels = new Map<string, Channel>()
  for (const geometry of geometries.length > 0 ? geometries : ['polygon' as const]) {
    for (const channel of channelsOf(base, geometry)) {
      const key = `${channel.kind}:${JSON.stringify(channel.value)}`
      if (!channels.has(key)) channels.set(key, channel)
    }
  }
  const list = [...channels.values()]
  const paired = pairedIconChannel(list)
  return list.flatMap((channel) => {
    if (paired && channel === paired.icon) return []
    if (paired && channel === paired.color) return pairedItems(paired, base, context)
    return channelItems(channel, base, context)
  })
}

/** El color y el icono de los puntos, cuando los dos son categorías de la misma propiedad. */
interface PairedChannels {
  color: Channel & { value: StyleMatch<string> }
  icon: Channel & { value: StyleMatch<string> }
}

function pairedIconChannel(channels: Channel[]): PairedChannels | null {
  const icon = channels.find((channel) => channel.kind === 'icon' && isStyleMatch(channel.value))
  const color = channels.find(
    (channel) =>
      channel.kind === 'color' &&
      channel.geometry === 'point' &&
      isStyleMatch(channel.value) &&
      channel.value.property === icon?.value.property,
  )
  return icon && color ? ({ color, icon } as PairedChannels) : null
}

/**
 * Un solo grupo para el color y el icono de la misma propiedad (p. ej. el
 * tipo de estación): cada categoría, con su color y su icono en la misma fila.
 */
function pairedItems(
  paired: PairedChannels,
  base: ResolvedSymbolizer,
  context: LegendContext,
): LegendItem[] {
  const { color, icon } = paired
  const labels = { ...icon.value.legend?.labels, ...color.value.legend?.labels }
  const group = color.value.legend?.title ?? icon.value.legend?.title ?? color.value.property
  const id = `point-category-${color.value.property}`
  const keys = [...new Set([...Object.keys(color.value.match), ...Object.keys(icon.value.match)])]
  const symbol = fixedSymbol(base, 'point')
  const rows = [
    ...keys.map((key) => ({
      label: labels[key] ?? key,
      color: color.value.match[key] ?? color.value.default,
      icon: icon.value.match[key] ?? icon.value.default,
    })),
    { label: context.t('legend.other'), color: color.value.default, icon: icon.value.default },
  ]
  return rows.map((row, index) => ({
    ...symbolItem(`${id}-${index}`, row.label, { ...symbol, color: row.color, icon: row.icon }),
    group,
  }))
}

function channelsOf(symbolizer: ResolvedSymbolizer, geometry: LegendGeometry): Channel[] {
  const { point } = symbolizer
  const isMarker = point.type !== 'circle'
  const candidates: { kind: Channel['kind']; value: StyleValue<string | number> }[] =
    geometry === 'point'
      ? [
          { kind: 'color', value: point.color },
          { kind: 'size', value: isMarker ? point.size : point.radius },
          ...(isMarker ? [{ kind: 'icon' as const, value: point.icon }] : []),
        ]
      : geometry === 'line'
        ? [
            { kind: 'color', value: symbolizer.line.color },
            { kind: 'size', value: symbolizer.line.width },
          ]
        : [{ kind: 'color', value: symbolizer.polygon.fill }]
  return candidates.flatMap(({ kind, value }) =>
    isDataDriven(value) ? [{ geometry, kind, value } as Channel] : [],
  )
}

function channelItems(
  channel: Channel,
  base: ResolvedSymbolizer,
  context: LegendContext,
): LegendItem[] {
  const { value } = channel
  const group = value.legend?.title ?? value.property
  const id = `${channel.geometry}-${channel.kind}-${value.property}`
  const symbol = fixedSymbol(base, channel.geometry)
  if (isStyleInterpolate(value) && channel.kind === 'color') {
    return [rampItem(id, group, value as StyleInterpolate<string>, context)]
  }
  const entries = isStyleMatch(value)
    ? matchEntries(value, context)
    : isStyleSteps(value)
      ? stepsEntries(value, context)
      : sizeSamples(value as StyleInterpolate<number>, context)
  return entries.map(({ label, output }, index) => ({
    ...symbolItem(`${id}-${index}`, label, withChannel(symbol, channel, output, base)),
    ...(channel.kind === 'size' ? { size: sizeOf(channel.geometry, Number(output), base) } : {}),
    group,
  }))
}

interface Entry {
  label: string
  output: string | number
}

function matchEntries(value: StyleMatch<string | number>, context: LegendContext): Entry[] {
  const labels = value.legend?.labels ?? {}
  return [
    ...Object.entries(value.match).map(([key, output]) => ({ label: labels[key] ?? key, output })),
    { label: context.t('legend.other'), output: value.default },
  ]
}

function stepsEntries(value: StyleSteps<string | number>, context: LegendContext): Entry[] {
  const stops = sortStops(value.steps)
  const format = valueFormatter(value, context)
  const first = stops[0]
  if (!first) return [{ label: value.property, output: value.default }]
  return [
    { label: context.t('legend.classBelow', { value: format(first[0]) }), output: value.default },
    ...stops.map(([threshold, output], index) => {
      const next = stops[index + 1]
      const label = next
        ? context.t('legend.classRange', { from: format(threshold), to: format(next[0]) })
        : context.t('legend.classAbove', { value: format(threshold) })
      return { label, output }
    }),
  ]
}

/** Tamaños de ejemplo de una interpolación, de mayor a menor, con valores redondos. */
function sizeSamples(value: StyleInterpolate<number>, context: LegendContext): Entry[] {
  const stops = sortStops(value.interpolate)
  const first = stops[0]?.[0] ?? 0
  const last = stops[stops.length - 1]?.[0] ?? 0
  const format = valueFormatter(value, context)
  const samples = [
    ...new Set(SIZE_SAMPLE_DIVISORS.map((divisor) => roundNicely(last / divisor))),
  ].filter((sample) => sample > first && sample <= last)
  const inputs = samples.length > 0 ? samples : stops.map(([input]) => input).reverse()
  return inputs.map((input) => ({
    label: format(input),
    output: evaluateStyleValue(value, { [value.property]: input }, REFERENCE_ZOOM),
  }))
}

function rampItem(
  id: string,
  label: string,
  value: StyleInterpolate<string>,
  context: LegendContext,
): LegendItem {
  const stops = sortStops(value.interpolate)
  const format = valueFormatter(value, context)
  const ramp: LegendRamp = {
    type: 'ramp',
    min: stops[0]?.[0] ?? 0,
    max: stops[stops.length - 1]?.[0] ?? 0,
    colormap: Object.fromEntries(stops.map(([input, color]) => [String(input), color])),
    steps: stops.map(([input, color], index) => ({
      id: `${id}-${index}`,
      label: format(input),
      type: 'symbol',
      color,
    })),
  }
  return { id, label, type: 'ramp', ramp }
}

// ---------------------------------------------------------------- Grupos de puntos

/**
 * Lo que explica la leyenda de los grupos de puntos: su color, si depende de
 * los datos (un agregado), y las categorías del anillo. El número de puntos
 * se explica solo.
 */
function clusterItems(
  style: LayerStyle | undefined,
  cluster: ResolvedCluster,
  context: LegendContext,
): LegendItem[] {
  const symbol: LegendSymbol = {
    type: 'circle',
    color: NEUTRAL_COLOR,
    size: CLUSTER_SWATCH,
    opacity: cluster.opacity,
    strokeColor: cluster.strokeColor,
    strokeWidth: cluster.strokeWidth,
  }
  const items: LegendItem[] = []
  if (isDataDriven(cluster.color)) {
    items.push(...clusterColorItems('cluster-color', cluster.color, symbol, context))
  }
  const donut = cluster.donut
  if (donut && !hasSamePointColors(style, donut)) {
    const own = typeof style?.cluster === 'object' ? (style.cluster as ClusterStyle).donut : null
    const categories: StyleMatch<string> = {
      property: donut.property,
      match: Object.fromEntries(donut.categories.map(({ key, color }) => [key, color])),
      default: donut.otherColor,
      ...(own?.legend ? { legend: own.legend } : {}),
    }
    items.push(...clusterColorItems('cluster-donut', categories, symbol, context))
  }
  return items
}

/** Si los puntos ya se pintan con los colores del anillo: su grupo de la leyenda ya lo explica. */
function hasSamePointColors(style: LayerStyle | undefined, donut: ResolvedDonut): boolean {
  const color = style?.point?.color ?? style?.color
  if (!color || typeof color !== 'object' || !isStyleMatch(color)) return false
  const keys = Object.keys(color.match)
  return (
    color.property === donut.property &&
    color.default === donut.otherColor &&
    keys.length === donut.categories.length &&
    donut.categories.every(({ key, color: output }) => color.match[key] === output)
  )
}

function clusterColorItems(
  id: string,
  value: DataDriven<string>,
  symbol: LegendSymbol,
  context: LegendContext,
): LegendItem[] {
  const group = value.legend?.title ?? value.property
  if (isStyleInterpolate(value)) return [rampItem(id, group, value, context)]
  const entries = isStyleMatch(value) ? matchEntries(value, context) : stepsEntries(value, context)
  return entries.map(({ label, output }, index) => ({
    ...symbolItem(`${id}-${index}`, label, { ...symbol, color: String(output) }),
    group,
  }))
}

// ---------------------------------------------------------------- Mapa de calor

/** Muestras de la rampa del mapa de calor en la leyenda: de densidad 0 a 1. */
const HEATMAP_LEGEND_SAMPLES = 5

/** La rampa de la densidad, de «Baja» a «Alta», con los colores que pinta el mapa. */
function heatmapItem(
  style: LayerStyle | undefined,
  heatmap: ResolvedHeatmap,
  context: LegendContext,
): LegendItem {
  const own = typeof style?.heatmap === 'object' ? style.heatmap.legend?.title : undefined
  const label = own ?? context.t('legend.density')
  const last = HEATMAP_LEGEND_SAMPLES - 1
  const steps = Array.from({ length: HEATMAP_LEGEND_SAMPLES }, (_, index) => {
    const density = index / last
    const text =
      index === 0
        ? context.t('legend.densityLow')
        : index === last
          ? context.t('legend.densityHigh')
          : ''
    return { density, text, color: rampColor(heatmap.colors, density) }
  })
  const ramp: LegendRamp = {
    type: 'ramp',
    min: 0,
    max: 1,
    colormap: Object.fromEntries(steps.map(({ density, color }) => [String(density), color])),
    steps: steps.map(({ text, color }, index) => ({
      id: `heatmap-${index}`,
      label: text,
      type: 'symbol',
      color,
    })),
  }
  return { id: 'heatmap', label, type: 'ramp', ramp }
}

/**
 * El color de la rampa en una densidad, como color CSS. Los colores pueden ser
 * tokens (`var(--gb-*)`), que solo resuelve el navegador: entre dos paradas
 * se mezclan con `color-mix`, sin premultiplicar, como en el mapa.
 */
function rampColor(stops: [number, string][], density: number): string {
  const nextIndex = stops.findIndex(([stop]) => stop >= density)
  const next = stops[nextIndex] ?? stops[stops.length - 1]
  const previous = stops[nextIndex - 1]
  if (!next) return NEUTRAL_COLOR
  if (!previous || next[0] === density) return next[1]
  const ratio = (density - previous[0]) / (next[0] - previous[0])
  const percent = Math.round(ratio * 1000) / 10
  return `color-mix(in srgb, ${next[1]} ${percent}%, ${previous[1]})`
}

// ---------------------------------------------------------------- Símbolos

/**
 * El símbolo de una geometría con lo que es fijo. Lo que depende de los datos
 * no se puede dibujar con un solo valor: el color queda neutro y el tamaño, el
 * de por defecto.
 */
function fixedSymbol(symbolizer: ResolvedSymbolizer, geometry: LegendGeometry): LegendSymbol {
  if (geometry === 'point' && symbolizer.point.type !== 'circle') {
    return markerSymbol(symbolizer.point)
  }
  if (geometry === 'point') {
    const { point } = symbolizer
    return {
      type: 'circle',
      color: fixedColor(point.color),
      size: 2 * fixedNumber(point.radius, LAYER_STYLE_DEFAULTS.pointRadius),
      opacity: fixedNumber(point.opacity, LAYER_STYLE_DEFAULTS.pointOpacity),
      strokeColor: fixedColor(point.strokeColor),
      strokeWidth: fixedNumber(point.strokeWidth, LAYER_STYLE_DEFAULTS.pointStrokeWidth),
    }
  }
  if (geometry === 'line') {
    const { line } = symbolizer
    return {
      type: 'line',
      color: fixedColor(line.color),
      size: fixedNumber(line.width, LAYER_STYLE_DEFAULTS.lineWidth),
      opacity: fixedNumber(line.opacity, LAYER_STYLE_DEFAULTS.opacity),
      ...(line.casing
        ? { strokeColor: fixedColor(line.casing.color), strokeWidth: line.casing.width }
        : {}),
      ...(line.gradient ? { gradient: line.gradient } : {}),
    }
  }
  const { polygon } = symbolizer
  return {
    type: 'polygon',
    color: fixedColor(polygon.fill),
    size: POLYGON_SWATCH,
    opacity: 1,
    fillOpacity: fixedNumber(polygon.fillOpacity, LAYER_STYLE_DEFAULTS.fillOpacity),
    strokeColor: fixedColor(polygon.strokeColor),
    strokeWidth: fixedNumber(polygon.strokeWidth, LAYER_STYLE_DEFAULTS.polygonStrokeWidth),
    ...fixedPattern(polygon.pattern),
  }
}

/** La trama del polígono, si es fija: una que depende de los datos no se dibuja. */
function fixedPattern(
  pattern: ResolvedPolygonStyle['pattern'],
): Pick<LegendSymbol, 'pattern'> | Record<string, never> {
  if (!pattern || typeof pattern.kind !== 'string' || pattern.kind === 'none') return {}
  return { pattern: { kind: pattern.kind, color: fixedColor(pattern.color) } }
}

/**
 * Un marcador o icono con lo que es fijo: forma, borde y tamaño. Si el icono
 * depende de los datos, el marcador va sin él, y un icono suelto usa el de
 * por defecto (sin icono no habría nada que dibujar).
 */
function markerSymbol(point: ResolvedPointStyle): LegendSymbol {
  const isBare = point.type === 'icon'
  const defaultSize = isBare ? LAYER_STYLE_DEFAULTS.iconSize : LAYER_STYLE_DEFAULTS.markerSize
  return {
    type: 'marker',
    shape: point.shape,
    color: fixedColor(point.color),
    size: fixedNumber(point.size, defaultSize),
    opacity: fixedNumber(point.opacity, LAYER_STYLE_DEFAULTS.pointOpacity),
    strokeColor: fixedColor(point.strokeColor),
    strokeWidth: fixedNumber(point.strokeWidth, LAYER_STYLE_DEFAULTS.markerStrokeWidth),
    icon: fixedIcon(point.icon, isBare),
    iconColor: fixedColor(point.iconColor),
  }
}

function fixedIcon(value: StyleValue<string>, isBare: boolean): string {
  if (!isDataDriven(value)) return evaluateStyleValue(value, {}, REFERENCE_ZOOM)
  return isBare && !isStyleInterpolate(value) ? value.default : ''
}

/** El símbolo con el valor de una fila en el canal que explica su grupo. */
function withChannel(
  symbol: LegendSymbol,
  channel: Channel,
  output: string | number,
  base: ResolvedSymbolizer,
): LegendSymbol {
  if (channel.kind === 'size') {
    return { ...symbol, size: sizeOf(channel.geometry, Number(output), base) }
  }
  if (channel.kind === 'icon') return { ...symbol, icon: String(output) }
  const color = String(output)
  // Sin borde propio, el de los polígonos sigue al relleno: también aquí.
  const sameStroke =
    channel.geometry === 'polygon' &&
    JSON.stringify(base.polygon.strokeColor) === JSON.stringify(base.polygon.fill)
  return { ...symbol, color, ...(sameStroke ? { strokeColor: color } : {}) }
}

/** Tamaño en píxeles del símbolo: diámetro de los círculos, ancho de los marcadores, grosor de las líneas. */
function sizeOf(geometry: LegendGeometry, value: number, base: ResolvedSymbolizer): number {
  return geometry === 'point' && base.point.type === 'circle' ? 2 * value : value
}

function symbolItem(id: string, label: string, symbol: LegendSymbol): LegendItem {
  return { id, label, type: 'symbol', color: symbol.color, symbol }
}

// ---------------------------------------------------------------- Valores

function isDataDriven<T extends string | number>(value: StyleValue<T>): value is DataDriven<T> {
  return (
    typeof value === 'object' &&
    (isStyleMatch(value) || isStyleSteps(value) || isStyleInterpolate(value))
  )
}

function fixedColor(value: ColorValue): string {
  return isDataDriven(value) ? NEUTRAL_COLOR : evaluateStyleValue(value, {}, REFERENCE_ZOOM)
}

function fixedNumber(value: NumberValue, fallback: number): number {
  return isDataDriven(value) ? fallback : evaluateStyleValue(value, {}, REFERENCE_ZOOM)
}

function valueFormatter(
  value: { legend?: { unit?: string } },
  context: LegendContext,
): (input: number) => string {
  const unit = value.legend?.unit
  return (input) => (unit ? context.formatUnit(input, unit) : context.formatNumber(input))
}

/** Redondea a una cifra significativa (905 → 900, 226 → 200), para etiquetas legibles. */
function roundNicely(value: number): number {
  if (!(value > 0)) return 0
  const magnitude = 10 ** Math.floor(Math.log10(value))
  return Math.round(value / magnitude) * magnitude
}
