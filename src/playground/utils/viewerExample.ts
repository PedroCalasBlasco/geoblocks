import type { GeoJsonFeature, GeoJsonFeatureCollection, LayerConfig } from '@/map/types/layers'
import type { TableColumn } from '@/table/types/table'
import { DEMO_TABLE_COLUMNS, DEMO_TABLE_STATIONS, type DemoStation } from './tableExample'

/**
 * Datos del visor de ejemplo (`AppShellDemo`): las estaciones de la tabla
 * de ejemplo puestas en el mapa, para enlazar la tabla del panel inferior
 * con sus puntos. Sintéticos y autónomos, como el resto del playground.
 */

/** Propiedades de cada punto: lo que piden el estilo y el tooltip. */
// Extiende `Record`: las propiedades de un `GeoJsonFeature` admiten cualquier clave.
export interface ViewerStationProperties extends Record<string, unknown> {
  code: string
  name: string
  alert: DemoStation['alert']
}

/** Id de la capa de estaciones en el mapa del visor. */
export const VIEWER_LAYER_ID = 'viewer-stations'

/** Posición aproximada de cada estación de ejemplo, en EPSG:4326 (`[lng, lat]`). */
const POSITIONS: Record<string, [number, number]> = {
  '3E01': [-4.83, 39.96],
  '3E02': [-3.6, 40.03],
  '3E14': [-4.03, 39.86],
  '3E21': [-2.83, 40.37],
  '3A05': [-3.36, 40.48],
  '3A11': [-3.16, 40.63],
  '3B02': [-3.52, 40.12],
  '3B09': [-4.7, 40.66],
  '3C07': [-4.01, 40.29],
  '3C12': [-3.86, 40.32],
  '3D03': [-4.4, 40.17],
  '3D10': [-4.62, 40.74],
}

/** Las estaciones del visor: las de la tabla de ejemplo que tienen posición. */
export const VIEWER_STATIONS: DemoStation[] = DEMO_TABLE_STATIONS.filter(
  (station) => POSITIONS[station.code] !== undefined,
)

/** Un punto por estación, con su código como `id` para poder señalarlo desde la tabla. */
export const VIEWER_FEATURES: GeoJsonFeature<ViewerStationProperties>[] = VIEWER_STATIONS.map(
  (station) => ({
    type: 'Feature',
    id: station.code,
    geometry: { type: 'Point', coordinates: POSITIONS[station.code] },
    properties: { code: station.code, name: station.name, alert: station.alert },
  }),
)

const COLLECTION: GeoJsonFeatureCollection<ViewerStationProperties> = {
  type: 'FeatureCollection',
  features: VIEWER_FEATURES,
}

/** Capa de estaciones: color por nivel de aviso, más grande al pasar por su fila o al elegirla. */
export const VIEWER_LAYER: LayerConfig = {
  id: VIEWER_LAYER_ID,
  name: 'Estaciones de aforo',
  type: 'geojson',
  visible: true,
  options: { data: COLLECTION },
  style: {
    point: { radius: 7, color: 'var(--gb-alert-normal)', stroke: { color: '#ffffff', width: 1 } },
    rules: [
      {
        label: 'Aviso rojo',
        filter: ['==', 'alert', 'rojo'],
        style: { point: { color: 'var(--gb-alert-rojo)' } },
      },
      {
        label: 'Aviso naranja',
        filter: ['==', 'alert', 'naranja'],
        style: { point: { color: 'var(--gb-alert-naranja)' } },
      },
      {
        label: 'Aviso amarillo',
        filter: ['==', 'alert', 'amarillo'],
        style: { point: { color: 'var(--gb-alert-amarillo)' } },
      },
    ],
    states: { hover: { grow: 1.6 }, selected: { grow: 1.8 }, dimmed: true },
    tooltip: '{name} ({code})',
  },
}

/** Columnas de la tabla del panel inferior: las de la tabla de ejemplo que caben en él. */
export const VIEWER_TABLE_COLUMNS: TableColumn<DemoStation>[] = DEMO_TABLE_COLUMNS.filter(
  (column) => ['name', 'code', 'river', 'alert', 'flow', 'series', 'updated'].includes(column.id),
)

/**
 * La estación de un código y su punto, o `null` si no hay ninguna.
 *
 * @param code - El código de la estación.
 * @returns La estación y su punto.
 */
export function viewerStation(
  code: string | null,
): { station: DemoStation; feature: GeoJsonFeature<ViewerStationProperties> } | null {
  const station = VIEWER_STATIONS.find((candidate) => candidate.code === code)
  const feature = VIEWER_FEATURES.find((candidate) => candidate.id === code)
  return station && feature ? { station, feature } : null
}
