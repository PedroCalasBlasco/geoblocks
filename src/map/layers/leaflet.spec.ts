import { describe, expect, it, vi } from 'vitest'
import type { Feature } from 'geojson'
import * as Leaflet from 'leaflet'
import type * as L from 'leaflet'
import type {
  GeoJSONOptions,
  GeoJsonFeature,
  GeoJsonFeatureCollection,
  LayerConfig,
} from '@/map/types/layers'
import type { LayerStyle } from '@/map/types/style'
import { leafletLayerRegistry, onlySourceLayer, withOpacity } from './leaflet'

const tileLayer = vi.hoisted(() => {
  const create = () => ({ addTo: () => undefined, remove: () => undefined })
  return Object.assign(vi.fn(create), { wms: vi.fn(create) })
})
// Leaflet real (las capas GeoJSON se prueban de verdad), salvo las teselas, espiadas.
vi.mock('leaflet', async (importOriginal) => {
  const actual = await importOriginal<typeof L & { default: typeof L }>()
  return { ...actual, default: { ...actual.default, tileLayer } }
})

/** Mapa de Leaflet simulado, con lo que usan las capas de teselas. */
function fakeMap() {
  const panes = new Map<string, HTMLElement>()
  return {
    getPane: (name: string) => panes.get(name),
    createPane: (name: string) => {
      const pane = document.createElement('div')
      panes.set(name, pane)
      return pane
    },
    on: () => undefined,
    off: () => undefined,
  } as unknown as L.Map
}

const feature = { type: 'Feature', properties: {}, geometry: null } as unknown as Feature

describe('withOpacity', () => {
  it('sin estilo ni opacidad, Leaflet usa los suyos', () => {
    expect(withOpacity(undefined, undefined)).toBeUndefined()
  })

  it('la opacidad de la capa multiplica la del estilo (no la sustituye)', () => {
    const style = withOpacity(() => ({ color: '#f00', fillOpacity: 0.25, opacity: 0.8 }), 0.5)!
    expect(style(feature)).toEqual({ color: '#f00', fillOpacity: 0.125, opacity: 0.4 })
  })

  it('sin opacidades en el estilo, parte de las de Leaflet (1 y 0,2)', () => {
    expect(withOpacity(undefined, 0.5)!(feature)).toEqual({ opacity: 0.5, fillOpacity: 0.1 })
  })

  it('con opacidad 1 deja el estilo tal cual', () => {
    const style = withOpacity(() => ({ fillOpacity: 0.25 }), 1)!
    expect(style(feature)).toMatchObject({ fillOpacity: 0.25, opacity: 1 })
  })

  it('sin opacidad de capa, el estilo sin tocar', () => {
    expect(withOpacity(() => ({ fillOpacity: 0.3 }), undefined)!(feature)).toEqual({
      fillOpacity: 0.3,
    })
  })
})

describe('tile layers', () => {
  const hooks = {}

  it.each([
    ['tiles', { url: 'https://tiles.example.com/{z}/{x}/{y}.png' }, tileLayer],
    ['wmts', { url: 'https://wmts.example.com', layer: 'ortho' }, tileLayer],
    ['wms', { url: 'https://wms.example.com', layers: 'flood' }, tileLayer.wms],
  ] as const)(
    'asks for %s with CORS, so the map can be exported',
    async (type, options, factory) => {
      factory.mockClear()
      const layer = { id: type, name: type, type, options } as unknown as LayerConfig
      await leafletLayerRegistry[type].render(fakeMap(), layer, hooks)
      expect(factory).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ crossOrigin: 'anonymous' }),
      )
    },
  )
})

describe('vector layers with LayerStyle', () => {
  const STATION: GeoJsonFeature = {
    type: 'Feature',
    id: 1,
    geometry: { type: 'Point', coordinates: [-3.7, 40.4] },
    properties: { nivel: 'rojo' },
  }
  const RIVER: GeoJsonFeature = {
    type: 'Feature',
    id: 2,
    geometry: {
      type: 'LineString',
      coordinates: [
        [-4, 40],
        [-3, 41],
      ],
    },
    properties: {},
  }
  const DATA: GeoJsonFeatureCollection = { type: 'FeatureCollection', features: [STATION, RIVER] }

  function realMap() {
    const container = document.createElement('div')
    document.body.appendChild(container)
    return Leaflet.map(container, { center: [40.4, -3.7], zoom: 6, zoomAnimation: false })
  }

  async function render(
    options: Partial<LayerConfig> = {},
    hooks: Parameters<(typeof leafletLayerRegistry)['geojson']['render']>[2] = {},
  ) {
    const map = realMap()
    const layer = {
      id: 'estaciones',
      name: 'Estaciones',
      type: 'geojson',
      visible: true,
      options: { data: DATA },
      ...options,
    } as LayerConfig
    const rendered = await leafletLayerRegistry.geojson.render(map, layer, hooks)
    const group = rendered.event.instance as L.GeoJSON
    const sublayers = group.getLayers() as (L.Path & { feature: GeoJsonFeature })[]
    function sublayerOf(feature: GeoJsonFeature) {
      const found = sublayers.find((sublayer) => sublayer.feature.id === feature.id)
      if (!found) throw new Error('Sin sub-capa')
      return found
    }
    return { map, rendered, sublayerOf }
  }

  it('draws points as circles with the default style, without a style', async () => {
    const { sublayerOf } = await render()
    const station = sublayerOf(STATION)
    expect(station).toBeInstanceOf(Leaflet.CircleMarker)
    expect(station.options).toMatchObject({ radius: 5, fillOpacity: 1 })
  })

  it('paints each feature with the style of the layer', async () => {
    const style: LayerStyle = {
      point: { color: { property: 'nivel', match: { rojo: 'red' }, default: 'grey' } },
      line: { color: 'blue', width: 4 },
    }
    const { sublayerOf } = await render({ style })
    expect(sublayerOf(STATION).options.fillColor).toBe('red')
    expect(sublayerOf(RIVER).options).toMatchObject({ color: 'blue', weight: 4 })
  })

  it('keeps the deprecated Leaflet functions when the layer has no style', async () => {
    const pointToLayer = vi.fn((_feature: unknown, latlng: { lat: number; lng: number }) =>
      Leaflet.marker([latlng.lat, latlng.lng]),
    )
    const options: GeoJSONOptions = { data: DATA, pointToLayer }
    const { sublayerOf } = await render({ options })
    expect(pointToLayer).toHaveBeenCalled()
    expect(sublayerOf(STATION)).toBeInstanceOf(Leaflet.Marker)
  })

  it('grows the selected feature and restores it when deselected', async () => {
    const { rendered, sublayerOf } = await render()
    rendered.setSelected?.(STATION)
    expect(sublayerOf(STATION).options).toMatchObject({ radius: 7, weight: 2, color: '#ffffff' })
    rendered.setSelected?.(null)
    expect(sublayerOf(STATION).options).toMatchObject({ radius: 5, weight: 0 })
  })

  it('resolves the colors again on restyle, keeping the selection', async () => {
    let theme = 'light'
    const resolveColor = (color: string) => `${theme}:${color}`
    const { rendered, sublayerOf } = await render({ style: { color: 'x' } }, { resolveColor })
    rendered.setSelected?.(STATION)
    theme = 'dark'
    rendered.restyle?.()
    expect(sublayerOf(RIVER).options.color).toBe('dark:x')
    expect(sublayerOf(STATION).options).toMatchObject({ fillColor: 'dark:x', radius: 7 })
  })

  it('repaints on zoom when a value depends on it', async () => {
    const style: LayerStyle = {
      point: {
        radius: {
          zoom: [
            [6, 4],
            [10, 8],
          ],
        },
      },
    }
    const { map, sublayerOf } = await render({ style })
    const station = sublayerOf(STATION) as unknown as L.CircleMarker
    expect(station.options.radius).toBe(4)
    map.setZoom(8, { animate: false })
    expect(station.options.radius).toBe(6)
  })

  it('stops listening to the zoom once removed', async () => {
    const { map, rendered } = await render({ style: { point: { radius: { zoom: [[6, 4]] } } } })
    const off = vi.spyOn(map, 'off')
    rendered.remove()
    expect(off).toHaveBeenCalledWith('zoomend', expect.any(Function))
  })
})

describe('onlySourceLayer', () => {
  it('styles the source layer and skips every other one, as MapLibre does', () => {
    const styleOf = () => ({ color: 'red' })
    const styles = onlySourceLayer('countries', styleOf)
    expect(styles.countries).toBe(styleOf)
    expect(styles.centroids).toEqual([])
  })
})
