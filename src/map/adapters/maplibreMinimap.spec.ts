import { describe, expect, it, vi } from 'vitest'
import type { MapLibreMap } from 'maplibre-gl'
import { createMaplibreMinimap, type MaplibreMapConstructor } from './maplibreMinimap'
import type { ResolvedMinimapOptions } from './types'

type Handler = () => void

const BASE_LAYER = { tileLayer: 'https://main.example.com/{z}/{x}/{y}.png', attribution: '© OSM' }
const OPTIONS: ResolvedMinimapOptions = {
  zoomOffset: 5,
  minZoom: 0,
  maxZoom: 18,
  footprint: {
    color: '#2563eb',
    fillColor: '#2563eb',
    fillOpacity: 0.15,
    weight: 2,
    radius: 6,
    dashed: true,
  },
}

/** Mapa principal de 400 × 200 px a zoom 12: 1 px = 0,01°, con (0, 0) en lat 41, lng -5. */
function fakeMain() {
  const handlers = new Map<string, Set<Handler>>()
  const canvas = document.createElement('canvas')
  Object.defineProperty(canvas, 'clientWidth', { value: 400 })
  Object.defineProperty(canvas, 'clientHeight', { value: 200 })
  const main = {
    getCenter: () => ({ lat: 40, lng: -3 }),
    getZoom: () => 12,
    getCanvas: () => canvas,
    unproject: ([x, y]: [number, number]) => ({ lat: 41 - y / 100, lng: -5 + x / 100 }),
    on: vi.fn((event: string, handler: Handler) =>
      handlers.set(event, (handlers.get(event) ?? new Set()).add(handler)),
    ),
    off: vi.fn((event: string, handler: Handler) => handlers.get(event)?.delete(handler)),
    easeTo: vi.fn(),
    jumpTo: vi.fn(),
  }
  return { main, fire: (event: string) => handlers.get(event)?.forEach((handler) => handler()) }
}

/** El minimapa simulado: guarda lo que recibe; 1 px = 0,1°, con (0, 0) en lat 45, lng -10. */
function fakeMapClass() {
  const instances: ReturnType<typeof createInstance>[] = []
  function createInstance(options: Record<string, unknown>) {
    const sources = new Map<string, { setData: ReturnType<typeof vi.fn>; spec: unknown }>()
    let onLoad: Handler | undefined
    return {
      options,
      layers: [] as { id: string; paint: Record<string, unknown> }[],
      sources,
      load: () => onLoad?.(),
      once: vi.fn((_event: string, handler: Handler) => (onLoad = handler)),
      addSource: vi.fn((id: string, spec: unknown) => sources.set(id, { setData: vi.fn(), spec })),
      addLayer(layer: { id: string; paint: Record<string, unknown> }) {
        this.layers.push(layer)
      },
      getSource: (id: string) => sources.get(id),
      project: ([lng, lat]: [number, number]) => ({ x: (lng + 10) * 10, y: (45 - lat) * 10 }),
      unproject: ([x, y]: [number, number]) => ({ lat: 45 - y / 10, lng: -10 + x / 10 }),
      jumpTo: vi.fn(),
      resize: vi.fn(),
      remove: vi.fn(),
    }
  }
  const MapClass = vi.fn(function (options: Record<string, unknown>) {
    const instance = createInstance(options)
    instances.push(instance)
    return instance
  })
  return { MapClass: MapClass as unknown as MaplibreMapConstructor, instances }
}

function setup(options: ResolvedMinimapOptions = OPTIONS) {
  const fake = fakeMain()
  const { MapClass, instances } = fakeMapClass()
  const container = document.createElement('div')
  container.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 150 }) as DOMRect
  const handle = createMaplibreMinimap(
    fake.main as unknown as MapLibreMap,
    MapClass,
    container,
    options,
    BASE_LAYER,
  )
  const mini = instances[0]
  if (!mini) throw new Error('No se creó el minimapa')
  return { ...fake, mini, container, handle }
}

describe('createMaplibreMinimap', () => {
  it('creates a still map, zoomed out from the main one, with the raster base layer', () => {
    const { mini, container } = setup()
    expect(mini.options).toMatchObject({
      container,
      zoom: 7,
      interactive: false,
      attributionControl: false,
    })
    expect(JSON.stringify(mini.options.style)).toContain('main.example.com')
  })

  it('uses the tiles of its own base layer', () => {
    const { mini } = setup({ ...OPTIONS, baseLayer: { tileLayer: 'https://own.example.com' } })
    expect(JSON.stringify(mini.options.style)).toContain('own.example.com')
  })

  it('takes an empty base layer as none', () => {
    const { mini } = setup({ ...OPTIONS, baseLayer: {} })
    expect(JSON.stringify(mini.options.style)).toContain('main.example.com')
  })

  it('uses the MapLibre style of its own base layer', () => {
    const { mini } = setup({ ...OPTIONS, baseLayer: { style: 'https://style.example.com' } })
    expect(mini.options.style).toBe('https://style.example.com')
  })

  it('draws the ground covered by the view once loaded', () => {
    const { mini } = setup()
    mini.load()
    const source = mini.sources.get('gb-minimap-footprint')?.spec as {
      data: { geometry: { coordinates: [number, number][][] } }
    }
    expect(source.data.geometry.coordinates[0]).toEqual([
      [-5, 41],
      [-1, 41],
      [-1, 39],
      [-5, 39],
      [-5, 41],
    ])
    expect(mini.layers.map((layer) => layer.id)).toEqual([
      'gb-minimap-footprint-fill',
      'gb-minimap-footprint-line',
    ])
    expect(mini.layers[1]?.paint).toMatchObject({
      'line-color': '#2563eb',
      'line-dasharray': [2, 2],
    })
  })

  it('follows the main map', () => {
    const { mini, fire } = setup()
    mini.load()
    fire('move')
    expect(mini.sources.get('gb-minimap-footprint')?.setData).toHaveBeenCalled()
    expect(mini.jumpTo).toHaveBeenLastCalledWith({ center: { lat: 40, lng: -3 }, zoom: 7 })
  })

  it('centers the main map where the minimap is clicked', () => {
    const { container, main } = setup()
    for (const type of ['pointerdown', 'pointerup']) {
      const event = new MouseEvent(type, { clientX: 20, clientY: 10, button: 0 })
      Object.defineProperty(event, 'pointerId', { value: 1 })
      container.dispatchEvent(event)
    }
    expect(main.easeTo).toHaveBeenCalledWith({ center: [-8, 44] })
  })

  it('resizes and cleans up', () => {
    const { handle, mini, main } = setup()
    handle.resize()
    expect(mini.resize).toHaveBeenCalled()
    handle.destroy()
    expect(main.off).toHaveBeenCalledTimes(2)
    expect(mini.remove).toHaveBeenCalled()
  })
})
