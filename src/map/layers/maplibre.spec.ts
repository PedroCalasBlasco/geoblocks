import { describe, expect, it, vi } from 'vitest'
import type { MapLibreMap } from 'maplibre-gl'
import type { GeoJsonFeature, LayerConfig } from '@/map/types/layers'
import { maplibreLayerRegistry } from './maplibre'
import { manualClock } from '@/map/utils/animationClock.fixtures'
import { shiftedDash } from '@/map/utils/lineFlow'

type Handler = () => void

/**
 * Mapa de MapLibre simulado. `isStyleLoaded()` y `style._loaded` van por
 * separado, como en el real: tras arrancar, el primero vuelve a dar `false`
 * cada vez que cargan teselas, mientras que el segundo sigue en `true`.
 */
function fakeMap({ styleParsed, tilesLoading }: { styleParsed: boolean; tilesLoading: boolean }) {
  const once = new Map<string, Handler>()
  const canvasContainer = document.createElement('div')
  const map = {
    style: { _loaded: styleParsed },
    isStyleLoaded: () => styleParsed && !tilesLoading,
    once: vi.fn((event: string, handler: Handler) => once.set(event, handler)),
    addSource: vi.fn(),
    addLayer: vi.fn(),
    on: vi.fn(),
    off: vi.fn(),
    removeLayer: vi.fn(),
    removeSource: vi.fn(),
    triggerRepaint: vi.fn(),
    getCanvasContainer: vi.fn(() => canvasContainer),
    getSource: vi.fn(() => ({})),
    getLayer: vi.fn(() => ({})),
    setFeatureState: vi.fn(),
    setPaintProperty: vi.fn(),
    setLayoutProperty: vi.fn(),
  }
  return {
    map,
    finishStyle: () => {
      map.style._loaded = true
      once.get('style.load')?.()
    },
  }
}

const LAYER: LayerConfig = {
  id: 'rios',
  name: 'Ríos',
  type: 'geojson',
  visible: true,
  options: { data: { type: 'FeatureCollection', features: [] } },
}

describe('maplibreLayerRegistry · style wait', () => {
  it('adds a layer right away while tiles are loading after the map has started', async () => {
    const fake = fakeMap({ styleParsed: true, tilesLoading: true })
    await maplibreLayerRegistry.geojson.render(fake.map as unknown as MapLibreMap, LAYER, {})
    expect(fake.map.addSource).toHaveBeenCalledWith(
      'rios',
      expect.objectContaining({ type: 'geojson' }),
    )
    expect(fake.map.once).not.toHaveBeenCalled()
  })

  it('waits for style.load when the style itself is not loaded yet', async () => {
    const fake = fakeMap({ styleParsed: false, tilesLoading: false })
    const rendering = maplibreLayerRegistry.geojson.render(
      fake.map as unknown as MapLibreMap,
      LAYER,
      {},
    )
    await Promise.resolve()
    expect(fake.map.addSource).not.toHaveBeenCalled()
    fake.finishStyle()
    await rendering
    expect(fake.map.addSource).toHaveBeenCalledTimes(1)
  })
})

describe('maplibreLayerRegistry · selection', () => {
  const TAJO: GeoJsonFeature = { type: 'Feature', id: 3, geometry: null, properties: {} }
  const JARAMA: GeoJsonFeature = { type: 'Feature', id: 7, geometry: null, properties: {} }

  async function renderStarted(config: LayerConfig = LAYER) {
    const fake = fakeMap({ styleParsed: true, tilesLoading: false })
    const layer = await maplibreLayerRegistry.geojson.render(
      fake.map as unknown as MapLibreMap,
      config,
      {},
    )
    return { map: fake.map, layer }
  }

  it('numbers the features so they can carry a selected state', async () => {
    const { map } = await renderStarted()
    expect(map.addSource).toHaveBeenCalledWith(
      'rios',
      expect.objectContaining({ generateId: true }),
    )
  })

  it('adds a glow layer under the outlines, the lines and the points', async () => {
    const { map } = await renderStarted()
    const ids = map.addLayer.mock.calls.map(([spec]) => (spec as { id: string }).id)
    expect(ids).toHaveLength(7)
    expect(ids.filter((id) => id.includes('glow'))).toEqual([
      'rios-outline-glow',
      'rios-line-glow',
      'rios-circle-glow',
    ])
  })

  it('moves the selected state from one feature to the next and clears it with null', async () => {
    const { map, layer } = await renderStarted()
    layer.setSelected?.(TAJO)
    layer.setSelected?.(JARAMA)
    layer.setSelected?.(null)
    expect(map.setFeatureState.mock.calls).toEqual([
      [{ source: 'rios', id: 3 }, { selected: true }],
      [{ source: 'rios', id: 3 }, { selected: false }],
      [{ source: 'rios', id: 7 }, { selected: true }],
      [{ source: 'rios', id: 7 }, { selected: false }],
    ])
  })

  it('moves the hover state on its own, apart from the selected one', async () => {
    const { map, layer } = await renderStarted()
    layer.setSelected?.(TAJO)
    layer.setHovered?.(JARAMA)
    layer.setHovered?.(JARAMA)
    layer.setHovered?.(null)
    expect(map.setFeatureState.mock.calls).toEqual([
      [{ source: 'rios', id: 3 }, { selected: true }],
      [{ source: 'rios', id: 7 }, { hover: true }],
      [{ source: 'rios', id: 7 }, { hover: false }],
    ])
  })

  it('repaints the layer dimmed while it has a selection, if its style dims', async () => {
    const { map, layer } = await renderStarted({ ...LAYER, style: { states: { dimmed: true } } })
    const fillOpacity = () =>
      map.setPaintProperty.mock.calls.filter(
        ([id, property]) => id === 'rios-fill' && property === 'fill-opacity',
      )
    layer.setSelected?.(TAJO)
    expect(JSON.stringify(fillOpacity().at(-1)?.[2])).toContain('0.35')
    const repaints = fillOpacity().length
    layer.setSelected?.(JARAMA)
    expect(fillOpacity()).toHaveLength(repaints)
    layer.setSelected?.(null)
    expect(fillOpacity().at(-1)?.[2]).not.toEqual(fillOpacity().at(-2)?.[2])
  })

  it('does not repaint on selection when the style does not dim', async () => {
    const { map, layer } = await renderStarted()
    layer.setSelected?.(TAJO)
    expect(map.setPaintProperty).not.toHaveBeenCalled()
  })

  it('does nothing once the source is gone', async () => {
    const { map, layer } = await renderStarted()
    map.getSource.mockReturnValue(undefined as unknown as object)
    layer.setSelected?.(TAJO)
    expect(map.setFeatureState).not.toHaveBeenCalled()
  })
})

describe('maplibreLayerRegistry · hover', () => {
  type LayerHandler = (event: unknown) => void

  async function renderHoverable(onFeatureHovered = vi.fn()) {
    const fake = fakeMap({ styleParsed: true, tilesLoading: false })
    const layer = await maplibreLayerRegistry.geojson.render(
      fake.map as unknown as MapLibreMap,
      LAYER,
      { onFeatureHovered },
    )
    function handler(type: string): LayerHandler {
      const call = fake.map.on.mock.calls.find(([name]) => name === type)
      return call?.[2] as LayerHandler
    }
    function move(id: number, properties: Record<string, unknown> = {}) {
      handler('mousemove')({
        features: [{ type: 'Feature', id, geometry: null, properties }],
        lngLat: { lng: -3.7, lat: 40.4 },
      })
    }
    return { map: fake.map, layer, onFeatureHovered, move, leave: () => handler('mouseleave')({}) }
  }

  it('listens to all its interactive style layers together', async () => {
    const { map } = await renderHoverable()
    const call = map.on.mock.calls.find(([name]) => name === 'mousemove')
    expect(call?.[1]).toEqual(['rios-fill', 'rios-outline', 'rios-line', 'rios-circle'])
  })

  it('reports the feature under the pointer only when it changes, and null on leaving', async () => {
    const { onFeatureHovered, move, leave } = await renderHoverable()
    move(3, { nombre: 'Tajo' })
    move(3, { nombre: 'Tajo' })
    move(7)
    leave()
    leave()
    expect(onFeatureHovered.mock.calls.map(([event]) => event?.feature.id ?? null)).toEqual([
      3,
      7,
      null,
    ])
    expect(onFeatureHovered.mock.calls[0]?.[0]).toMatchObject({
      layerId: 'rios',
      properties: { nombre: 'Tajo' },
      coordinates: [-3.7, 40.4],
    })
  })

  it('shows the pointer cursor on the canvas container while over a feature', async () => {
    const { map, move, leave } = await renderHoverable()
    move(3)
    expect(map.getCanvasContainer().style.cursor).toBe('pointer')
    leave()
    expect(map.getCanvasContainer().style.cursor).toBe('')
  })

  it('stops listening and clears the hover when the layer is removed', async () => {
    const { map, layer, onFeatureHovered, move } = await renderHoverable()
    move(3)
    layer.remove()
    expect(map.off.mock.calls.map(([name]) => name)).toEqual(
      expect.arrayContaining(['mousemove', 'mouseleave']),
    )
    expect(onFeatureHovered).toHaveBeenLastCalledWith(null)
  })

  it('does not listen to the pointer without the hook', async () => {
    const fake = fakeMap({ styleParsed: true, tilesLoading: false })
    await maplibreLayerRegistry.geojson.render(fake.map as unknown as MapLibreMap, LAYER, {})
    const events = fake.map.on.mock.calls.map(([name]) => name)
    expect(events).not.toContain('mousemove')
    expect(events).not.toContain('mouseleave')
  })
})

describe('maplibreLayerRegistry · style', () => {
  function paintOf(map: ReturnType<typeof fakeMap>['map'], id: string) {
    const call = map.addLayer.mock.calls.find(([spec]) => (spec as { id: string }).id === id)
    return (call?.[0] as { paint: Record<string, unknown> }).paint
  }

  it('paints the layer with its style, its colors resolved for the theme', async () => {
    const fake = fakeMap({ styleParsed: true, tilesLoading: false })
    const layer: LayerConfig = { ...LAYER, style: { line: { color: 'var(--gb-data-cat-2)' } } }
    await maplibreLayerRegistry.geojson.render(fake.map as unknown as MapLibreMap, layer, {
      resolveColor: (color) => `light:${color}`,
    })
    expect(paintOf(fake.map, 'rios-line')['line-color']).toBe('light:var(--gb-data-cat-2)')
  })

  it('keeps the length of the lines in the source only when a line has a gradient', async () => {
    const plain = fakeMap({ styleParsed: true, tilesLoading: false })
    await maplibreLayerRegistry.geojson.render(plain.map as unknown as MapLibreMap, LAYER, {})
    expect(plain.map.addSource.mock.calls[0]?.[1]).toMatchObject({ lineMetrics: false })
    const fake = fakeMap({ styleParsed: true, tilesLoading: false })
    const layer: LayerConfig = {
      ...LAYER,
      style: {
        rules: [{ label: 'A', filter: ['has', 'a'], style: { line: { gradient: [[0, '#000']] } } }],
      },
    }
    await maplibreLayerRegistry.geojson.render(fake.map as unknown as MapLibreMap, layer, {})
    expect(fake.map.addSource.mock.calls[0]?.[1]).toMatchObject({ lineMetrics: true })
    expect(paintOf(fake.map, 'rios-rule-0-line')['line-gradient']).toEqual([
      'interpolate',
      ['linear'],
      ['line-progress'],
      0,
      '#000',
    ])
  })

  it('repaints with the colors resolved again on restyle', async () => {
    const fake = fakeMap({ styleParsed: true, tilesLoading: false })
    let theme = 'light'
    const layer: LayerConfig = { ...LAYER, style: { color: 'x' } }
    const rendered = await maplibreLayerRegistry.geojson.render(
      fake.map as unknown as MapLibreMap,
      layer,
      { resolveColor: (color) => `${theme}:${color}` },
    )
    theme = 'dark'
    rendered.restyle?.()
    expect(fake.map.setPaintProperty).toHaveBeenCalledWith('rios-line', 'line-color', 'dark:x')
  })

  it('writes the numbers of the labels in the locale of the hooks, again on restyle', async () => {
    const fake = fakeMap({ styleParsed: true, tilesLoading: false })
    let locale = 'en-GB'
    const layer: LayerConfig = { ...LAYER, style: { label: { text: '{q}' } } }
    const rendered = await maplibreLayerRegistry.geojson.render(
      fake.map as unknown as MapLibreMap,
      layer,
      { locale: () => locale },
    )
    const field = JSON.stringify(
      fake.map.addLayer.mock.calls.find(
        ([spec]) => (spec as { id: string }).id === 'rios-point-label',
      )?.[0],
    )
    expect(field).toContain('"locale":"en-GB"')
    locale = 'es-ES'
    rendered.restyle?.()
    const relaid = fake.map.setLayoutProperty.mock.calls.find(
      ([id, property]) => id === 'rios-point-label' && property === 'text-field',
    )
    expect(JSON.stringify(relaid?.[2])).toContain('"locale":"es-ES"')
  })
})

describe('maplibreLayerRegistry · clusters', () => {
  const POINT = {
    type: 'Feature',
    properties: {},
    geometry: { type: 'Point', coordinates: [-3.7, 40.4] },
  }
  const LINE = {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'LineString',
      coordinates: [
        [-4, 40],
        [-3, 41],
      ],
    },
  }
  const CLUSTERED = {
    ...LAYER,
    options: { data: { type: 'FeatureCollection', features: [POINT, LINE] } },
    style: { cluster: { radius: 40, maxZoom: 12 } },
  } as LayerConfig

  async function renderClustered(layer: LayerConfig = CLUSTERED) {
    const fake = fakeMap({ styleParsed: true, tilesLoading: false })
    const getClusterExpansionZoom = vi.fn(async () => 9)
    fake.map.getSource.mockReturnValue({ getClusterExpansionZoom })
    const easeTo = vi.fn()
    Object.assign(fake.map, { easeTo })
    const rendered = await maplibreLayerRegistry.geojson.render(
      fake.map as unknown as MapLibreMap,
      layer,
      {},
    )
    function clusterClick(): ((event: unknown) => void) | undefined {
      const call = fake.map.on.mock.calls.find(
        ([name, ids]) => name === 'click' && Array.isArray(ids) && ids.includes('rios-cluster'),
      )
      return call?.[2] as ((event: unknown) => void) | undefined
    }
    return { map: fake.map, rendered, getClusterExpansionZoom, easeTo, clusterClick }
  }

  it('clusters only the points of the source, with the options of the style', async () => {
    const { map } = await renderClustered()
    expect(map.addSource).toHaveBeenCalledWith(
      'rios',
      expect.objectContaining({
        data: { type: 'FeatureCollection', features: [POINT] },
        cluster: true,
        clusterRadius: 40,
        clusterMaxZoom: 12,
      }),
    )
  })

  it('downloads the data of a URL to keep only its points', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ type: 'FeatureCollection', features: [POINT, LINE] }),
    }))
    vi.stubGlobal('fetch', fetchMock)
    try {
      const { map } = await renderClustered({
        ...CLUSTERED,
        options: { data: 'https://example.com/estaciones.geojson' },
      } as LayerConfig)
      expect(fetchMock).toHaveBeenCalledWith('https://example.com/estaciones.geojson')
      expect(map.addSource.mock.calls[0]?.[1]).toMatchObject({
        data: { type: 'FeatureCollection', features: [POINT] },
      })
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('does not cluster without the cluster style', async () => {
    const fake = fakeMap({ styleParsed: true, tilesLoading: false })
    await maplibreLayerRegistry.geojson.render(fake.map as unknown as MapLibreMap, LAYER, {})
    expect(fake.map.addSource.mock.calls[0]?.[1]).not.toHaveProperty('cluster')
  })

  it('zooms into a cluster when clicked', async () => {
    const { getClusterExpansionZoom, easeTo, clusterClick } = await renderClustered()
    clusterClick()?.({
      features: [
        {
          geometry: { type: 'Point', coordinates: [-3.7, 40.4] },
          properties: { cluster: true, cluster_id: 5, point_count: 3 },
        },
      ],
    })
    await vi.waitFor(() => expect(easeTo).toHaveBeenCalled())
    expect(getClusterExpansionZoom).toHaveBeenCalledWith(5)
    expect(easeTo).toHaveBeenCalledWith(expect.objectContaining({ center: [-3.7, 40.4], zoom: 9 }))
  })

  it('does not listen to cluster clicks with zoomOnClick: false', async () => {
    const { clusterClick } = await renderClustered({
      ...LAYER,
      style: { cluster: { zoomOnClick: false } },
    })
    expect(clusterClick()).toBeUndefined()
  })

  it('stops listening to cluster clicks when the layer is removed', async () => {
    const { map, rendered, clusterClick } = await renderClustered()
    const handler = clusterClick()
    rendered.remove()
    expect(map.off).toHaveBeenCalledWith('click', ['rios-cluster'], handler)
  })
})

describe('maplibreLayerRegistry · raster adjustments', () => {
  const RASTER_LAYERS: LayerConfig[] = [
    {
      id: 'ortofoto',
      name: 'Ortofoto',
      type: 'wms',
      visible: true,
      options: { url: 'https://example.com/wms', layers: 'ortofoto' },
    },
    {
      id: 'topo',
      name: 'Topográfico',
      type: 'tiles',
      visible: true,
      options: { url: 'https://example.com/{z}/{x}/{y}.png' },
    },
    {
      id: 'mtn',
      name: 'MTN',
      type: 'wmts',
      visible: true,
      options: { url: 'https://example.com/wmts', layer: 'MTN' },
    },
  ]

  it.each(RASTER_LAYERS)('paints the adjustments of a $type layer', async (config) => {
    const fake = fakeMap({ styleParsed: true, tilesLoading: false })
    await maplibreLayerRegistry[config.type].render(
      fake.map as unknown as MapLibreMap,
      {
        ...config,
        opacity: 0.7,
        style: {
          raster: { brightness: -0.2, saturation: -1, hueRotate: 30, resampling: 'nearest' },
        },
      },
      {},
    )
    expect(fake.map.addLayer).toHaveBeenCalledWith(
      expect.objectContaining({
        id: `${config.id}-raster`,
        type: 'raster',
        paint: {
          'raster-opacity': 0.7,
          'raster-brightness-min': 0,
          'raster-brightness-max': 0.8,
          'raster-contrast': 0,
          'raster-saturation': -1,
          'raster-hue-rotate': 30,
          'raster-resampling': 'nearest',
        },
      }),
    )
  })

  it('sends a client SLD with every WMS GetMap', async () => {
    const fake = fakeMap({ styleParsed: true, tilesLoading: false })
    const sldBody =
      '<StyledLayerDescriptor version="1.0.0"><Name>a&b</Name></StyledLayerDescriptor>'
    await maplibreLayerRegistry.wms.render(
      fake.map as unknown as MapLibreMap,
      {
        ...RASTER_LAYERS[0]!,
        options: { url: 'https://example.com/wms', layers: 'ortofoto', sldBody },
      },
      {},
    )
    const source = fake.map.addSource.mock.calls[0]?.[1] as { tiles: string[] }
    const url = new URL(source.tiles[0]!.replace('{bbox-epsg-3857}', '0,0,1,1'))
    expect(url.searchParams.get('sld_body')).toBe(sldBody)
  })

  it('reports invalid adjustments as a load error without touching the map', async () => {
    const fake = fakeMap({ styleParsed: true, tilesLoading: false })
    const config = RASTER_LAYERS[0]!
    const rendered = await maplibreLayerRegistry.wms.render(
      fake.map as unknown as MapLibreMap,
      { ...config, style: { raster: { contrast: 3 } } },
      {},
    )
    expect(rendered.event.error?.message).toMatch(/raster\.contrast/)
    expect(fake.map.addSource).not.toHaveBeenCalled()
  })
})

describe('maplibreLayerRegistry · line flow', () => {
  const FLOWING: LayerConfig = { ...LAYER, style: { line: { width: 4, flow: { speed: 1 } } } }

  function dashCalls(fake: ReturnType<typeof fakeMap>) {
    return fake.map.setPaintProperty.mock.calls.filter(
      ([, property]) => property === 'line-dasharray',
    )
  }

  it('moves the pattern of the flow layer on every frame of the clock, only when it changes', async () => {
    const fake = fakeMap({ styleParsed: true, tilesLoading: false })
    const { clock, emit } = manualClock()
    await maplibreLayerRegistry.geojson.render(fake.map as unknown as MapLibreMap, FLOWING, {
      clock,
    })
    emit({ time: 0.25, isStill: false })
    emit({ time: 0.25, isStill: false })
    const calls = dashCalls(fake)
    expect(calls.at(-1)).toEqual([
      'rios-flow',
      'line-dasharray',
      ['literal', shiftedDash([2, 3], 0.25)],
    ])
    // El mismo patrón otra vez no repinta.
    expect(calls.filter(([, , value]) => JSON.stringify(value).includes('1.25'))).toHaveLength(1)
  })

  it('shows the plain pattern when the clock holds it still or the layer pauses it', async () => {
    const fake = fakeMap({ styleParsed: true, tilesLoading: false })
    const { clock, emit } = manualClock()
    const paused: LayerConfig = {
      ...FLOWING,
      style: { ...FLOWING.style, animation: { paused: true } },
    }
    await maplibreLayerRegistry.geojson.render(fake.map as unknown as MapLibreMap, paused, {
      clock,
    })
    emit({ time: 0.25, isStill: false })
    expect(
      dashCalls(fake).every(([, , value]) => JSON.stringify(value) === '["literal",[0,0,2,3]]'),
    ).toBe(true)
  })

  it('lets go of the clock when the layer is removed', async () => {
    const fake = fakeMap({ styleParsed: true, tilesLoading: false })
    const { clock, size } = manualClock()
    const rendered = await maplibreLayerRegistry.geojson.render(
      fake.map as unknown as MapLibreMap,
      FLOWING,
      { clock },
    )
    expect(size()).toBe(1)
    rendered.remove()
    expect(size()).toBe(0)
  })

  it('does not use the clock without a flow', async () => {
    const fake = fakeMap({ styleParsed: true, tilesLoading: false })
    const { clock, size } = manualClock()
    await maplibreLayerRegistry.geojson.render(fake.map as unknown as MapLibreMap, LAYER, { clock })
    expect(size()).toBe(0)
  })
})

describe('maplibreLayerRegistry · point pulse', () => {
  const PULSING: LayerConfig = { ...LAYER, style: { point: { radius: 4, pulse: { period: 1 } } } }

  function pulseCalls(fake: ReturnType<typeof fakeMap>, property: string) {
    return fake.map.setPaintProperty.mock.calls.filter(
      ([layerId, name]) => layerId === 'rios-pulse' && name === property,
    )
  }
  /** Si el valor pintado (con los estados en un `case`) lleva esta expresión. */
  function paints(call: unknown[] | undefined, expression: unknown[]) {
    return JSON.stringify(call?.[2]).includes(JSON.stringify(expression))
  }

  it('grows and fades the pulse on every frame of the clock, only when it changes', async () => {
    const fake = fakeMap({ styleParsed: true, tilesLoading: false })
    const { clock, emit } = manualClock()
    await maplibreLayerRegistry.geojson.render(fake.map as unknown as MapLibreMap, PULSING, {
      clock,
    })
    emit({ time: 0.25, isStill: false })
    emit({ time: 0.25, isStill: false })
    const radius = pulseCalls(fake, 'circle-radius')
    // Un cuarto del pulso: 3 de los 12 px que crece.
    expect(paints(radius.at(-1), ['+', 4, 3])).toBe(true)
    expect(radius.filter((call) => paints(call, ['+', 4, 3]))).toHaveLength(1)
    expect(paints(pulseCalls(fake, 'circle-opacity').at(-1), ['*', 1, 0.375])).toBe(true)
  })

  it('shows the still halo when the layer is paused', async () => {
    const fake = fakeMap({ styleParsed: true, tilesLoading: false })
    const { clock, emit } = manualClock()
    const paused: LayerConfig = {
      ...PULSING,
      style: { ...PULSING.style, animation: { paused: true } },
    }
    await maplibreLayerRegistry.geojson.render(fake.map as unknown as MapLibreMap, paused, {
      clock,
    })
    emit({ time: 0.25, isStill: false })
    const radius = pulseCalls(fake, 'circle-radius')
    expect(radius.length).toBeGreaterThan(0)
    // Quieto: el halo a medio crecer, 6 de los 12 px.
    expect(radius.every((call) => paints(call, ['+', 4, 6]))).toBe(true)
  })

  it('paints the frame again after a restyle, even in the same phase', async () => {
    const fake = fakeMap({ styleParsed: true, tilesLoading: false })
    const { clock, emit } = manualClock()
    const rendered = await maplibreLayerRegistry.geojson.render(
      fake.map as unknown as MapLibreMap,
      PULSING,
      { clock },
    )
    emit({ time: 0.25, isStill: false })
    const before = pulseCalls(fake, 'circle-radius').length
    rendered.restyle?.()
    emit({ time: 0.25, isStill: false })
    expect(paints(pulseCalls(fake, 'circle-radius').at(-1), ['+', 4, 3])).toBe(true)
    expect(pulseCalls(fake, 'circle-radius').length).toBeGreaterThan(before + 1)
  })
})

describe('maplibreLayerRegistry · line waves', () => {
  it('moves every wave out on each frame of the clock', async () => {
    const fake = fakeMap({ styleParsed: true, tilesLoading: false })
    const { clock, emit } = manualClock()
    const waving: LayerConfig = { ...LAYER, style: { line: { width: 4, waves: { period: 1 } } } }
    await maplibreLayerRegistry.geojson.render(fake.map as unknown as MapLibreMap, waving, {
      clock,
    })
    emit({ time: 0.25, isStill: false })
    const offsets = fake.map.setPaintProperty.mock.calls.filter(
      ([layerId, property]) => layerId === 'rios-wave-1' && property === 'line-offset',
    )
    // La segunda onda, un cuarto de vuelta más allá: borde (2) + 1,25 · 6 px.
    expect(offsets.at(-1)?.[2]).toEqual(['+', ['*', 4, 0.5], 7.5])
  })
})
