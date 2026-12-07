import type * as L from 'leaflet'
import type { GeoJsonFeature } from '@/map/types/layers'
import type { LabelPosition, LayerStyle, StyleValue } from '@/map/types/style'
import { formatLabelText } from '@/map/utils/labelText'
import type { MarkerSymbol } from '@/map/utils/markerSymbol'
import {
  evaluateStyleValue,
  isStyleZoom,
  matchesFilter,
  sortStops,
  type FeatureProperties,
} from '@/map/utils/styleExpressions'
import {
  SELECTED_MARKER,
  type ResolvedLabelStyle,
  type ResolvedLayerStyle,
  type ResolvedLineStyle,
  type ResolvedPointStyle,
  type ResolvedPolygonStyle,
  type ResolvedSymbolizer,
} from './resolve'

/**
 * Traducción pura de un `ResolvedLayerStyle` a opciones de Leaflet. Leaflet
 * pide el estilo elemento a elemento, así que aquí se evalúan en JS los
 * valores calculados y las reglas, con la misma semántica que sus
 * expresiones en MapLibre.
 */

/** Clase de los trazados con estilo de `LayerStyle`: su selección no la pinta el CSS de GBMap. */
export const STYLED_FEATURE_CLASS = 'gb-feature--styled'

/** Aspecto del elemento seleccionado, relativo a su estilo (el mismo que en MapLibre). */
const SELECTED = {
  /** Píxeles que crecen el radio y el grosor. */
  grow: 2,
  /** Cuánto más opaco es el relleno del polígono seleccionado. */
  fillOpacityBoost: 0.15,
  strokeColor: '#ffffff',
  strokeWidth: 2,
}

/** Geometría con que se pinta una sub-capa MVT en Leaflet. */
export type VectorTileGeometry = 'point' | 'line' | 'polygon'

/** Opciones de un elemento de Leaflet: trazado o círculo. */
export type LeafletFeatureStyle = L.PathOptions & { radius?: number }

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
}

/** Estilo de los elementos de una capa, según sus propiedades y el zoom. */
export interface LeafletStyler {
  /**
   * Estilo de un elemento de `L.GeoJSON`: un círculo para los puntos y un
   * trazado para líneas y polígonos.
   */
  featureStyle(feature: GeoJsonFeature, zoom: number, isSelected?: boolean): LeafletFeatureStyle
  /**
   * Cómo se pinta un punto: un círculo o, con `type: 'marker'` o `'icon'`, un
   * marcador. Para un marcador, `featureStyle` da su aproximación como círculo.
   */
  pointSymbol(feature: GeoJsonFeature, zoom: number, isSelected?: boolean): LeafletPointSymbol
  /**
   * Etiqueta de un elemento, o `null` si no tiene, si su texto queda vacío o
   * si el zoom no llega a su `minZoom`.
   */
  label(feature: GeoJsonFeature, zoom: number): LeafletLabelStyle | null
  /** Estilo de un elemento de tesela MVT (`leaflet.vectorgrid`), con la geometría de su sub-capa. */
  vectorTileStyle(
    properties: FeatureProperties,
    zoom: number,
    geometry: VectorTileGeometry,
  ): LeafletFeatureStyle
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

  return {
    featureStyle(feature, zoom, isSelected = false) {
      const properties = feature.properties ?? {}
      const symbolizer = symbolizerFor(properties)
      const evaluate = evaluatorFor(properties, zoom)
      switch (feature.geometry?.type) {
        case 'Point':
        case 'MultiPoint':
          return circleStyle(symbolizer.point, evaluate, opacity, isSelected)
        case 'LineString':
        case 'MultiLineString':
          return lineStyle(symbolizer.line, evaluate, opacity, isSelected)
        default:
          return polygonStyle(symbolizer.polygon, evaluate, opacity, isSelected)
      }
    },
    pointSymbol(feature, zoom, isSelected = false) {
      const properties = feature.properties ?? {}
      const point = symbolizerFor(properties).point
      const evaluate = evaluatorFor(properties, zoom)
      if (point.type === 'circle') {
        return { type: 'circle', style: circleStyle(point, evaluate, opacity, isSelected) }
      }
      const marker = markerStyle(point, evaluate, opacity, isSelected, style.selectionColor)
      return { type: 'marker', marker }
    },
    label(feature, zoom) {
      const properties = feature.properties ?? {}
      const label = symbolizerFor(properties).label
      if (!label || zoom < label.minZoom) return null
      return labelStyle(label, evaluatorFor(properties, zoom), properties, locale)
    },
    vectorTileStyle(properties, zoom, geometry) {
      const symbolizer = symbolizerFor(properties)
      const evaluate = evaluatorFor(properties, zoom)
      if (geometry === 'point') return circleStyle(symbolizer.point, evaluate, opacity, false)
      if (geometry === 'line') return lineStyle(symbolizer.line, evaluate, opacity, false)
      return polygonStyle(symbolizer.polygon, evaluate, opacity, false)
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

function markerStyle(
  point: ResolvedPointStyle,
  evaluate: Evaluator,
  opacity: number,
  isSelected: boolean,
  selectionColor: string,
): LeafletMarkerStyle {
  const baseSize = markerBaseSize(point.size, evaluate)
  const isZoomSize = typeof point.size === 'object' && isStyleZoom(point.size)
  const strokeWidth = evaluate(point.strokeWidth)
  return {
    symbol: {
      shape: point.shape,
      size: isSelected ? baseSize + SELECTED_MARKER.grow : baseSize,
      color: evaluate(point.color),
      strokeColor: isSelected ? SELECTED_MARKER.strokeColor : evaluate(point.strokeColor),
      strokeWidth: isSelected ? Math.max(SELECTED_MARKER.strokeWidth, strokeWidth) : strokeWidth,
      icon: evaluate(point.icon),
      iconColor: evaluate(point.iconColor),
      anchor: point.anchor,
      glow: isSelected ? selectionColor : '',
    },
    scale: isZoomSize && baseSize > 0 ? evaluate(point.size) / baseSize : 1,
    rotation: evaluate(point.rotation),
    opacity: evaluate(point.opacity) * opacity,
  }
}

function labelStyle(
  label: ResolvedLabelStyle,
  evaluate: Evaluator,
  properties: FeatureProperties,
  locale: string,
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
  }
}

function circleStyle(
  point: ResolvedPointStyle,
  evaluate: Evaluator,
  opacity: number,
  isSelected: boolean,
): LeafletFeatureStyle {
  // Un marcador sin `L.marker` (teselas MVT) se aproxima con un círculo de su ancho.
  const radius = point.type === 'circle' ? evaluate(point.radius) : evaluate(point.size) / 2
  const strokeWidth = evaluate(point.strokeWidth)
  const weight = isSelected ? Math.max(SELECTED.strokeWidth, strokeWidth) : strokeWidth
  return {
    className: STYLED_FEATURE_CLASS,
    radius: isSelected ? radius + SELECTED.grow : radius,
    fill: true,
    fillColor: evaluate(point.color),
    fillOpacity: evaluate(point.opacity) * opacity,
    stroke: weight > 0,
    color: isSelected ? SELECTED.strokeColor : evaluate(point.strokeColor),
    weight,
    opacity: evaluate(point.strokeOpacity) * opacity,
  }
}

function lineStyle(
  line: ResolvedLineStyle,
  evaluate: Evaluator,
  opacity: number,
  isSelected: boolean,
): LeafletFeatureStyle {
  const width = evaluate(line.width)
  return {
    className: STYLED_FEATURE_CLASS,
    fill: false,
    stroke: true,
    color: evaluate(line.color),
    weight: isSelected ? width + SELECTED.grow : width,
    opacity: evaluate(line.opacity) * opacity,
    dashArray: dashArray(line.dash, width),
    lineCap: line.cap,
    lineJoin: line.join,
  }
}

function polygonStyle(
  polygon: ResolvedPolygonStyle,
  evaluate: Evaluator,
  opacity: number,
  isSelected: boolean,
): LeafletFeatureStyle {
  const strokeWidth = evaluate(polygon.strokeWidth)
  const weight = isSelected ? strokeWidth + SELECTED.grow : strokeWidth
  const fillOpacity = evaluate(polygon.fillOpacity)
  return {
    className: STYLED_FEATURE_CLASS,
    fill: true,
    fillColor: evaluate(polygon.fill),
    fillOpacity:
      (isSelected ? Math.min(1, fillOpacity + SELECTED.fillOpacityBoost) : fillOpacity) * opacity,
    stroke: weight > 0,
    color: evaluate(polygon.strokeColor),
    weight,
    opacity: evaluate(polygon.strokeOpacity) * opacity,
    dashArray: dashArray(polygon.strokeDash, strokeWidth),
    lineJoin: 'round',
  }
}
