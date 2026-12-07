import type * as L from 'leaflet'
import type { GeoJsonFeature } from '@/map/types/layers'
import type { LayerStyle, StyleValue } from '@/map/types/style'
import {
  evaluateStyleValue,
  matchesFilter,
  type FeatureProperties,
} from '@/map/utils/styleExpressions'
import type {
  ResolvedLayerStyle,
  ResolvedLineStyle,
  ResolvedPointStyle,
  ResolvedPolygonStyle,
  ResolvedSymbolizer,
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

/** Estilo de los elementos de una capa, según sus propiedades y el zoom. */
export interface LeafletStyler {
  /**
   * Estilo de un elemento de `L.GeoJSON`: un círculo para los puntos y un
   * trazado para líneas y polígonos.
   */
  featureStyle(feature: GeoJsonFeature, zoom: number, isSelected?: boolean): LeafletFeatureStyle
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
 */
export function createLeafletStyler(style: ResolvedLayerStyle, opacity: number): LeafletStyler {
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

function circleStyle(
  point: ResolvedPointStyle,
  evaluate: Evaluator,
  opacity: number,
  isSelected: boolean,
): LeafletFeatureStyle {
  const radius = evaluate(point.radius)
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
