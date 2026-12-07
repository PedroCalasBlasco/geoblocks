import type { GeoJSONOptions, LayerConfig } from '@/map/types/layers'
import type { LegendContext, LegendItem } from '@/map/types/legend'
import { featureGeometries, legendFromStyle, type LegendGeometry } from './fromStyle'

/**
 * Leyenda de una capa vectorial (GeoJSON, TopoJSON, KML, WFS o MVT): sale de
 * su `LayerConfig.style` con {@link legendFromStyle}. Sin estilo, una fila
 * con el símbolo por defecto, del mismo color que pinta el mapa.
 *
 * @param layer - Capa vectorial.
 * @param label - Texto de la fila cuando la capa tiene un solo símbolo.
 * @param context - Textos y formatos en el idioma activo.
 */
export function generateVectorLegend(
  layer: LayerConfig,
  label: string,
  context?: LegendContext,
): Promise<LegendItem[]> {
  return Promise.resolve(
    legendFromStyle(layer.style, { label, geometries: inlineGeometries(layer), context }),
  )
}

/** Las geometrías de los datos, si van dentro de la capa (un GeoJSON ya cargado). */
function inlineGeometries(layer: LayerConfig): LegendGeometry[] | undefined {
  if (layer.type !== 'geojson') return undefined
  const { data } = layer.options as GeoJSONOptions
  return typeof data === 'object' && Array.isArray(data.features)
    ? featureGeometries(data.features)
    : undefined
}
