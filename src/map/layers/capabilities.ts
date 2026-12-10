import type {
  FramesOptions,
  LayerCapabilities,
  LayerConfig,
  WFSOptions,
  WMSOptions,
} from '@/map/types/layers'

/**
 * Detección de capacidades por tipo de capa. No dependen del motor de mapas
 * (solo inspeccionan `layer.options`/`layer.type`), así que Leaflet y
 * MapLibre comparten exactamente estas mismas funciones.
 */

export function detectGeoJSONCapabilities(_layer: LayerConfig): LayerCapabilities {
  return { isTemporal: false, isEditable: false, hasFilters: false, hasSearch: false }
}

export function detectWMSCapabilities(layer: LayerConfig): LayerCapabilities {
  const options = layer.options as WMSOptions
  const isTemporal = Boolean(options.time) || options.layers.toLowerCase().includes('time')
  return {
    isTemporal,
    isEditable: false,
    hasFilters: false,
    hasSearch: false,
    timeRange: options.time
      ? { start: new Date(options.time), end: new Date(), step: 24 }
      : undefined,
  }
}

export function detectWFSCapabilities(layer: LayerConfig): LayerCapabilities {
  const options = layer.options as WFSOptions
  return {
    isTemporal: false,
    isEditable: options.editable ?? false,
    hasFilters: Boolean(options.cql_filter),
    hasSearch: true,
  }
}

export function detectTilesCapabilities(_layer: LayerConfig): LayerCapabilities {
  return { isTemporal: false, isEditable: false, hasFilters: false, hasSearch: false }
}

/** Milisegundos de una hora: el paso de `timeRange` va en horas. */
const HOUR_MS = 3_600_000

/**
 * Una capa `'frames'` es temporal: su rango va del primer al último
 * fotograma, con el paso medio entre ellos.
 */
export function detectFramesCapabilities(layer: LayerConfig): LayerCapabilities {
  const times = ((layer.options as FramesOptions).frames ?? [])
    .map((frame) => new Date(frame.time))
    .filter((time) => !Number.isNaN(time.getTime()))
  const start = times[0]
  const end = times.at(-1)
  return {
    isTemporal: true,
    isEditable: false,
    hasFilters: false,
    hasSearch: false,
    timeRange:
      start && end
        ? {
            start,
            end,
            step:
              times.length > 1
                ? (end.getTime() - start.getTime()) / (times.length - 1) / HOUR_MS
                : 0,
          }
        : undefined,
  }
}

/** Despacha a la función de detección correspondiente según `layer.type`. */
export function detectCapabilities(layer: LayerConfig): LayerCapabilities {
  switch (layer.type) {
    // TopoJSON/KML se convierten a GeoJSON antes de renderizarse, y MVT es
    // vectorial igual que GeoJSON solo que servido por teselas: los tres son
    // datos estáticos sin capacidades de servidor (edición, filtros,
    // búsqueda), así que comparten la misma detección.
    case 'geojson':
    case 'topojson':
    case 'kml':
    case 'mvt':
      return detectGeoJSONCapabilities(layer)
    case 'wms':
      return detectWMSCapabilities(layer)
    case 'wfs':
      return detectWFSCapabilities(layer)
    // WMTS/COG son, para efectos de capacidades, indistinguibles de Tiles:
    // teselas/imagen ráster estáticas, sin edición/filtros/búsqueda. Un campo
    // de vectores (`vectorfield`) es una imagen que se calcula en el cliente.
    case 'tiles':
    case 'wmts':
    case 'cog':
    case 'vectorfield':
      return detectTilesCapabilities(layer)
    case 'frames':
      return detectFramesCapabilities(layer)
  }
}
