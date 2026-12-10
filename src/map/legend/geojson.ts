import type { LayerConfig } from '@/map/types/layers'
import type {
  LegendAdapter,
  LegendCapabilities,
  LegendContext,
  LegendItem,
} from '@/map/types/legend'
import { generateVectorLegend } from './vector'

/**
 * GeoJSON, TopoJSON y KML: la leyenda sale de su `LayerConfig.style` (ver
 * `generateVectorLegend`), con el nombre de la capa como texto cuando hay un
 * solo símbolo. Comparten la lógica, igual que `detectGeoJSONCapabilities`
 * en `src/map/layers/capabilities.ts`.
 */
function generateGeoJsonLikeLegend(
  layer: LayerConfig,
  context?: LegendContext,
): Promise<LegendItem[]> {
  return generateVectorLegend(layer, layer.name, context)
}

function getGeoJsonLikeCapabilities(): LegendCapabilities {
  return { canGenerateLegend: true, source: 'auto', isEditable: true, supportsGroups: false }
}

export const geoJsonLegendAdapter: LegendAdapter = {
  name: 'GeoJSON',
  supports: 'geojson',
  canHandle: (layer) => layer.type === 'geojson',
  generateLegend: generateGeoJsonLikeLegend,
  getCapabilities: getGeoJsonLikeCapabilities,
}

export const topoJsonLegendAdapter: LegendAdapter = {
  name: 'TopoJSON',
  supports: 'topojson',
  canHandle: (layer) => layer.type === 'topojson',
  generateLegend: generateGeoJsonLikeLegend,
  getCapabilities: getGeoJsonLikeCapabilities,
}

export const kmlLegendAdapter: LegendAdapter = {
  name: 'KML',
  supports: 'kml',
  canHandle: (layer) => layer.type === 'kml',
  generateLegend: generateGeoJsonLikeLegend,
  getCapabilities: getGeoJsonLikeCapabilities,
}
