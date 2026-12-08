import { describe, expect, it, vi } from 'vitest'
import type { MapLibreMap } from 'maplibre-gl'
import type { FramesOptions, LayerConfig } from '@/map/types/layers'
import { manualClock } from '@/map/utils/animationClock.fixtures'
import { maplibreLayerRegistry } from './maplibre'
import { parseFrames } from './frames'
import { createMaplibreFrames } from './maplibreFrames'

const TIMES = ['2026-12-08T10:00Z', '2026-12-08T10:10Z', '2026-12-08T10:20Z', '2026-12-08T10:30Z']
const TILE_FRAMES: FramesOptions = {
  frames: TIMES.map((time) => ({ time, url: `https://radar.example.com/${time}/{z}/{x}/{y}.png` })),
  current: 1,
  attribution: 'Radar de ejemplo',
}

/** Mapa de MapLibre simulado: guarda fuentes, capas y el `paint` que se les pone. */
function fakeMap() {
  const sources = new Map<string, Record<string, unknown>>()
  const layers = new Map<string, { id: string; paint: Record<string, unknown> }>()
  const map = {
    style: { _loaded: true },
    isStyleLoaded: () => true,
    addSource: vi.fn((id: string, spec: Record<string, unknown>) => {
      sources.set(id, { spec, setTiles: vi.fn(), updateImage: vi.fn() })
    }),
    addLayer: vi.fn((layer: { id: string; paint: Record<string, unknown> }) =>
      layers.set(layer.id, { ...layer, paint: { ...layer.paint } }),
    ),
    getSource: (id: string) => sources.get(id),
    getLayer: (id: string) => layers.get(id),
    removeLayer: vi.fn((id: string) => layers.delete(id)),
    removeSource: vi.fn((id: string) => sources.delete(id)),
    setPaintProperty: vi.fn((id: string, name: string, value: unknown) => {
      const layer = layers.get(id)
      if (layer) layer.paint[name] = value
    }),
    setLayoutProperty: vi.fn(),
  }
  return {
    map: map as unknown as MapLibreMap,
    raw: map,
    sources,
    opacities: () => [...layers.values()].map(({ paint }) => paint['raster-opacity']),
    transitions: () => [...layers.values()].map(({ paint }) => paint['raster-opacity-transition']),
    tilesOf: (id: string) => {
      const source = sources.get(id) as { setTiles: ReturnType<typeof vi.fn> }
      return source.setTiles.mock.calls.at(-1)?.[0]
    },
  }
}

function create(frames: FramesOptions = TILE_FRAMES, preload = 1) {
  const fake = fakeMap()
  const handle = createMaplibreFrames(fake.map, {
    id: 'radar',
    frames: parseFrames(frames),
    preload,
    opacity: 0.8,
    paint: { 'raster-saturation': -0.5 },
    tileUrl: (frame) => (frame.kind === 'tiles' ? frame.url : `wms?time=${frame.time}`),
    attribution: frames.attribution,
  })
  return { ...fake, handle }
}

describe('createMaplibreFrames', () => {
  it('adds one raster source and layer per slot, with fixed ids and the attribution once', () => {
    const { raw, handle } = create()
    expect(handle.layerIds).toEqual([
      'radar-frame-0-raster',
      'radar-frame-1-raster',
      'radar-frame-2-raster',
    ])
    expect(raw.addSource.mock.calls.map(([, spec]) => spec.attribution)).toEqual([
      'Radar de ejemplo',
      undefined,
      undefined,
    ])
    expect(raw.addLayer).toHaveBeenCalledWith({
      id: 'radar-frame-0-raster',
      type: 'raster',
      source: 'radar-frame-0',
      paint: { 'raster-saturation': -0.5, 'raster-opacity': 0, 'raster-fade-duration': 0 },
    })
  })

  it('loads the window with setTiles and shows the current frame at once', () => {
    const { handle, opacities, transitions, tilesOf } = create()
    handle.controller.show(1, 0)
    expect([0, 1, 2].map((slot) => tilesOf(`radar-frame-${slot}`))).toEqual(
      [1, 2, 0].map((index) => [`https://radar.example.com/${TIMES[index]}/{z}/{x}/{y}.png`]),
    )
    expect(opacities()).toEqual([0.8, 0, 0])
    expect(transitions()[0]).toEqual({ duration: 0, delay: 0 })
  })

  it('crossfades with the native transition of raster-opacity', () => {
    const { handle, opacities, transitions } = create()
    handle.controller.show(1, 0)
    handle.controller.show(2, 400)
    expect(opacities()).toEqual([0, 0.8, 0])
    expect(transitions().slice(0, 2)).toEqual([
      { duration: 400, delay: 0 },
      { duration: 400, delay: 0 },
    ])
  })

  it('applies a new layer opacity to the frame shown at once', () => {
    const { handle, opacities } = create()
    handle.controller.show(1, 0)
    handle.setOpacity(0.5)
    expect(opacities()).toEqual([0.5, 0, 0])
  })

  it('moves an image slot with updateImage', () => {
    const { handle, sources, raw } = create(
      {
        frames: [
          { time: 'a', image: 'a.png', bbox: [-10, 35, 5, 44] },
          { time: 'b', image: 'b.png', bbox: [-9, 36, 4, 43] },
        ],
        current: 0,
      },
      0,
    )
    expect(raw.addSource.mock.calls[0]?.[1]).toMatchObject({ type: 'image', url: 'a.png' })
    handle.controller.show(1, 0)
    const source = sources.get('radar-frame-0') as { updateImage: ReturnType<typeof vi.fn> }
    expect(source.updateImage).toHaveBeenLastCalledWith({
      url: 'b.png',
      coordinates: [
        [-9, 43],
        [4, 43],
        [4, 36],
        [-9, 36],
      ],
    })
  })

  it('removes its layers and sources', () => {
    const { handle, raw } = create()
    handle.remove()
    expect(raw.removeLayer).toHaveBeenCalledTimes(3)
    expect(raw.removeSource).toHaveBeenCalledTimes(3)
  })
})

describe('maplibreLayerRegistry · frames', () => {
  const layer = (options: FramesOptions, extra: Partial<LayerConfig> = {}): LayerConfig => ({
    id: 'radar',
    name: 'Radar',
    type: 'frames',
    visible: true,
    options,
    ...extra,
  })

  it('reports its layers, so they can be clipped, and changes frame without reloading', async () => {
    const { map, opacities } = fakeMap()
    const rendered = await maplibreLayerRegistry.frames.render(map, layer(TILE_FRAMES), {
      clock: manualClock().clock,
    })
    expect(rendered.event.error).toBeUndefined()
    expect(rendered.event.instance).toEqual({
      layerIds: [
        'radar-frame-0-raster',
        'radar-frame-1-raster',
        'radar-frame-2-raster',
        'radar-frame-3-raster',
      ],
    })
    expect(opacities()).toEqual([1, 0, 0, 0])
    expect(rendered.update?.(layer({ ...TILE_FRAMES, current: 2 }))).toBe(true)
    expect(opacities()).toEqual([0, 1, 0, 0])
  })

  it('asks a WMS for the TIME of each frame', async () => {
    const { map, raw } = fakeMap()
    await maplibreLayerRegistry.frames.render(
      map,
      layer({
        frames: TIMES.map((time) => ({ time })),
        current: 0,
        wms: { url: 'https://wms.example.com', layers: 'radar' },
      }),
      {},
    )
    const tiles = raw.addSource.mock.calls[0]?.[1].tiles as string[]
    expect(tiles[0]).toContain('layers=radar')
    expect(tiles[0]).toContain(`time=${encodeURIComponent(TIMES[0] ?? '')}`)
  })

  it('hides all its layers', async () => {
    const { map, raw } = fakeMap()
    const rendered = await maplibreLayerRegistry.frames.render(map, layer(TILE_FRAMES), {})
    rendered.setVisible(false)
    expect(raw.setLayoutProperty).toHaveBeenCalledTimes(4)
  })

  it('fails with a clear error for frames of different kinds', async () => {
    const rendered = await maplibreLayerRegistry.frames.render(
      fakeMap().map,
      layer({
        frames: [
          { time: 'a', url: 'a/{z}/{x}/{y}' },
          { time: 'b', image: 'b.png', bbox: [0, 0, 1, 1] },
        ],
        current: 0,
      }),
      {},
    )
    expect(rendered.event.error?.message).toContain('mismo tipo')
  })
})
