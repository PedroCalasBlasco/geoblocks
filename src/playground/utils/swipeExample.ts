import type { GeoJsonFeature, GeoJsonFeatureCollection, LayerConfig } from '@/map/types/layers'

/**
 * Datos sintéticos de la demo de `GBMapSwipe` (sin backend): un tramo del
 * Tajo en la vega de Aranjuez con su cauce ordinario y la mancha de una
 * crecida, más una ortofoto de teselas para comparar también una capa ráster.
 */

/** Vista inicial: la vega del Tajo aguas abajo de Aranjuez. */
export const SWIPE_CENTER: [number, number] = [40.045, -3.66]
export const SWIPE_ZOOM = 12

/** Eje del río, de este a oeste ([lng, lat]). */
const RIVER_AXIS: [number, number][] = [
  [-3.56, 40.036],
  [-3.585, 40.043],
  [-3.61, 40.038],
  [-3.635, 40.047],
  [-3.66, 40.041],
  [-3.685, 40.05],
  [-3.71, 40.044],
  [-3.735, 40.052],
  [-3.76, 40.046],
]
/** Medio ancho del cauce ordinario y de la mancha de la crecida, en grados de latitud. */
const CHANNEL_HALF_WIDTH = 0.0012
const FLOOD_HALF_WIDTHS = [0.004, 0.007, 0.009, 0.006, 0.011, 0.008, 0.005, 0.009, 0.006]

/** Un polígono alrededor del eje, con un medio ancho por vértice. */
function bandAround(
  axis: [number, number][],
  halfWidths: (index: number) => number,
): GeoJsonFeature['geometry'] {
  const north = axis.map(([lng, lat], index) => [lng, lat + halfWidths(index)])
  const south = axis.map(([lng, lat], index) => [lng, lat - halfWidths(index)]).reverse()
  const ring = [...north, ...south]
  return { type: 'Polygon', coordinates: [[...ring, ring[0] ?? [0, 0]]] }
}

const channel: GeoJsonFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'Cauce ordinario del Tajo' },
      geometry: bandAround(RIVER_AXIS, () => CHANNEL_HALF_WIDTH),
    },
  ],
}

const flood: GeoJsonFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'Zona inundada', area: 18.4 },
      geometry: bandAround(RIVER_AXIS, (index) => FLOOD_HALF_WIDTHS[index] ?? CHANNEL_HALF_WIDTH),
    },
    {
      type: 'Feature',
      properties: { name: 'Estación de aforo (inundada)' },
      geometry: { type: 'Point', coordinates: [-3.635, 40.053] },
    },
    {
      type: 'Feature',
      properties: { name: 'Camino cortado' },
      geometry: { type: 'Point', coordinates: [-3.705, 40.036] },
    },
  ],
}

/** Capas de la demo, de abajo arriba. */
export const swipeLayers: LayerConfig[] = [
  {
    id: 'flood-imagery',
    name: 'Ortofoto (después)',
    type: 'tiles',
    visible: true,
    options: {
      // El servicio de Esri usa el orden z/y/x en la ruta (al revés que el resto).
      url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      attribution: 'Tiles &copy; Esri',
    },
  },
  {
    id: 'channel',
    name: 'Cauce ordinario',
    type: 'geojson',
    visible: true,
    options: { data: channel },
  },
  {
    id: 'flood',
    name: 'Mancha de inundación',
    type: 'geojson',
    visible: true,
    options: { data: flood },
  },
]

/** Lo que compara la demo: el cauce antes, la crecida y la ortofoto después. */
export const SWIPE_LEFT_LAYERS = ['channel']
export const SWIPE_RIGHT_LAYERS = ['flood-imagery', 'flood']
