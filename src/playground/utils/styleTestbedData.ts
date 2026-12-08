import type { Feature, LineString, Point, Polygon } from 'geojson'
import { defined } from '@/core/utils/defined'
import type {
  FramesOptions,
  GeoJsonFeatureCollection,
  TilesOptions,
  VectorFieldOptions,
} from '@/map/types/layers'
import { createWindField } from './windField'
import { createRadarFrames, createRadarLegend } from './radarFrames'

/**
 * Datos sintéticos del banco de pruebas de estilos: una cuenca inventada en
 * torno a Zaragoza con estaciones (puntos), ríos (líneas) y subcuencas
 * (polígonos). Las propiedades están pensadas para probar cada forma de
 * `StyleValue`: categorías (`kind`, `alert`), números para rampas (`flow`,
 * `order`, `precipitation`), el aviso como número para agregarlo en los
 * grupos (`alertLevel`, de 0 a 3), ángulos para girar marcadores (`wind`) y huecos
 * (`flow` ausente en algunas estaciones).
 */

/** Centro y zoom con los que se encuadran los datos de ejemplo. */
export const TESTBED_CENTER: [number, number] = [41.62, -0.9]
export const TESTBED_ZOOM = 8

/** Esquina suroeste de la malla de subcuencas, y tamaño de cada celda en grados. */
const GRID_ORIGIN: [number, number] = [-1.8, 41.2]
const CELL_WIDTH = 0.6
const CELL_HEIGHT = 0.4
const GRID_COLUMNS = 3
const GRID_ROWS = 2

/** Precipitación acumulada (mm) de cada subcuenca, por filas de sur a norte. */
const BASIN_PRECIPITATION = [12, 38, 74, 5, 120, 56]
const BASIN_NAMES = ['Huerva', 'Jalón bajo', 'Ginel', 'Arba', 'Gállego', 'Cinca bajo']

/** Niveles de aviso de menos a más grave: su posición es `alertLevel`. */
const ALERT_ORDER = ['normal', 'amarillo', 'naranja', 'rojo'] as const

interface StationSeed {
  name: string
  lng: number
  lat: number
  kind: 'aforo' | 'pluviometro' | 'embalse'
  alert: (typeof ALERT_ORDER)[number]
  /** Caudal en m³/s; sin él, la estación no mide caudal (prueba el `default`). */
  flow?: number
}

const STATIONS: StationSeed[] = [
  { name: 'Zaragoza', lng: -0.88, lat: 41.65, kind: 'aforo', alert: 'naranja', flow: 640 },
  { name: 'Alagón', lng: -1.12, lat: 41.77, kind: 'aforo', alert: 'amarillo', flow: 410 },
  { name: 'Gallur', lng: -1.32, lat: 41.87, kind: 'aforo', alert: 'normal', flow: 220 },
  { name: 'Fuentes de Ebro', lng: -0.63, lat: 41.51, kind: 'aforo', alert: 'rojo', flow: 905 },
  { name: 'Quinto', lng: -0.5, lat: 41.42, kind: 'aforo', alert: 'naranja', flow: 780 },
  { name: 'Zuera', lng: -0.79, lat: 41.87, kind: 'aforo', alert: 'normal', flow: 45 },
  { name: 'Calatayud', lng: -1.64, lat: 41.35, kind: 'aforo', alert: 'normal', flow: 12 },
  { name: 'Ejea', lng: -1.14, lat: 41.95, kind: 'pluviometro', alert: 'amarillo' },
  { name: 'Leciñena', lng: -0.6, lat: 41.8, kind: 'pluviometro', alert: 'normal' },
  { name: 'Cariñena', lng: -1.22, lat: 41.34, kind: 'pluviometro', alert: 'rojo' },
  { name: 'Belchite', lng: -0.75, lat: 41.3, kind: 'pluviometro', alert: 'normal' },
  { name: 'La Loteta', lng: -1.27, lat: 41.82, kind: 'embalse', alert: 'normal', flow: 30 },
  { name: 'Mezalocha', lng: -1.08, lat: 41.42, kind: 'embalse', alert: 'amarillo', flow: 8 },
]

interface RiverSeed {
  name: string
  /** Orden de Strahler: 1 (cabecera) a 4 (eje principal). */
  order: number
  flow: number
  coordinates: [number, number][]
}

const RIVERS: RiverSeed[] = [
  {
    name: 'Ebro',
    order: 4,
    flow: 640,
    coordinates: [
      [-1.8, 41.98],
      [-1.32, 41.87],
      [-1.12, 41.77],
      [-0.88, 41.65],
      [-0.63, 41.51],
      [-0.5, 41.42],
      [0, 41.3],
    ],
  },
  {
    name: 'Gállego',
    order: 3,
    flow: 45,
    coordinates: [
      [-0.62, 42],
      [-0.79, 41.87],
      [-0.86, 41.72],
      [-0.88, 41.65],
    ],
  },
  {
    name: 'Jalón',
    order: 3,
    flow: 18,
    coordinates: [
      [-1.8, 41.3],
      [-1.64, 41.35],
      [-1.38, 41.5],
      [-1.2, 41.66],
      [-1.12, 41.77],
    ],
  },
  {
    name: 'Huerva',
    order: 2,
    flow: 3,
    coordinates: [
      [-1.08, 41.2],
      [-1.08, 41.42],
      [-0.96, 41.56],
      [-0.88, 41.65],
    ],
  },
  {
    name: 'Arba',
    order: 2,
    flow: 6,
    coordinates: [
      [-1.14, 42],
      [-1.14, 41.95],
      [-1.25, 41.88],
      [-1.32, 41.87],
    ],
  },
  {
    name: 'Ginel',
    order: 1,
    flow: 0.4,
    coordinates: [
      [-0.6, 41.2],
      [-0.66, 41.36],
      [-0.63, 41.51],
    ],
  },
]

/** Paso entre las direcciones del viento de dos estaciones seguidas: las reparte sin repetirse. */
const WIND_STEP = 47
const FULL_TURN = 360

/** Una estación, con una dirección del viento sintética (grados desde el norte) para girar marcadores. */
function stationFeature(seed: StationSeed, index: number): Feature<Point> {
  const { lng, lat, ...rest } = seed
  const properties = {
    ...rest,
    alertLevel: ALERT_ORDER.indexOf(seed.alert),
    wind: (index * WIND_STEP) % FULL_TURN,
  }
  return { type: 'Feature', properties, geometry: { type: 'Point', coordinates: [lng, lat] } }
}

function riverFeature({ coordinates, ...properties }: RiverSeed): Feature<LineString> {
  return { type: 'Feature', properties, geometry: { type: 'LineString', coordinates } }
}

function basinFeature(index: number): Feature<Polygon> {
  const column = index % GRID_COLUMNS
  const row = Math.floor(index / GRID_COLUMNS)
  const west = GRID_ORIGIN[0] + column * CELL_WIDTH
  const south = GRID_ORIGIN[1] + row * CELL_HEIGHT
  const east = west + CELL_WIDTH
  const north = south + CELL_HEIGHT
  return {
    type: 'Feature',
    properties: {
      name: BASIN_NAMES[index],
      precipitation: BASIN_PRECIPITATION[index],
      // Superficie aproximada en km², para el JSON de ejemplo.
      area: Math.round(CELL_WIDTH * 84 * CELL_HEIGHT * 111),
    },
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [west, south],
          [east, south],
          [east, north],
          [west, north],
          [west, south],
        ],
      ],
    },
  }
}

function collection(features: Feature[]): GeoJsonFeatureCollection {
  return { type: 'FeatureCollection', features } as GeoJsonFeatureCollection
}

/** Puntos del conjunto de rendimiento: los que el plan marca como límite a comprobar en Leaflet. */
export const STRESS_POINT_COUNT = 10_000
/** Semilla del generador: los mismos puntos en cada carga, para comparar tiempos. */
const STRESS_SEED = 20_261_207
const STATION_KINDS = ['aforo', 'pluviometro', 'embalse'] as const
const ALERT_LEVELS = ['normal', 'normal', 'normal', 'amarillo', 'naranja', 'rojo'] as const
/** Caudal máximo de los puntos de rendimiento, en m³/s. */
const STRESS_MAX_FLOW = 1000

/** Generador pseudoaleatorio con semilla (mulberry32): rápido y repetible. */
function seededRandom(seed: number): () => number {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296
  }
}

/** Puntos repartidos por la malla de subcuencas, con tipo, aviso y caudal, para medir el rendimiento. */
function stressPoints(count: number): Feature<Point>[] {
  const random = seededRandom(STRESS_SEED)
  function pick<T>(items: readonly T[]): T {
    return defined(items[Math.floor(random() * items.length)], 'elemento de la lista')
  }
  return Array.from({ length: count }, (_, index) => {
    // En el orden de siempre: primero el tipo y después el aviso, para que salgan los mismos puntos.
    const kind = pick(STATION_KINDS)
    return stressPoint(index, kind, pick(ALERT_LEVELS), random)
  })
}

function stressPoint(
  index: number,
  kind: StationSeed['kind'],
  alert: StationSeed['alert'],
  random: () => number,
): Feature<Point> {
  return {
    type: 'Feature',
    properties: {
      name: `Punto ${index + 1}`,
      kind,
      alert,
      alertLevel: ALERT_ORDER.indexOf(alert),
      // Muchos caudales pequeños y pocos grandes, como en un río de verdad.
      flow: Math.round(STRESS_MAX_FLOW * random() ** 3 * 10) / 10,
    },
    geometry: {
      type: 'Point',
      coordinates: [
        GRID_ORIGIN[0] + random() * CELL_WIDTH * GRID_COLUMNS,
        GRID_ORIGIN[1] + random() * CELL_HEIGHT * GRID_ROWS,
      ],
    },
  }
}

/** Esquinas suroeste y noreste de la zona de los datos, `[lng, lat]`, para encuadrar las miniaturas. */
export const TESTBED_BOUNDS: [[number, number], [number, number]] = [
  GRID_ORIGIN,
  [GRID_ORIGIN[0] + CELL_WIDTH * GRID_COLUMNS, GRID_ORIGIN[1] + CELL_HEIGHT * GRID_ROWS],
]

/**
 * Conjuntos vectoriales que puede usar un preset. `mixed` junta los tres en una
 * sola capa; `stress`, 10 000 puntos para medir el rendimiento.
 */
export type VectorDataset = 'stations' | 'rivers' | 'basins' | 'mixed' | 'stress'

/**
 * Datos de un preset: un conjunto vectorial, `raster` (teselas de imagen, para
 * `LayerStyle.raster`), `wind` (un campo de vectores, para `LayerStyle.particles`)
 * o `storm` (fotogramas de radar, para `LayerStyle.frames`).
 */
export type TestbedDataset = VectorDataset | ImageDataset

/** Los conjuntos que no son datos vectoriales, sino una capa de imagen. */
export type ImageDataset = 'raster' | 'wind' | 'storm'

/**
 * Teselas de la capa `raster`: OpenTopoMap, con colores variados (relieve,
 * agua, vegetación) en los que se notan bien los ajustes de color.
 */
export const TESTBED_RASTER_TILES: TilesOptions = {
  url: 'https://tile.opentopomap.org/{z}/{x}/{y}.png',
  attribution: '© OpenTopoMap (CC-BY-SA)',
  maxZoom: 17,
}

/** Campo de vectores de la capa `wind`: el viento sintético de `windField.ts`. */
/** La rejilla del viento sintético, aparte para resumir sus velocidades en los controles. */
export const TESTBED_WIND_GRID = createWindField()

export const TESTBED_WIND: VectorFieldOptions = {
  data: TESTBED_WIND_GRID,
  attribution: 'Viento sintético',
}

/** Fotogramas de la capa `storm`: el radar sintético de `radarFrames.ts`, a media tormenta. */
export const TESTBED_STORM: FramesOptions = {
  frames: createRadarFrames(),
  current: 6,
  legend: createRadarLegend(),
  attribution: 'Radar sintético',
}

/** La capa de cada conjunto de imagen, y cómo se escriben sus opciones en el código de ejemplo. */
export const TESTBED_IMAGE_LAYERS = {
  raster: {
    type: 'tiles',
    options: TESTBED_RASTER_TILES,
    code: `{ url: '${TESTBED_RASTER_TILES.url}' }`,
  },
  wind: { type: 'vectorfield', options: TESTBED_WIND, code: '{ data: wind }' },
  storm: {
    type: 'frames',
    options: TESTBED_STORM,
    code: '{ frames: radar, current: 6, legend: radarLegend }',
  },
} as const

/** Si el conjunto es una capa de imagen (teselas o campo de vectores), no unos datos vectoriales. */
export function isRasterDataset(dataset: TestbedDataset): dataset is ImageDataset {
  return dataset === 'raster' || dataset === 'wind' || dataset === 'storm'
}

const stations = STATIONS.map(stationFeature)
const rivers = RIVERS.map(riverFeature)
const basins = Array.from({ length: GRID_COLUMNS * GRID_ROWS }, (_, index) => basinFeature(index))

export const TESTBED_DATA: Record<VectorDataset, GeoJsonFeatureCollection> = {
  stations: collection(stations),
  rivers: collection(rivers),
  basins: collection(basins),
  // Primero polígonos y después puntos, para que en Leaflet los puntos queden encima.
  mixed: collection([...basins, ...rivers, ...stations]),
  stress: collection(stressPoints(STRESS_POINT_COUNT)),
}

/** Nombre legible de cada conjunto, para el selector del banco de pruebas. */
export const TESTBED_DATASET_LABELS: Record<TestbedDataset, string> = {
  stations: 'Estaciones (puntos)',
  rivers: 'Ríos (líneas)',
  basins: 'Subcuencas (polígonos)',
  mixed: 'Todo en una capa',
  stress: '10 000 puntos (rendimiento)',
  raster: 'Teselas ráster (OpenTopoMap)',
  wind: 'Viento (campo de vectores)',
  storm: 'Radar (fotogramas)',
}
