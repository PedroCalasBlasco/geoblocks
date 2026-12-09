import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MapLibreMap } from 'maplibre-gl'
import type { LayerConfig, VectorFieldGrid } from '@/map/types/layers'
import { manualClock } from '@/map/utils/animationClock.fixtures'
import { parseVectorField, toMercator } from '@/map/utils/vectorField'
import { maplibreLayerRegistry } from './maplibre'
import { stubCanvasContext } from './particleCanvas.fixtures'
import { createMaplibreVectorField, maplibreParticleView } from './maplibreVectorField'
import { createParticleCanvas } from './particleCanvas'
import { PARTICLES_DEFAULTS } from './style/particles'

const GRID: VectorFieldGrid = {
  bbox: [-10, 36, 0, 44],
  width: 2,
  height: 2,
  u: [4, 4, 4, 4],
  v: [0, 0, 0, 0],
}

type Handler = () => void

/** Mapa de MapLibre simulado con una fuente `canvas` que apunta sus subidas. */
function fakeMap({ zoom = 6, size = [800, 600] } = {}) {
  const handlers = new Map<string, Handler>()
  const once = new Map<string, Handler>()
  const container = document.createElement('div')
  Object.defineProperty(container, 'clientWidth', { value: size[0] })
  Object.defineProperty(container, 'clientHeight', { value: size[1] })
  const sources = new Map<string, Record<string, unknown>>()
  const layers = new Map<string, unknown>()
  const source = {
    play: vi.fn(),
    pause: vi.fn(),
    setCoordinates: vi.fn(),
  }
  const map = {
    style: { _loaded: true },
    isStyleLoaded: () => true,
    getBounds: () => ({
      getWest: () => -9,
      getEast: () => -1,
      getNorth: () => 43,
      getSouth: () => 37,
    }),
    getZoom: () => zoom,
    getContainer: () => container,
    addSource: vi.fn((id: string, spec: Record<string, unknown>) => {
      sources.set(id, Object.assign(source, { spec }))
    }),
    addLayer: vi.fn((layer: { id: string }) => layers.set(layer.id, layer)),
    getSource: (id: string) => sources.get(id),
    getLayer: (id: string) => layers.get(id),
    removeLayer: vi.fn((id: string) => layers.delete(id)),
    removeSource: vi.fn((id: string) => sources.delete(id)),
    setLayoutProperty: vi.fn(),
    setPaintProperty: vi.fn(),
    on: vi.fn((event: string, handler: Handler) => handlers.set(event, handler)),
    off: vi.fn((event: string) => handlers.delete(event)),
    once: vi.fn((event: string, handler: Handler) => once.set(event, handler)),
  }
  return {
    map: map as unknown as MapLibreMap,
    raw: map,
    source,
    fire: (event: string) => handlers.get(event)?.(),
    render: () => {
      const handler = once.get('render')
      once.delete('render')
      handler?.()
    },
    listeners: () => handlers.size,
  }
}

let canvases: ReturnType<typeof stubCanvasContext>

beforeEach(() => {
  canvases = stubCanvasContext()
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('maplibreParticleView', () => {
  it('covers the Mercator box of the view at the scale of the map', () => {
    const { map } = fakeMap({ zoom: 6 })
    const { view, coordinates } = maplibreParticleView(map)
    const start = toMercator(-9, 43)
    const end = toMercator(-1, 37)
    expect(view).toMatchObject({ x0: start.x, y0: start.y, x1: end.x, y1: end.y })
    expect(view.width).toBe(Math.round((end.x - start.x) * 512 * 2 ** 6))
    expect(coordinates[0][0]).toBeCloseTo(-9)
    expect(coordinates[0][1]).toBeCloseTo(43)
    expect(coordinates[2][0]).toBeCloseTo(-1)
    expect(coordinates[2][1]).toBeCloseTo(37)
  })

  it('caps the canvas at twice the map when the view is huge', () => {
    const { map } = fakeMap({ zoom: 12, size: [800, 600] })
    const { view } = maplibreParticleView(map)
    expect(Math.max(view.width, view.height)).toBeLessThanOrEqual(1600)
    // Mantiene la proporción del rectángulo.
    const start = toMercator(-9, 43)
    const end = toMercator(-1, 37)
    expect(view.width / view.height).toBeCloseTo((end.x - start.x) / (end.y - start.y), 1)
  })
})

describe('createMaplibreVectorField', () => {
  function create(options: { clock?: ReturnType<typeof manualClock>; isPaused?: boolean } = {}) {
    const fake = fakeMap()
    const animation = () => ({ speed: 1, isPaused: options.isPaused ?? false })
    const handle = createMaplibreVectorField(fake.map, {
      sourceId: 'wind',
      layerId: 'wind-raster',
      createPainter: (canvas) =>
        createParticleCanvas({
          canvas,
          field: parseVectorField(GRID),
          particles: () => ({ ...PARTICLES_DEFAULTS, color: '#123456', colorBy: 'speed' }),
          animation,
        }),
      animation,
      clock: options.clock?.clock,
      opacity: 0.7,
      attribution: 'NOAA GFS',
    })
    return { ...fake, handle }
  }

  it('adds a still canvas source and the raster layer that paints it', () => {
    const { raw, source } = create({ clock: manualClock() })
    expect(raw.addSource).toHaveBeenCalledWith(
      'wind',
      expect.objectContaining({ type: 'canvas', animate: false }),
    )
    expect(raw.addLayer).toHaveBeenCalledWith({
      id: 'wind-raster',
      type: 'raster',
      source: 'wind',
      paint: { 'raster-opacity': 0.7, 'raster-fade-duration': 0 },
    })
    expect((source as { attribution?: string }).attribution).toBe('NOAA GFS')
  })

  it('plays until the next render after placing the canvas', () => {
    const { source, render } = create({ clock: manualClock() })
    expect(source.play).toHaveBeenCalled()
    expect(source.pause).not.toHaveBeenCalled()
    render()
    expect(source.pause).toHaveBeenCalledTimes(1)
  })

  it('uploads each frame painted by the clock at once', () => {
    const clock = manualClock()
    const { source, render } = create({ clock })
    render()
    source.play.mockClear()
    source.pause.mockClear()
    clock.emit({ time: 0.05, isStill: false })
    expect(source.play).toHaveBeenCalledTimes(1)
    expect(source.pause).toHaveBeenCalledTimes(1)
    expect(canvases.last()!.strokes).toContain('#123456')
  })

  it('does not upload a frame that paints nothing new', () => {
    const { source, render } = create({ isPaused: true, clock: manualClock() })
    render()
    source.play.mockClear()
    // Ya tiene pintada la versión quieta: no hay nada que subir.
    expect(canvases.last()!.strokes.length).toBeGreaterThan(0)
    expect(source.play).not.toHaveBeenCalled()
  })

  it('moves the canvas to the new view after each move', () => {
    const { source, fire, render } = create()
    render()
    fire('moveend')
    expect(source.setCoordinates).toHaveBeenCalledTimes(1)
    expect(source.play).toHaveBeenCalledTimes(2)
  })

  it('changes the opacity of its raster layer', () => {
    const { handle, raw } = create()
    handle.setOpacity(0.25)
    expect(raw.setPaintProperty).toHaveBeenCalledWith('wind-raster', 'raster-opacity', 0.25)
  })

  it('uploads again on the next render when it is refreshed', () => {
    const { handle, source, render } = create()
    render()
    source.play.mockClear()
    handle.refresh()
    expect(source.play).toHaveBeenCalledTimes(1)
  })

  it('removes the layer and the source and lets go of the map', () => {
    const clock = manualClock()
    const { handle, raw, listeners } = create({ clock })
    handle.remove()
    expect(raw.removeLayer).toHaveBeenCalledWith('wind-raster')
    expect(raw.removeSource).toHaveBeenCalledWith('wind')
    expect(clock.size()).toBe(0)
    expect(listeners()).toBe(0)
  })
})

/** Dos instantes: flojo y fuerte, para verlos con el color por velocidad. */
const WEAK: VectorFieldGrid = { ...GRID, u: [1, 1, 1, 1] }
const STRONG: VectorFieldGrid = { ...GRID, u: [9, 9, 9, 9] }
const TIMES = [
  { time: '2026-12-10T00:00Z', data: WEAK },
  { time: '2026-12-10T03:00Z', data: STRONG },
]
/** Oscuro por debajo de 5 m/s y claro por encima. */
const BY_SPEED = {
  particles: {
    color: { property: 'speed', steps: [[5, '#eeeeee']], default: '#111111' },
  },
} as LayerConfig['style']

describe('maplibreLayerRegistry · vectorfield', () => {
  const LAYER = {
    id: 'wind',
    name: 'Viento',
    type: 'vectorfield',
    options: { data: GRID },
  } as LayerConfig

  it('reports the source and the layer it adds', async () => {
    const { map, raw } = fakeMap()
    const rendered = await maplibreLayerRegistry.vectorfield.render(map, LAYER, {})
    expect(rendered.event.error).toBeUndefined()
    expect(rendered.event.instance).toEqual({ sourceId: 'wind', layerId: 'wind-raster' })
    rendered.setVisible(false)
    expect(raw.setLayoutProperty).toHaveBeenCalledWith('wind-raster', 'visibility', 'none')
  })

  it('repaints with the colors of the new theme', async () => {
    const { map } = fakeMap()
    let theme = '#111111'
    const rendered = await maplibreLayerRegistry.vectorfield.render(
      map,
      { ...LAYER, style: { particles: { color: 'var(--text)' } } },
      { resolveColor: () => theme },
    )
    expect(canvases.last()!.strokes.at(-1)).toBe('#111111')
    theme = '#eeeeee'
    rendered.restyle?.()
    expect(canvases.last()!.strokes.at(-1)).toBe('#eeeeee')
  })

  it('changes the instant of a field in time without reloading', async () => {
    const { map } = fakeMap()
    const timed = { ...LAYER, options: { times: TIMES, current: 0 }, style: BY_SPEED }
    const rendered = await maplibreLayerRegistry.vectorfield.render(map, timed, {})
    expect(rendered.event.error).toBeUndefined()
    expect(canvases.last()!.strokes.at(-1)).toBe('#111111')
    const next = { ...timed, options: { times: TIMES, current: 1 } }
    expect(rendered.update?.(next)).toBe(true)
    expect(canvases.last()!.strokes.at(-1)).toBe('#eeeeee')
    expect(rendered.update?.({ ...timed, options: { data: GRID } })).toBe(false)
  })

  it('fails with a clear error when the data is not a vector field', async () => {
    const rendered = await maplibreLayerRegistry.vectorfield.render(
      fakeMap().map,
      { ...LAYER, options: { data: { nope: true } } } as unknown as LayerConfig,
      {},
    )
    expect(rendered.event.error?.message).toContain('rejilla')
  })
})
