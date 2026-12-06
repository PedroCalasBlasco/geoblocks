import type { FeatureInfoLayer } from '@/map/types/FeatureInfoProps'
import type { GeoJsonFeatureCollection, LayerConfig } from '@/map/types/layers'

/**
 * Datos sintéticos de la demo de `GBMapFeatureInfo` (sin red): embalses,
 * tramos de río y una cuenca de la sierra de Madrid, con atributos de
 * varios tipos (números con unidad, fechas, booleanos, enlaces).
 */

const reservoirs: GeoJsonFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {
        name: 'Embalse de Santillana',
        river: 'Manzanares',
        volume: 72.4,
        capacity: 91.2,
        fill: 79.4,
        level: 892.35,
        spilling: false,
        updated: '2026-12-05T06:00:00Z',
        web: 'https://example.org/embalses/santillana',
      },
      geometry: { type: 'Point', coordinates: [-3.8556, 40.7157] },
    },
    {
      type: 'Feature',
      properties: {
        name: 'Embalse de Pinilla',
        river: 'Lozoya',
        volume: 33.1,
        capacity: 38.1,
        fill: 86.9,
        level: 1081.2,
        spilling: true,
        updated: '2026-12-05T06:00:00Z',
        web: 'https://example.org/embalses/pinilla',
      },
      geometry: { type: 'Point', coordinates: [-3.6381, 40.9197] },
    },
    {
      type: 'Feature',
      properties: {
        name: 'Embalse de El Atazar',
        river: 'Lozoya',
        volume: 301.7,
        capacity: 425.3,
        fill: 70.9,
        level: 875.6,
        spilling: false,
        updated: '2026-12-04',
        web: null,
      },
      geometry: { type: 'Point', coordinates: [-3.5272, 40.9128] },
    },
  ],
}

const rivers: GeoJsonFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { name: 'Manzanares (Santillana – El Pardo)', flow: 2.35, length: 21.4 },
      geometry: {
        type: 'LineString',
        coordinates: [
          [-3.8556, 40.7157],
          [-3.8231, 40.6702],
          [-3.7905, 40.6153],
          [-3.7779, 40.5391],
        ],
      },
    },
    {
      type: 'Feature',
      properties: { name: 'Lozoya (Pinilla – El Atazar)', flow: 4.8, length: 19.7 },
      geometry: {
        type: 'LineString',
        coordinates: [
          [-3.6381, 40.9197],
          [-3.6003, 40.9306],
          [-3.5634, 40.9246],
          [-3.5272, 40.9128],
        ],
      },
    },
  ],
}

const basins: GeoJsonFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { nombre: 'Cuenca alta del Manzanares', area: 247, rain24h: 12.6 },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-3.98, 40.8],
            [-3.82, 40.83],
            [-3.74, 40.72],
            [-3.8, 40.62],
            [-3.95, 40.66],
            [-3.98, 40.8],
          ],
        ],
      },
    },
  ],
}

/** Las capas de la demo: la cuenca debajo, los ríos en medio y los embalses encima. */
export const featureInfoLayers: LayerConfig[] = [
  {
    id: 'basins',
    name: 'Cuencas',
    type: 'geojson',
    visible: true,
    zIndex: 1,
    options: { data: basins },
  },
  {
    id: 'rivers',
    name: 'Tramos de río',
    type: 'geojson',
    visible: true,
    zIndex: 2,
    options: { data: rivers },
  },
  {
    id: 'reservoirs',
    name: 'Embalses',
    type: 'geojson',
    visible: true,
    zIndex: 3,
    options: { data: reservoirs },
  },
]

/**
 * Capas que abren la tarjeta, con su título y sus atributos: los embalses y
 * los ríos. La cuenca no está: un clic en ella no abre nada.
 */
export const featureInfoLayerConfig: FeatureInfoLayer[] = [
  {
    id: 'reservoirs',
    title: '{name}',
    fields: [
      { key: 'river', label: 'Río' },
      { key: 'volume', label: 'Volumen', unit: 'hm³', maximumFractionDigits: 1 },
      { key: 'capacity', label: 'Capacidad', unit: 'hm³', maximumFractionDigits: 1 },
      { key: 'fill', label: 'Llenado', unit: '%', maximumFractionDigits: 1 },
      { key: 'level', label: 'Cota', unit: 'm', maximumFractionDigits: 2 },
      { key: 'spilling', label: 'Desembalsando' },
      { key: 'updated', label: 'Actualizado' },
      { key: 'web', label: 'Ficha' },
    ],
  },
  {
    id: 'rivers',
    title: 'Río {name}',
    fields: [
      { key: 'flow', label: 'Caudal', unit: 'm³/s', maximumFractionDigits: 2 },
      { key: 'length', label: 'Longitud', unit: 'km', maximumFractionDigits: 1 },
    ],
  },
]
