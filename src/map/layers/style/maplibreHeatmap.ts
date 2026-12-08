import type { ExpressionSpecification, LayerSpecification } from 'maplibre-gl'
import type { StyleValue } from '@/map/types/style'
import { isStyleZoom } from '@/map/utils/styleExpressions'
import type { ResolvedHeatmap } from './heatmap'
import { toMaplibreValue, type PaintValue } from './maplibreValues'

/**
 * Mapa de calor en MapLibre: su capa `heatmap` nativa, que calcula la
 * densidad igual que `utils/heatmap.ts` en Leaflet.
 */

/** Dónde se pinta el mapa de calor. */
export interface MaplibreHeatmapTarget {
  /** Fuente de la capa (y sub-capa en MVT). */
  base: Record<string, string>
  /** Prefijo del id de la capa. */
  prefix: string
  /** Opacidad de la capa, que multiplica la del mapa de calor. */
  opacity: number
}

/** Solo los puntos entran en el mapa de calor. */
const ONLY_POINTS: ExpressionSpecification = ['==', ['geometry-type'], 'Point']

/**
 * La capa del mapa de calor.
 *
 * @param heatmap - Mapa de calor resuelto.
 * @param target - Fuente, prefijo y opacidad.
 * @returns La capa, que deja de verse desde `maxZoom`.
 */
export function heatmapLayer(
  heatmap: ResolvedHeatmap,
  target: MaplibreHeatmapTarget,
): LayerSpecification {
  const ramp = heatmap.colors.flatMap(([density, color]) => [density, color])
  return {
    id: `${target.prefix}-heatmap`,
    type: 'heatmap',
    ...target.base,
    filter: ONLY_POINTS,
    ...(heatmap.maxZoom !== null ? { maxzoom: heatmap.maxZoom } : {}),
    paint: {
      'heatmap-radius': toMaplibreValue(heatmap.radius),
      'heatmap-weight': nonNegative(heatmap.weight),
      'heatmap-intensity': toMaplibreValue(heatmap.intensity),
      'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], ...ramp],
      'heatmap-opacity': toMaplibreValue(heatmap.opacity, (value) => scaled(value, target.opacity)),
    },
  } as LayerSpecification
}

/**
 * El peso, sin negativos (Leaflet los cuenta como 0). Con zoom, se recorta
 * cada parada: `['zoom']` tiene que quedar en la expresión de fuera.
 */
function nonNegative(weight: StyleValue<number>): PaintValue {
  if (typeof weight === 'object' && isStyleZoom(weight)) {
    return toMaplibreValue(weight, (value) => atLeastZero(value))
  }
  return atLeastZero(toMaplibreValue(weight))
}

function atLeastZero(value: PaintValue): PaintValue {
  return typeof value === 'number' ? Math.max(0, value) : (['max', 0, value] as PaintValue)
}

function scaled(value: PaintValue, factor: number): PaintValue {
  if (factor === 1) return value
  return typeof value === 'number' ? value * factor : (['*', value, factor] as PaintValue)
}
