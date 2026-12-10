import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type * as L from 'leaflet'
import type { LayerConfig, VectorFieldGrid } from '@/map/types/layers'
import { manualClock } from '@/map/utils/animationClock.fixtures'
import { parseVectorField } from '@/map/utils/vectorField'
import { leafletLayerRegistry } from './leaflet'
import { stubCanvasContext } from './particleCanvas.fixtures'
import { createLeafletVectorField } from './leafletVectorField'
import { createParticleCanvas } from './particleCanvas'
import { PARTICLES_DEFAULTS } from './style/particles'

const GRID: VectorFieldGrid = {
  bbox: [-10, 36, 0, 44],
  width: 2,
  height: 2,
  u: [4, 4, 4, 4],
  v: [0, 0, 0, 0],
}

/** Mapa de Leaflet simulado: 400 × 300 px sobre la península, origen de capa en (20, 10). */
function fakeMap() {
  const handlers = new Map<string, () => void>()
  const panes = new Map<string, HTMLElement>()
  const attribution = { addAttribution: vi.fn(), removeAttribution: vi.fn() }
  const map = {
    getSize: () => ({ x: 400, y: 300 }),
    containerPointToLayerPoint: () => ({ x: 20, y: 10 }),
    containerPointToLatLng: ([x, y]: [number, number]) => ({
      lng: -9 + (x / 400) * 8,
      lat: 43 - (y / 300) * 6,
    }),
    getPane: (name: string) => panes.get(name),
    createPane: (name: string) => {
      const pane = document.createElement('div')
      panes.set(name, pane)
      return pane
    },
    on: vi.fn((events: string, handler: () => void) => {
      for (const event of events.split(' ')) handlers.set(event, handler)
    }),
    off: vi.fn((events: string) => {
      for (const event of events.split(' ')) handlers.delete(event)
    }),
    attributionControl: attribution,
  }
  return {
    map: map as unknown as L.Map,
    attribution,
    fire: (event: string) => handlers.get(event)?.(),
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

function create(options: { isPaused?: boolean; clock?: ReturnType<typeof manualClock> } = {}) {
  const fake = fakeMap()
  const pane = document.createElement('div')
  const particles = { ...PARTICLES_DEFAULTS, color: '#123456', colorBy: 'speed' }
  const animation = () => ({ speed: 1, isPaused: options.isPaused ?? false })
  const handle = createLeafletVectorField(fake.map, {
    pane,
    createPainter: (canvas) =>
      createParticleCanvas({
        canvas,
        field: parseVectorField(GRID),
        particles: () => particles,
        animation,
      }),
    animation,
    clock: options.clock?.clock,
    opacity: 0.5,
  })
  return { ...fake, pane, handle, particles }
}

describe('createLeafletVectorField', () => {
  it('puts a canvas the size of the map at the corner of the view, hidden while zooming', () => {
    const { pane, handle } = create({ clock: manualClock() })
    expect(handle.canvas.parentElement).toBe(pane)
    expect(handle.canvas.style.transform).toBe('translate3d(20px, 10px, 0)')
    expect([handle.canvas.style.width, handle.canvas.style.height]).toEqual(['400px', '300px'])
    expect(handle.canvas.classList.contains('leaflet-zoom-hide')).toBe(true)
    expect(handle.canvas.style.opacity).toBe('0.5')
    expect(handle.canvas.style.pointerEvents).toBe('none')
  })

  it('moves the particles with the clock', () => {
    const clock = manualClock()
    create({ clock })
    const context = canvases.last()!
    clock.emit({ time: 0.05, isStill: false })
    expect(context.strokes).toContain('#123456')
    expect(context.fillRect).toHaveBeenCalled()
  })

  it('paints the still version without a clock or when the layer is paused', () => {
    create()
    expect(canvases.last()!.strokes.length).toBeGreaterThan(0)
    expect(canvases.last()!.fillRect).not.toHaveBeenCalled()

    create({ isPaused: true, clock: manualClock() })
    expect(canvases.last()!.strokes.length).toBeGreaterThan(0)
  })

  it('places the canvas again and paints the still version after each move', () => {
    const { fire } = create()
    const context = canvases.last()!
    context.strokes.length = 0
    context.clearRect.mockClear()
    fire('moveend')
    expect(context.clearRect).toHaveBeenCalled()
    expect(context.strokes.length).toBeGreaterThan(0)
  })

  it('changes its opacity and repaints the still version on demand', () => {
    const { handle } = create()
    handle.setOpacity(0.2)
    expect(handle.canvas.style.opacity).toBe('0.2')
    const context = canvases.last()!
    context.strokes.length = 0
    handle.refresh()
    // Ya estaba pintada: refrescar no pinta nada si el campo no ha cambiado.
    expect(context.strokes.length).toBe(0)
  })

  it('stops moving and lets go of the map when removed', () => {
    const clock = manualClock()
    const { handle, listeners } = create({ clock })
    handle.remove()
    expect(handle.canvas.parentElement).toBeNull()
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

describe('leafletLayerRegistry · vectorfield', () => {
  function layer(extra: Partial<LayerConfig> = {}): LayerConfig {
    return {
      id: 'wind',
      name: 'Viento',
      type: 'vectorfield',
      options: { data: GRID, attribution: 'NOAA GFS' },
      ...extra,
    } as LayerConfig
  }

  it('paints the particles in the pane of the layer, with its attribution', async () => {
    const { map, attribution } = fakeMap()
    const rendered = await leafletLayerRegistry.vectorfield.render(map, layer(), {})
    expect(rendered.event.error).toBeUndefined()
    const pane = map.getPane('wind')!
    expect(pane.querySelector('canvas.gb-vectorfield')).toBe(rendered.event.instance)
    expect(attribution.addAttribution).toHaveBeenCalledWith('NOAA GFS')

    rendered.setVisible(false)
    expect(pane.style.display).toBe('none')
    rendered.remove()
    expect(pane.querySelector('canvas')).toBeNull()
    expect(attribution.removeAttribution).toHaveBeenCalledWith('NOAA GFS')
  })

  it('repaints with the colors of the new theme', async () => {
    const { map } = fakeMap()
    let theme = '#111111'
    const rendered = await leafletLayerRegistry.vectorfield.render(
      map,
      layer({ style: { particles: { color: 'var(--text)' } } }),
      { resolveColor: () => theme },
    )
    expect(canvases.last()!.strokes.at(-1)).toBe('#111111')
    theme = '#eeeeee'
    rendered.restyle?.()
    expect(canvases.last()!.strokes.at(-1)).toBe('#eeeeee')
  })

  it('changes the instant of a field in time without reloading', async () => {
    const { map } = fakeMap()
    const timed = layer({ options: { times: TIMES, current: 0 }, style: BY_SPEED })
    const rendered = await leafletLayerRegistry.vectorfield.render(map, timed, {})
    expect(rendered.event.error).toBeUndefined()
    expect(canvases.last()!.strokes.at(-1)).toBe('#111111')
    // Sin reloj, el instante salta y se repinta la versión quieta.
    const next = layer({ options: { times: TIMES, current: 1 }, style: BY_SPEED, opacity: 0.3 })
    expect(rendered.update?.(next)).toBe(true)
    expect(canvases.last()!.strokes.at(-1)).toBe('#eeeeee')
    expect((rendered.event.instance as HTMLCanvasElement).style.opacity).toBe('0.3')
  })

  it('reloads when the data of the field change', async () => {
    const timed = layer({ options: { times: TIMES, current: 0 } })
    const rendered = await leafletLayerRegistry.vectorfield.render(fakeMap().map, timed, {})
    expect(rendered.update?.(layer({ options: { data: GRID } }))).toBe(false)
  })

  it('fails with a clear error before loading anything when the style is wrong', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const rendered = await leafletLayerRegistry.vectorfield.render(
      fakeMap().map,
      layer({ options: { data: 'wind.json' }, style: { particles: { trail: 1 } } }),
      {},
    )
    expect(rendered.event.error?.message).toContain('particles.trail')
    expect(fetchMock).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})
