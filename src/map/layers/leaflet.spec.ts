import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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
import { defined } from '@/core/utils/defined'
import { leafletLayerRegistry, onlySourceLayer, withOpacity } from './leaflet'
import { createLeafletLayerClip } from './leafletClip'
import { lineDecorationGroupOf } from './leafletLines'
import { lineFlowGroupOf } from './leafletFlow'
import { pointPulseGroupOf } from './leafletPulse'
import { lineWavesGroupOf } from './leafletWaves'
import { CYCLE_STILL_PHASE, cyclePhase } from '@/map/utils/animationPhase'
import { waveRings } from '@/map/utils/lineWaves'
import { pulseShape } from '@/map/utils/pointPulse'
import { manualClock } from '@/map/utils/animationClock.fixtures'
import { flowDashOffset } from '@/map/utils/lineFlow'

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
  const container = document.createElement('div')
  return {
    getContainer: () => container,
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

  it.each([
    ['tiles', { url: 'https://tiles.example.com/{z}/{x}/{y}.png' }],
    ['wmts', { url: 'https://wmts.example.com', layer: 'ortho' }],
    ['wms', { url: 'https://wms.example.com', layers: 'flood' }],
  ] as const)(
    'adjusts the colors of a %s layer on its pane until it is removed',
    async (type, options) => {
      const map = fakeMap()
      const layer = {
        id: type,
        name: type,
        type,
        options,
        style: { raster: { saturation: -1, resampling: 'nearest' } },
      } as unknown as LayerConfig
      const rendered = await leafletLayerRegistry[type].render(map, layer, hooks)
      const pane = defined(map.getPane(type), 'pane de la capa')
      const filterId = /^url\("?#([^")]+)"?\)$/.exec(pane.style.filter)?.[1]
      expect(filterId).toBeDefined()
      expect(
        map.getContainer().querySelector(`filter[id="${filterId}"] feColorMatrix`),
      ).not.toBeNull()
      expect(pane.style.imageRendering).toBe('pixelated')

      rendered.remove()
      expect(pane.style.filter).toBe('')
      expect(pane.style.imageRendering).toBe('')
      expect(map.getContainer().querySelector('filter')).toBeNull()
    },
  )

  it('sends a client SLD with every WMS GetMap', async () => {
    tileLayer.wms.mockClear()
    const sldBody = '<StyledLayerDescriptor version="1.0.0"></StyledLayerDescriptor>'
    const layer = {
      id: 'flood',
      name: 'flood',
      type: 'wms',
      options: { url: 'https://wms.example.com', layers: 'flood', sldBody },
    } as LayerConfig
    await leafletLayerRegistry.wms.render(fakeMap(), layer, hooks)
    expect(tileLayer.wms).toHaveBeenCalledWith(
      'https://wms.example.com',
      expect.objectContaining({ sld_body: sldBody }),
    )
  })

  it('reports invalid raster adjustments as a load error', async () => {
    const layer = {
      id: 'topo',
      name: 'topo',
      type: 'tiles',
      options: { url: 'https://tiles.example.com/{z}/{x}/{y}.png' },
      style: { raster: { brightness: 2 } },
    } as unknown as LayerConfig
    const rendered = await leafletLayerRegistry.tiles.render(fakeMap(), layer, hooks)
    expect(rendered.event.error?.message).toMatch(/raster\.brightness/)
  })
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

  describe('states', () => {
    it('paints the hovered feature with the hover state, below the selected one', async () => {
      const { rendered, sublayerOf } = await render()
      rendered.setHovered?.(STATION)
      expect(sublayerOf(STATION).options).toMatchObject({ radius: 6, weight: 1.5 })
      rendered.setSelected?.(STATION)
      expect(sublayerOf(STATION).options).toMatchObject({ radius: 7, weight: 2 })
      rendered.setHovered?.(null)
      rendered.setSelected?.(null)
      expect(sublayerOf(STATION).options).toMatchObject({ radius: 5, weight: 0 })
    })

    it('dims the other features while there is a selection, if the style dims', async () => {
      const { rendered, sublayerOf } = await render({ style: { states: { dimmed: true } } })
      rendered.setSelected?.(STATION)
      expect(sublayerOf(RIVER).options.opacity).toBeCloseTo(0.35)
      expect(sublayerOf(STATION).options.opacity).toBe(1)
      rendered.setSelected?.(null)
      expect(sublayerOf(RIVER).options.opacity).toBe(1)
    })

    it('does not dim without the dimmed state', async () => {
      const { rendered, sublayerOf } = await render()
      rendered.setSelected?.(STATION)
      expect(sublayerOf(RIVER).options.opacity).toBe(1)
    })

    it('marks the glow of a path with a class and its color in a CSS variable', async () => {
      const { rendered, sublayerOf } = await render({ style: { line: { color: 'blue' } } })
      const element = () => sublayerOf(RIVER).getElement() as SVGElement
      rendered.setSelected?.(RIVER)
      expect(element().classList).toContain('gb-feature--glow')
      expect(element().style.getPropertyValue('--gb-feature-glow')).toBe('blue')
      rendered.setSelected?.(null)
      expect(element().classList).not.toContain('gb-feature--glow')
      expect(element().style.getPropertyValue('--gb-feature-glow')).toBe('')
    })

    it('puts the glow back when the layer is shown again', async () => {
      const { rendered, sublayerOf } = await render()
      rendered.setSelected?.(RIVER)
      rendered.setVisible(false)
      rendered.setVisible(true)
      expect(sublayerOf(RIVER).getElement()?.classList).toContain('gb-feature--glow')
    })

    it('reports the feature under the pointer and null on leaving', async () => {
      const onFeatureHovered = vi.fn()
      const { sublayerOf } = await render({}, { onFeatureHovered })
      const river = sublayerOf(RIVER)
      river.fire('mouseover', { latlng: Leaflet.latLng(40.5, -3.5) }, true)
      river.fire('mouseout', {}, true)
      expect(onFeatureHovered.mock.calls.map(([event]) => event?.feature.id ?? null)).toEqual([
        2,
        null,
      ])
      expect(onFeatureHovered.mock.calls[0]?.[0]).toMatchObject({
        layerId: 'estaciones',
        coordinates: [-3.5, 40.5],
      })
    })
  })

  describe('markers', () => {
    const ICON = 'M12 2L2 22h20z'
    const MARKERS: LayerStyle = { point: { type: 'marker', color: 'red', icon: ICON } }

    function iconOf(sublayer: unknown): HTMLElement {
      const element = (sublayer as L.Marker).getElement()
      if (!element) throw new Error('El marcador no está en el mapa')
      return element
    }

    it('draws points as markers with the SVG of their style, anchored at the center', async () => {
      const { sublayerOf } = await render({ style: MARKERS })
      const station = sublayerOf(STATION) as unknown as L.Marker
      expect(station).toBeInstanceOf(Leaflet.Marker)
      const icon = station.options.icon as L.DivIcon
      expect(icon.options.className).toBe('gb-feature-marker')
      const [width, height] = icon.options.iconSize as [number, number]
      expect(icon.options.iconAnchor).toEqual([width / 2, height / 2])
      expect(iconOf(station).innerHTML).toContain('fill="red"')
      expect(iconOf(station).innerHTML).toContain(ICON)
    })

    it('keeps lines as paths when the points are markers', async () => {
      const { sublayerOf } = await render({ style: MARKERS })
      expect(sublayerOf(RIVER)).toBeInstanceOf(Leaflet.Polyline)
    })

    it('swaps the icon of the selected marker and keeps its selected class', async () => {
      const { rendered, sublayerOf } = await render({ style: MARKERS })
      rendered.setSelected?.(STATION)
      const station = sublayerOf(STATION)
      expect(iconOf(station).classList).toContain('gb-feature--selected')
      expect(iconOf(station).innerHTML).toContain('stroke-width="2"')
      rendered.setSelected?.(null)
      expect(iconOf(station).classList).not.toContain('gb-feature--selected')
      expect(iconOf(station).innerHTML).toContain('stroke-width="1.5"')
    })

    it('applies the opacity of the style and the layer to the whole marker', async () => {
      const style: LayerStyle = { point: { type: 'marker', opacity: 0.5 } }
      const { sublayerOf } = await render({ style, opacity: 0.5 })
      expect((sublayerOf(STATION) as unknown as L.Marker).options.opacity).toBe(0.25)
    })

    it('rescales markers sized by zoom when zooming', async () => {
      const style: LayerStyle = {
        point: {
          type: 'icon',
          icon: ICON,
          size: {
            zoom: [
              [6, 10],
              [10, 30],
            ],
          },
        },
      }
      const { map, sublayerOf } = await render({ style })
      const station = sublayerOf(STATION) as unknown as L.Marker
      const widthAt = () => ((station.options.icon as L.DivIcon).options.iconSize as number[])[0]
      const before = widthAt() ?? 0
      map.setZoom(10, { animate: false })
      expect((widthAt() ?? 0) / before).toBeCloseTo(3, 0)
    })

    it('uses icon names through the resolver of the hooks', async () => {
      const style: LayerStyle = { point: { type: 'marker', icon: 'mdi:waves' } }
      const resolveIcon = (icon: string) => (icon === 'mdi:waves' ? ICON : icon)
      const { sublayerOf } = await render({ style }, { resolveIcon })
      expect(iconOf(sublayerOf(STATION)).innerHTML).toContain(ICON)
    })
  })

  describe('labels', () => {
    const style: LayerStyle = { label: { text: '{nombre} {q}' } }
    const named: GeoJsonFeature = { ...STATION, properties: { nombre: 'Madrid', q: 1500.5 } }

    beforeEach(() => {
      // jsdom no mide el mapa ni el texto. Un punto nuevo cada vez: Leaflet modifica el que recibe.
      vi.spyOn(Leaflet.Map.prototype, 'getSize').mockImplementation(() => Leaflet.point(800, 600))
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    })
    afterEach(() => vi.restoreAllMocks())

    async function renderLabels(hooks: Parameters<typeof render>[1] = {}) {
      const data: GeoJsonFeatureCollection = { type: 'FeatureCollection', features: [named] }
      const result = await render({ style, options: { data } as LayerConfig['options'] }, hooks)
      const pane = result.map.getPane('estaciones-labels')
      const texts = () =>
        [...(pane?.querySelectorAll('.gb-feature-label') ?? [])].map((label) => label.textContent)
      return { ...result, texts }
    }

    it('draws the labels of the style, hidden and shown with the layer', async () => {
      const { rendered, texts } = await renderLabels()
      expect(texts()).toEqual(['Madrid 1500,5'])
      rendered.setVisible(false)
      expect(texts()).toEqual([])
      rendered.setVisible(true)
      expect(texts()).toEqual(['Madrid 1500,5'])
    })

    it('writes the numbers in the locale of the hooks, again on restyle', async () => {
      let locale = 'en-GB'
      const { rendered, texts } = await renderLabels({ locale: () => locale })
      expect(texts()).toEqual(['Madrid 1,500.5'])
      locale = 'es-ES'
      rendered.restyle?.()
      expect(texts()).toEqual(['Madrid 1500,5'])
    })

    it('dims the labels of the other features while there is a selection', async () => {
      const dimming: LayerStyle = {
        label: { text: 'x', allowOverlap: true },
        states: { dimmed: true },
      }
      const { map, rendered } = await render({ style: dimming })
      const opacities = () =>
        [
          ...(map
            .getPane('estaciones-labels')
            ?.querySelectorAll<HTMLElement>('.gb-feature-label') ?? []),
        ].map((label) => label.style.opacity)
      expect(opacities()).toEqual(['1', '1'])
      rendered.setSelected?.(RIVER)
      expect(opacities().sort()).toEqual(['0.35', '1'])
      rendered.setSelected?.(null)
      expect(opacities()).toEqual(['1', '1'])
    })

    it('removes the labels with the layer', async () => {
      const { rendered, texts } = await renderLabels()
      rendered.remove()
      expect(texts()).toEqual([])
    })

    it('adds no label pane when the style has no labels', async () => {
      const { map } = await render({ style: {} })
      expect(map.getPane('estaciones-labels')).toBeUndefined()
    })
  })

  describe('clusters', () => {
    /** Tres estaciones juntas en Madrid y una sola en Barcelona. */
    const near = [0, 1, 2].map((index): GeoJsonFeature => ({
      type: 'Feature',
      id: 10 + index,
      geometry: { type: 'Point', coordinates: [-3.7 + index * 0.01, 40.4] },
      properties: { q: index + 1, tipo: 'aforo' },
    }))
    const far: GeoJsonFeature = {
      type: 'Feature',
      id: 20,
      geometry: { type: 'Point', coordinates: [2.17, 41.38] },
      properties: { q: 10, tipo: 'embalse' },
    }
    const points: GeoJsonFeatureCollection = {
      type: 'FeatureCollection',
      features: [...near, far, RIVER],
    }

    beforeEach(() => {
      // jsdom no mide el mapa: sin tamaño, la vista no tendría extensión.
      vi.spyOn(Leaflet.Map.prototype, 'getSize').mockImplementation(() => Leaflet.point(800, 600))
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    })
    afterEach(() => vi.restoreAllMocks())

    async function renderClusters(style: LayerStyle = { cluster: true }, hooks = {}) {
      const map = realMap()
      const layer = {
        id: 'estaciones',
        name: 'Estaciones',
        type: 'geojson',
        visible: true,
        options: { data: points },
        style,
      } as LayerConfig
      const rendered = await leafletLayerRegistry.geojson.render(map, layer, hooks)
      const group = rendered.event.instance as L.GeoJSON
      const sublayers = () => group.getLayers() as (L.Layer & { feature: GeoJsonFeature })[]
      const clusters = () =>
        sublayers().filter((sublayer) => sublayer.feature.properties?.cluster === true)
      const pointOf = (feature: GeoJsonFeature) =>
        sublayers().find((sublayer) => sublayer.feature.id === feature.id) as
          (L.CircleMarker & { feature: GeoJsonFeature }) | undefined
      return { map, rendered, group, sublayers, clusters, pointOf }
    }

    it('labels the points outside a cluster, and not those inside one', async () => {
      const { map } = await renderClusters({ cluster: true, label: { text: '{tipo}' } })
      const pane = map.getPane('estaciones-labels')
      const texts = [...(pane?.querySelectorAll('.gb-feature-label') ?? [])].map(
        (label) => label.textContent,
      )
      expect(texts).toEqual(['embalse'])
    })

    it('pulses only the points outside a cluster, and follows the clusters', async () => {
      const { map, rendered } = await renderClusters({ cluster: true, point: { pulse: true } })
      const pulses = () =>
        (pointPulseGroupOf(rendered.event.instance)?.getLayers() ?? []) as L.CircleMarker[]
      // Las tres de Madrid van en un grupo: solo late la de Barcelona.
      expect(pulses().map((circle) => circle.getLatLng().lng)).toEqual([2.17])
      // De cerca, el grupo se separa: late la estación que queda en la vista.
      map.setView([40.4, -3.69], 18, { animate: false })
      const near = pulses().map((circle) => circle.getLatLng().lng)
      expect(near).toHaveLength(1)
      expect(near[0]).toBeCloseTo(-3.69)
    })

    it('groups the near points and leaves the far one alone', async () => {
      const { clusters, pointOf } = await renderClusters()
      expect(clusters()).toHaveLength(1)
      expect(clusters()[0]?.feature.properties?.point_count).toBe(3)
      expect(pointOf(far)).toBeInstanceOf(Leaflet.CircleMarker)
      expect(near.map(pointOf)).toEqual([undefined, undefined, undefined])
    })

    it('paints only the points, not the other geometries', async () => {
      const { sublayers } = await renderClusters()
      expect(sublayers().some((sublayer) => sublayer.feature.id === RIVER.id)).toBe(false)
    })

    it('draws the cluster with its count in the locale of the map', async () => {
      const { clusters } = await renderClusters()
      const marker = clusters()[0] as unknown as L.Marker
      const element = marker.getElement()
      expect(element?.classList).toContain('gb-feature-cluster')
      expect(element?.querySelector('svg')).not.toBeNull()
      expect(element?.textContent).toBe('3')
    })

    it('computes the aggregates of the style, the same as MapLibre', async () => {
      const { clusters } = await renderClusters({
        cluster: { aggregate: { total: ['sum', 'q'], peor: ['max', 'q'] } },
      })
      expect(clusters()[0]?.feature.properties).toMatchObject({ total: 6, peor: 3 })
    })

    it('splits the clusters when zooming in', async () => {
      const { map, clusters, pointOf } = await renderClusters()
      map.setZoom(15, { animate: false })
      expect(clusters()).toHaveLength(0)
      expect(pointOf(defined(near[0]))).toBeInstanceOf(Leaflet.CircleMarker)
    })

    it('zooms into a cluster when clicked, without selecting it', async () => {
      const onFeatureSelected = vi.fn()
      const { map, clusters } = await renderClusters({ cluster: true }, { onFeatureSelected })
      const setView = vi.spyOn(map, 'setView')
      clusters()[0]?.fire('click', { latlng: Leaflet.latLng(40.4, -3.69) }, true)
      expect(setView).toHaveBeenCalledWith(expect.anything(), expect.any(Number), expect.anything())
      expect(setView.mock.calls[0]?.[1]).toBeGreaterThan(6)
      expect(onFeatureSelected).not.toHaveBeenCalled()
    })

    it('does not zoom with zoomOnClick: false', async () => {
      const { map, clusters } = await renderClusters({ cluster: { zoomOnClick: false } })
      const setView = vi.spyOn(map, 'setView')
      clusters()[0]?.fire('click', { latlng: Leaflet.latLng(40.4, -3.69) }, true)
      expect(setView).not.toHaveBeenCalled()
    })

    it('keeps the selection of a point when the clusters are rebuilt', async () => {
      const { map, rendered, pointOf } = await renderClusters()
      rendered.setSelected?.(far)
      map.setZoom(7, { animate: false })
      expect(pointOf(far)?.options).toMatchObject({ radius: 7, color: '#ffffff' })
    })

    it('paints the clusters with the colors of the current theme, also after moving', async () => {
      let theme = 'light'
      const resolveColor = (color: string) => `${theme}-${color}`
      const { map, rendered, clusters } = await renderClusters(
        { cluster: { color: 'surface' } },
        { resolveColor },
      )
      theme = 'dark'
      rendered.restyle?.()
      const html = () => (clusters()[0] as unknown as L.Marker).getElement()?.innerHTML ?? ''
      expect(html()).toContain('fill="dark-surface"')
      map.setZoom(5, { animate: false })
      expect(html()).toContain('fill="dark-surface"')
    })

    it('stops following the map when removed', async () => {
      const { map, rendered, group } = await renderClusters()
      rendered.remove()
      const before = group.getLayers().length
      map.setZoom(15, { animate: false })
      expect(group.getLayers()).toHaveLength(before)
    })
  })

  describe('line decorations', () => {
    const LINE: LayerStyle = { line: { color: '#2563eb', width: 4, casing: { color: '#111111' } } }

    function decorationPaths(rendered: { event: { instance?: unknown } }) {
      const group = lineDecorationGroupOf(rendered.event.instance)
      return (group?.getLayers() ?? []) as L.Polyline[]
    }

    it('draws the casing under the line, wider by its width on each side', async () => {
      const { rendered, sublayerOf } = await render({ style: LINE })
      const [casing] = decorationPaths(rendered)
      expect(casing?.options).toMatchObject({ color: '#111111', weight: 7, interactive: false })
      const casingPath = casing?.getElement()
      const linePath = sublayerOf(RIVER).getElement()
      expect(casingPath?.parentNode).toBe(linePath?.parentNode)
      expect(casingPath && linePath && casingPath.compareDocumentPosition(linePath)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      )
    })

    it('grows the casing with the selected line', async () => {
      const { rendered } = await render({ style: LINE })
      rendered.setSelected?.(RIVER)
      expect(decorationPaths(rendered)[0]?.options.weight).toBe(9)
      rendered.setSelected?.(null)
      expect(decorationPaths(rendered)[0]?.options.weight).toBe(7)
    })

    it('paints the gradient in pieces under a transparent line', async () => {
      const style: LayerStyle = {
        line: {
          width: 5,
          gradient: [
            [0, '#000000'],
            [1, '#ffffff'],
          ],
        },
      }
      const { rendered, sublayerOf } = await render({ style })
      const pieces = decorationPaths(rendered)
      expect(pieces).toHaveLength(32)
      expect(pieces[0]?.options).toMatchObject({ color: 'rgb(4, 4, 4)', weight: 5 })
      expect(pieces.at(-1)?.options.color).toBe('rgb(251, 251, 251)')
      expect(sublayerOf(RIVER).options.opacity).toBe(0)
    })

    describe('arrows', () => {
      beforeEach(() => {
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800)
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600)
      })
      afterEach(() => {
        vi.restoreAllMocks()
      })

      function arrowsOf(map: L.Map) {
        return [...(map.getPane('estaciones-arrows')?.querySelectorAll('svg') ?? [])]
      }

      it('places arrows along the line in their own pane, and more when zooming in', async () => {
        const style: LayerStyle = { line: { color: '#2563eb', arrows: { spacing: 10 } } }
        const { map } = await render({ style })
        const atStart = arrowsOf(map).length
        expect(atStart).toBeGreaterThan(2)
        expect(arrowsOf(map)[0]?.innerHTML).toContain('fill="#2563eb"')
        map.setZoom(8, { animate: false })
        expect(arrowsOf(map).length).toBeGreaterThan(atStart * 3)
      })

      it('turns the arrows around with reverse', async () => {
        const turn = async (reverse: boolean) => {
          const { map } = await render({ style: { line: { arrows: { spacing: 20, reverse } } } })
          return /rotate\((-?[\d.]+)deg\)/.exec(arrowsOf(map)[0]?.outerHTML ?? '')?.[1]
        }
        const forward = Number(await turn(false))
        expect(Number(await turn(true))).toBeCloseTo(forward + 180)
      })

      it('hides the arrows with the layer and removes them with it', async () => {
        const { map, rendered } = await render({ style: { line: { arrows: { spacing: 10 } } } })
        rendered.setVisible(false)
        expect(arrowsOf(map)).toHaveLength(0)
        rendered.setVisible(true)
        expect(arrowsOf(map).length).toBeGreaterThan(0)
        rendered.remove()
        expect(arrowsOf(map)).toHaveLength(0)
        expect(lineDecorationGroupOf(rendered.event.instance)).toBeUndefined()
      })
    })

    it('clips the casing with its layer', async () => {
      const { map, rendered } = await render({ style: LINE })
      const clip = createLeafletLayerClip(map, 'estaciones', rendered.event.instance)
      clip?.({ x: 0, y: 0, width: 10, height: 10 })
      expect(decorationPaths(rendered)[0]?.getElement()?.getAttribute('clip-path')).toMatch(
        /^url\(#gb-layer-clip-/,
      )
    })

    it('adds no decorations to plain lines', async () => {
      const { rendered } = await render({ style: { line: { width: 3 } } })
      expect(lineDecorationGroupOf(rendered.event.instance)).toBeUndefined()
    })
  })

  describe('line flow', () => {
    const FLOW: LayerStyle = { line: { width: 4, flow: { color: '#ffffff' } } }

    function flowPaths(rendered: { event: { instance?: unknown } }) {
      return (lineFlowGroupOf(rendered.event.instance)?.getLayers() ?? []) as L.Polyline[]
    }
    function offsetOf(path: L.Polyline | undefined) {
      return path?.getElement()?.getAttribute('stroke-dashoffset') ?? null
    }

    it('draws the flow over the line, dashed in multiples of its own width', async () => {
      const { rendered, sublayerOf } = await render({ style: FLOW })
      const [flow] = flowPaths(rendered)
      expect(flow?.options).toMatchObject({
        color: '#ffffff',
        weight: 2,
        dashArray: '4 6',
        lineCap: 'butt',
        interactive: false,
      })
      const linePath = sublayerOf(RIVER).getElement()
      const flowPath = flow?.getElement()
      expect(flowPath?.parentNode).toBe(linePath?.parentNode)
      expect(linePath && flowPath && linePath.compareDocumentPosition(flowPath)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      )
    })

    it('moves the pattern with the clock, like the shifted pattern of MapLibre', async () => {
      const { clock, emit } = manualClock()
      const { rendered } = await render({ style: FLOW }, { clock })
      emit({ time: 0.25, isStill: false })
      // Un cuarto de vuelta: el patrón de 10 px empieza a leerse 7,5 px más allá.
      expect(offsetOf(flowPaths(rendered)[0])).toBe(String(flowDashOffset(10, 4)))
    })

    it('runs the other way with reverse and faster with the layer speed', async () => {
      const { clock, emit } = manualClock()
      const style: LayerStyle = {
        line: { width: 4, flow: { reverse: true } },
        animation: { speed: 2 },
      }
      const { rendered } = await render({ style }, { clock })
      emit({ time: 0.125, isStill: false })
      expect(offsetOf(flowPaths(rendered)[0])).toBe(String(flowDashOffset(10, 12)))
    })

    it('picks the speed level of each line from its data', async () => {
      const SLOW = { ...RIVER, id: 3, properties: { caudal: 1 } }
      const FAST = { ...RIVER, id: 4, properties: { caudal: 2 } }
      const { clock, emit } = manualClock()
      const style: LayerStyle = {
        line: { width: 4, flow: { speed: { property: 'caudal', match: { 2: 2 }, default: 1 } } },
      }
      const options = { data: { type: 'FeatureCollection', features: [SLOW, FAST] } }
      const { rendered } = await render({ style, options } as Partial<LayerConfig>, { clock })
      emit({ time: 0.125, isStill: false })
      const [slow, fast] = flowPaths(rendered)
      expect(offsetOf(slow)).toBe(String(flowDashOffset(10, 2)))
      expect(offsetOf(fast)).toBe(String(flowDashOffset(10, 4)))
    })

    it('shows the still pattern when the clock holds or the layer is paused', async () => {
      const { clock, emit } = manualClock()
      const { rendered } = await render({ style: FLOW }, { clock })
      emit({ time: 0.25, isStill: false })
      emit({ time: 0.5, isStill: true })
      expect(offsetOf(flowPaths(rendered)[0])).toBe('0')

      const paused = manualClock()
      const style: LayerStyle = { ...FLOW, animation: { paused: true } }
      const second = await render({ style }, { clock: paused.clock })
      paused.emit({ time: 0.25, isStill: false })
      expect(offsetOf(flowPaths(second.rendered)[0])).not.toBe(String(flowDashOffset(10, 4)))
      expect(flowPaths(second.rendered)[0]?.options.dashOffset ?? '0').toBe('0')
    })

    it('keeps the offset and stays over the line when it is selected', async () => {
      const { clock, emit } = manualClock()
      const { rendered, sublayerOf } = await render({ style: FLOW }, { clock })
      emit({ time: 0.25, isStill: false })
      rendered.setSelected?.(RIVER)
      const [flow] = flowPaths(rendered)
      expect(offsetOf(flow)).toBe(String(flowDashOffset(10, 4)))
      const linePath = sublayerOf(RIVER).getElement()
      const flowPath = flow?.getElement()
      expect(linePath && flowPath && linePath.compareDocumentPosition(flowPath)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      )
    })

    it('hides the flow with the layer, and stops it when removed', async () => {
      const { clock, size } = manualClock()
      const { map, rendered } = await render({ style: FLOW }, { clock })
      const group = lineFlowGroupOf(rendered.event.instance)
      rendered.setVisible(false)
      expect(group && map.hasLayer(group)).toBe(false)
      rendered.setVisible(true)
      expect(group && map.hasLayer(group)).toBe(true)
      expect(size()).toBe(1)
      rendered.remove()
      expect(size()).toBe(0)
      expect(group && map.hasLayer(group)).toBe(false)
      expect(lineFlowGroupOf(rendered.event.instance)).toBeUndefined()
    })

    it('clips the flow with its layer', async () => {
      const { map, rendered } = await render({ style: FLOW })
      const clip = createLeafletLayerClip(map, 'estaciones', rendered.event.instance)
      clip?.({ x: 0, y: 0, width: 10, height: 10 })
      expect(flowPaths(rendered)[0]?.getElement()?.getAttribute('clip-path')).toMatch(
        /^url\(#gb-layer-clip-/,
      )
    })

    it('adds no flow to lines without it', async () => {
      const { rendered } = await render({ style: { line: { width: 3 } } })
      expect(lineFlowGroupOf(rendered.event.instance)).toBeUndefined()
    })
  })

  describe('line waves', () => {
    const WAVES: LayerStyle = { line: { width: 4, waves: true } }

    function wavesOf(rendered: { event: { instance?: unknown } }) {
      return (lineWavesGroupOf(rendered.event.instance)?.getLayers() ?? []) as L.Polyline[]
    }
    /** Píxeles de la onda al eje del río, con signo: positivos a su derecha. */
    function offsetOf(map: L.Map, wave: L.Polyline | undefined) {
      const zoom = map.getZoom()
      const [start, end] = (RIVER.geometry as { coordinates: number[][] }).coordinates.map(
        ([lng, lat]) => map.project([lat!, lng!], zoom),
      )
      const middle = (wave?.getLatLngs() as L.LatLng[][] | undefined)?.[0]?.[0]
      if (!start || !end || !middle) throw new Error('Sin geometría')
      const point = map.project(middle, zoom)
      const length = Math.hypot(end.x - start.x, end.y - start.y)
      const normal = { x: -(end.y - start.y) / length, y: (end.x - start.x) / length }
      return (point.x - start.x) * normal.x + (point.y - start.y) * normal.y
    }

    it('draws the waves under the line, as the still waves until the clock moves them', async () => {
      const { map, rendered, sublayerOf } = await render({ style: WAVES })
      const waves = wavesOf(rendered)
      expect(waves).toHaveLength(3)
      // Quietas, a media vuelta: la primera a 2 px (medio grosor) + 3 px del eje.
      const rings = waveRings(CYCLE_STILL_PHASE, 3, 6)
      waves.forEach((wave, index) => {
        expect(offsetOf(map, wave)).toBeCloseTo(2 + rings[index]!.distance, 4)
        expect(wave.options.opacity).toBeCloseTo(rings[index]!.fade)
      })
      const wavePath = waves[0]?.getElement()
      const linePath = sublayerOf(RIVER).getElement()
      expect(wavePath?.parentNode).toBe(linePath?.parentNode)
      expect(wavePath && linePath && wavePath.compareDocumentPosition(linePath)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      )
    })

    it('moves the waves out with the clock, like the wave layers of MapLibre', async () => {
      const { clock, emit } = manualClock()
      const { map, rendered } = await render({ style: WAVES }, { clock })
      emit({ time: 0.25, isStill: false })
      const [first, second] = waveRings(cyclePhase(0.25, 2), 3, 6)
      const [wave0, wave1] = wavesOf(rendered)
      expect(offsetOf(map, wave0)).toBeCloseTo(2 + first!.distance, 4)
      expect(offsetOf(map, wave1)).toBeCloseTo(2 + second!.distance, 4)
      expect(wave0?.options.opacity).toBeCloseTo(first!.fade)
    })

    it('puts the waves on the left with side: left', async () => {
      const style: LayerStyle = { line: { width: 4, waves: { side: 'left' } } }
      const { map, rendered } = await render({ style })
      expect(offsetOf(map, wavesOf(rendered)[0])).toBeCloseTo(-5, 4)
    })

    it('keeps the waves at the same pixels after zooming', async () => {
      const { map, rendered } = await render({ style: WAVES })
      map.setZoom(9, { animate: false })
      expect(offsetOf(map, wavesOf(rendered)[0])).toBeCloseTo(5, 4)
    })

    it('shows the still waves when the layer is paused', async () => {
      const { clock, emit } = manualClock()
      const style: LayerStyle = { ...WAVES, animation: { paused: true } }
      const { map, rendered } = await render({ style }, { clock })
      emit({ time: 0.25, isStill: false })
      expect(offsetOf(map, wavesOf(rendered)[0])).toBeCloseTo(5, 4)
    })

    it('hides the waves with the layer, and stops them when removed', async () => {
      const { clock, size } = manualClock()
      const { map, rendered } = await render({ style: WAVES }, { clock })
      const group = lineWavesGroupOf(rendered.event.instance)
      rendered.setVisible(false)
      expect(group && map.hasLayer(group)).toBe(false)
      rendered.setVisible(true)
      expect(group && map.hasLayer(group)).toBe(true)
      rendered.remove()
      expect(size()).toBe(0)
      expect(group && map.hasLayer(group)).toBe(false)
      expect(lineWavesGroupOf(rendered.event.instance)).toBeUndefined()
    })

    it('clips the waves with their layer', async () => {
      const { map, rendered } = await render({ style: WAVES })
      const clip = createLeafletLayerClip(map, 'estaciones', rendered.event.instance)
      clip?.({ x: 0, y: 0, width: 10, height: 10 })
      expect(wavesOf(rendered)[0]?.getElement()?.getAttribute('clip-path')).toMatch(
        /^url\(#gb-layer-clip-/,
      )
    })

    it('adds no waves to lines without them', async () => {
      const { rendered } = await render({ style: { line: { width: 3 } } })
      expect(lineWavesGroupOf(rendered.event.instance)).toBeUndefined()
    })
  })

  describe('point pulse', () => {
    const PULSE: LayerStyle = { point: { radius: 4, pulse: true } }

    function pulsesOf(rendered: { event: { instance?: unknown } }) {
      return (pointPulseGroupOf(rendered.event.instance)?.getLayers() ?? []) as L.CircleMarker[]
    }

    it('draws a disc under the point, as the still halo until the clock moves it', async () => {
      const { rendered, sublayerOf } = await render({ style: PULSE })
      const [pulse] = pulsesOf(rendered)
      // Quieto: a medio crecer (6 de 12 px) y con la mitad de su opacidad.
      expect(pulse?.getRadius()).toBe(10)
      expect(pulse?.options).toMatchObject({ stroke: false, fillOpacity: 0.25, interactive: false })
      const pulsePath = pulse?.getElement()
      const pointPath = sublayerOf(STATION).getElement()
      expect(pulsePath?.parentNode).toBe(pointPath?.parentNode)
      expect(pulsePath && pointPath && pulsePath.compareDocumentPosition(pointPath)).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      )
    })

    it('grows and fades with the clock, like the pulse layer of MapLibre', async () => {
      const { clock, emit } = manualClock()
      const { rendered } = await render({ style: PULSE }, { clock })
      emit({ time: 0.375, isStill: false })
      const [pulse] = pulsesOf(rendered)
      const { growth, fade } = pulseShape(0.25, 12)
      expect(pulse?.getRadius()).toBe(4 + growth)
      expect(pulse?.options.fillOpacity).toBe(fade)
    })

    it('shows the still halo when the clock holds or the layer is paused', async () => {
      const { clock, emit } = manualClock()
      const style: LayerStyle = { ...PULSE, animation: { paused: true } }
      const { rendered } = await render({ style }, { clock })
      emit({ time: 0.375, isStill: false })
      expect(pulsesOf(rendered)[0]?.getRadius()).toBe(10)
    })

    it('grows from the edge of the selected point', async () => {
      const { clock, emit } = manualClock()
      const { rendered } = await render({ style: PULSE }, { clock })
      emit({ time: 0, isStill: false })
      rendered.setSelected?.(STATION)
      // El seleccionado crece 2 px (radio 6): el disco sale de ahí.
      expect(pulsesOf(rendered)[0]?.getRadius()).toBe(6)
    })

    it('pulses only the points of the rule that asks for it', async () => {
      const style: LayerStyle = {
        point: { radius: 4 },
        rules: [
          { label: 'Rojo', filter: ['==', 'nivel', 'rojo'], style: { point: { pulse: true } } },
        ],
      }
      const other = { ...STATION, id: 9, properties: { nivel: 'verde' } }
      const options = { data: { type: 'FeatureCollection', features: [STATION, other] } }
      const { rendered } = await render({ style, options } as Partial<LayerConfig>)
      expect(pulsesOf(rendered)).toHaveLength(1)
    })

    it('hides the pulse with the layer, and stops it when removed', async () => {
      const { clock, size } = manualClock()
      const { map, rendered } = await render({ style: PULSE }, { clock })
      const group = pointPulseGroupOf(rendered.event.instance)
      rendered.setVisible(false)
      expect(group && map.hasLayer(group)).toBe(false)
      rendered.setVisible(true)
      expect(group && map.hasLayer(group)).toBe(true)
      rendered.remove()
      expect(size()).toBe(0)
      expect(group && map.hasLayer(group)).toBe(false)
      expect(pointPulseGroupOf(rendered.event.instance)).toBeUndefined()
    })

    it('clips the pulse with its layer', async () => {
      const { map, rendered } = await render({ style: PULSE })
      const clip = createLeafletLayerClip(map, 'estaciones', rendered.event.instance)
      clip?.({ x: 0, y: 0, width: 10, height: 10 })
      expect(pulsesOf(rendered)[0]?.getElement()?.getAttribute('clip-path')).toMatch(
        /^url\(#gb-layer-clip-/,
      )
    })

    it('adds no pulse to points without it', async () => {
      const { rendered } = await render({ style: { point: { radius: 3 } } })
      expect(pointPulseGroupOf(rendered.event.instance)).toBeUndefined()
    })
  })

  describe('polygon patterns', () => {
    const BASIN: GeoJsonFeature = {
      type: 'Feature',
      id: 3,
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-4, 40],
            [-3, 40],
            [-3, 41],
            [-4, 40],
          ],
        ],
      },
      properties: {},
    }
    const PATTERN: LayerStyle = {
      polygon: { fill: '#0891b2', fillOpacity: 0.5, pattern: { kind: 'grid', color: '#111111' } },
      states: { selected: { color: '#ff0000' } },
    }

    async function renderBasin(style: LayerStyle) {
      const data: GeoJsonFeatureCollection = { type: 'FeatureCollection', features: [BASIN] }
      return render({ style, options: { data } })
    }

    function patternOf(path: Element | undefined) {
      const fill = path?.getAttribute('fill') ?? ''
      const id = /^url\(#(.+)\)$/.exec(fill)?.[1]
      return id ? path?.closest('svg')?.querySelector(`defs pattern#${id}`) : null
    }

    it('fills the polygon with the pattern tile, in the same SVG', async () => {
      const { sublayerOf } = await renderBasin(PATTERN)
      const basin = sublayerOf(BASIN)
      const pattern = patternOf(basin.getElement())
      expect(pattern).toBeTruthy()
      expect(pattern?.querySelector('rect')?.getAttribute('fill')).toBe('rgba(8, 145, 178, 0.5)')
      expect(pattern?.querySelectorAll('line')).toHaveLength(2)
      expect(pattern?.querySelector('line')?.getAttribute('stroke')).toBe('#111111')
      expect(basin.options.fillOpacity).toBe(1)
    })

    it('changes the background of the tile with the state (color and fill opacity), keeping the pattern', async () => {
      const { rendered, sublayerOf } = await renderBasin(PATTERN)
      rendered.setSelected?.(BASIN)
      const pattern = patternOf(sublayerOf(BASIN).getElement())
      expect(pattern?.querySelector('rect')?.getAttribute('fill')).toBe('rgba(255, 0, 0, 0.65)')
      expect(pattern?.querySelector('line')?.getAttribute('stroke')).toBe('#111111')
    })

    it('shares one tile between features painted the same, and keeps it when shown again', async () => {
      const { rendered, sublayerOf } = await renderBasin(PATTERN)
      rendered.setVisible(false)
      rendered.setVisible(true)
      const path = sublayerOf(BASIN).getElement()
      expect(patternOf(path)).toBeTruthy()
      expect(path?.closest('svg')?.querySelectorAll('defs.gb-patterns pattern')).toHaveLength(1)
    })

    it('keeps the extruded polygons flat, with their fill', async () => {
      const { sublayerOf } = await renderBasin({
        polygon: { fill: '#0891b2', extrusion: { height: 20 } },
      })
      expect(sublayerOf(BASIN).getElement()?.getAttribute('fill')).toBe('#0891b2')
    })
  })

  describe('heatmap', () => {
    const points: GeoJsonFeatureCollection = {
      type: 'FeatureCollection',
      features: [STATION, { ...STATION, id: 3, properties: { lluvia: 10 } }, RIVER],
    }
    const putImageData = vi.fn()

    beforeEach(() => {
      putImageData.mockClear()
      vi.spyOn(Leaflet.Map.prototype, 'getSize').mockImplementation(() => Leaflet.point(200, 150))
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
        createImageData: (width: number, height: number) => ({
          width,
          height,
          data: new Uint8ClampedArray(width * height * 4),
        }),
        putImageData,
        // Las etiquetas miden su texto con el mismo canvas.
        measureText: () => ({ width: 10 }),
      } as unknown as CanvasRenderingContext2D)
    })
    afterEach(() => vi.restoreAllMocks())

    async function renderHeatmap(style: LayerStyle) {
      const map = realMap()
      const layer = {
        id: 'estaciones',
        name: 'Estaciones',
        type: 'geojson',
        visible: true,
        options: { data: points },
        style,
      } as LayerConfig
      const rendered = await leafletLayerRegistry.geojson.render(map, layer, {})
      const group = rendered.event.instance as L.GeoJSON
      const canvas = () =>
        map.getPane('estaciones-heatmap')?.querySelector('canvas') as HTMLCanvasElement | null
      const isHeatShown = () => canvas()?.style.display !== 'none'
      /** Píxeles con algo de color en el último dibujo. */
      const paintedPixels = () => {
        const image = putImageData.mock.calls.at(-1)?.[0] as ImageData | undefined
        return [...(image?.data ?? [])].filter((_, index) => index % 4 === 3).filter(Boolean).length
      }
      return { map, rendered, group, canvas, isHeatShown, paintedPixels }
    }

    it('paints the density of the points in a canvas, without the features', async () => {
      // Sin `resolveColor`, los tokens de la rampa por defecto no se resuelven: colores propios.
      const { map, group, canvas, isHeatShown, paintedPixels } = await renderHeatmap({
        heatmap: {
          colors: [
            [0, 'rgba(0, 0, 0, 0)'],
            [1, '#ff0000'],
          ],
        },
      })
      expect(canvas()).not.toBeNull()
      expect(isHeatShown()).toBe(true)
      expect(paintedPixels()).toBeGreaterThan(0)
      expect(map.hasLayer(group)).toBe(false)
    })

    it('applies the opacity of the heatmap times the one of the layer', async () => {
      const { canvas } = await renderHeatmap({ heatmap: { opacity: 0.5 } })
      expect(canvas()?.style.opacity).toBe('0.5')
    })

    it('switches to the features at maxZoom and back', async () => {
      const { map, group, isHeatShown } = await renderHeatmap({ heatmap: { maxZoom: 8 } })
      expect(map.hasLayer(group)).toBe(false)
      map.setZoom(9, { animate: false })
      expect(map.hasLayer(group)).toBe(true)
      expect(isHeatShown()).toBe(false)
      map.setZoom(7, { animate: false })
      expect(map.hasLayer(group)).toBe(false)
      expect(isHeatShown()).toBe(true)
    })

    it('hides the labels while the heatmap is shown', async () => {
      const { map } = await renderHeatmap({ heatmap: { maxZoom: 8 }, label: { text: 'E' } })
      const labels = () => map.getPane('estaciones-labels')?.querySelectorAll('.gb-feature-label')
      expect(labels()?.length ?? 0).toBe(0)
      map.setZoom(9, { animate: false })
      expect(labels()?.length).toBeGreaterThan(0)
    })

    it('hides the heatmap with the layer, and keeps it hidden past maxZoom', async () => {
      const { map, rendered, group, isHeatShown } = await renderHeatmap({
        heatmap: { maxZoom: 8 },
      })
      rendered.setVisible?.(false)
      expect(isHeatShown()).toBe(false)
      map.setZoom(9, { animate: false })
      expect(map.hasLayer(group)).toBe(false)
      rendered.setVisible?.(true)
      expect(map.hasLayer(group)).toBe(true)
    })

    it('draws again on restyle and removes the canvas with the layer', async () => {
      const { rendered, canvas } = await renderHeatmap({ heatmap: true })
      const draws = putImageData.mock.calls.length
      rendered.restyle?.()
      expect(putImageData.mock.calls.length).toBe(draws + 1)
      rendered.remove()
      expect(canvas()).toBeNull()
    })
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
