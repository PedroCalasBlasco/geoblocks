import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import * as Leaflet from 'leaflet'
import type * as L from 'leaflet'
import type { FramesOptions, LayerConfig } from '@/map/types/layers'
import { manualClock } from '@/map/utils/animationClock.fixtures'
import { leafletLayerRegistry } from './leaflet'
import { parseFrames } from './frames'
import { createLeafletFrames } from './leafletFrames'

const TIMES = ['2026-12-08T10:00Z', '2026-12-08T10:10Z', '2026-12-08T10:20Z', '2026-12-08T10:30Z']
const TILE_FRAMES: FramesOptions = {
  frames: TIMES.map((time) => ({ time, url: `https://radar.example.com/${time}/{z}/{x}/{y}.png` })),
  current: 1,
  attribution: 'Radar de ejemplo',
}

let map: L.Map
let container: HTMLElement

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  map = Leaflet.map(container, { zoomAnimation: false, fadeAnimation: false }).setView([40, -3], 6)
})

afterEach(() => {
  map.remove()
  container.remove()
})

function layer(
  options: FramesOptions = TILE_FRAMES,
  extra: Partial<LayerConfig> = {},
): LayerConfig {
  return { id: 'radar', name: 'Radar', type: 'frames', visible: true, options, ...extra }
}

function urls(slots: L.Layer[]): string[] {
  return slots.map((slot) => (slot as L.TileLayer & { _url: string })._url)
}

function opacities(slots: L.Layer[]): number[] {
  return slots.map((slot) => (slot as L.TileLayer).options.opacity ?? Number.NaN)
}

describe('createLeafletFrames', () => {
  it('creates one tile layer per slot in the pane of the layer, with the attribution once', () => {
    map.createPane('radar')
    const handle = createLeafletFrames(Leaflet, map, {
      pane: 'radar',
      frames: parseFrames(TILE_FRAMES),
      preload: 1,
      opacity: 0.8,
      attribution: 'Radar de ejemplo',
    })
    expect(handle.slots).toHaveLength(3)
    expect(handle.slots.every((slot) => map.hasLayer(slot))).toBe(true)
    expect(handle.slots.map((slot) => (slot as L.TileLayer).options.pane)).toEqual([
      'radar',
      'radar',
      'radar',
    ])
    expect(handle.slots.map((slot) => slot.getAttribution?.())).toEqual([
      'Radar de ejemplo',
      undefined,
      undefined,
    ])
    expect(opacities(handle.slots)).toEqual([0, 0, 0])
  })

  it('loads the window and shows the current frame with the opacity of the layer', () => {
    map.createPane('radar')
    const handle = createLeafletFrames(Leaflet, map, {
      pane: 'radar',
      frames: parseFrames(TILE_FRAMES),
      preload: 1,
      opacity: 0.8,
    })
    handle.controller.show(1, 0)
    expect(urls(handle.slots)).toEqual(
      [1, 2, 0].map((index) => `https://radar.example.com/${TIMES[index]}/{z}/{x}/{y}.png`),
    )
    expect(opacities(handle.slots)).toEqual([0.8, 0, 0])
  })

  it('fades between two frames with a CSS transition on each slot', () => {
    map.createPane('radar')
    const handle = createLeafletFrames(Leaflet, map, {
      pane: 'radar',
      frames: parseFrames(TILE_FRAMES),
      preload: 1,
      opacity: 1,
    })
    handle.controller.show(1, 0)
    handle.controller.show(2, 400)
    const containers = handle.slots.map((slot) => (slot as L.TileLayer).getContainer())
    expect(opacities(handle.slots)).toEqual([0, 1, 0])
    expect(containers[1]?.style.transition).toBe('opacity 400ms linear')
    expect(containers[0]?.style.transition).toBe('opacity 400ms linear')
  })

  it('applies a new layer opacity to the frame shown', () => {
    map.createPane('radar')
    const handle = createLeafletFrames(Leaflet, map, {
      pane: 'radar',
      frames: parseFrames(TILE_FRAMES),
      preload: 1,
      opacity: 1,
    })
    handle.controller.show(1, 0)
    handle.setOpacity(0.25)
    expect(opacities(handle.slots)).toEqual([0.25, 0, 0])
  })

  it('moves an image slot to another frame with its url and bounds', () => {
    map.createPane('sat')
    const handle = createLeafletFrames(Leaflet, map, {
      pane: 'sat',
      frames: parseFrames({
        frames: [
          { time: 'a', image: 'a.png', bbox: [-10, 35, 5, 44] },
          { time: 'b', image: 'b.png', bbox: [-9, 36, 4, 43] },
        ],
        current: 0,
      }),
      preload: 0,
      opacity: 1,
    })
    handle.controller.show(0, 0)
    handle.controller.show(1, 0)
    const overlay = handle.slots[0] as L.ImageOverlay
    expect(handle.slots).toHaveLength(1)
    expect(overlay.getElement()?.getAttribute('src')).toBe('b.png')
    expect(overlay.getBounds().getSouthWest()).toEqual(Leaflet.latLng(36, -9))
  })

  it('asks a WMS slot for another TIME', () => {
    map.createPane('wms')
    const handle = createLeafletFrames(Leaflet, map, {
      pane: 'wms',
      frames: parseFrames({
        frames: TIMES.map((time) => ({ time })),
        current: 0,
        wms: { url: 'https://wms.example.com', layers: 'radar' },
      }),
      preload: 0,
      opacity: 1,
    })
    handle.controller.show(2, 0)
    const params = (handle.slots[0] as L.TileLayer.WMS & { wmsParams: Record<string, string> })
      .wmsParams
    expect(params).toMatchObject({ layers: 'radar', time: TIMES[2] })
  })
})

describe('leafletLayerRegistry · frames', () => {
  it('shows the current frame in its own pane and changes frame without reloading', async () => {
    const rendered = await leafletLayerRegistry.frames.render(map, layer(), {
      clock: manualClock().clock,
    })
    expect(rendered.event.error).toBeUndefined()
    const slots = rendered.event.instance as L.Layer[]
    expect(map.getPane('radar')).toBeDefined()
    // 4 fotogramas con la precarga por defecto (2): caben todos, un hueco por fotograma.
    expect(opacities(slots)).toEqual([1, 0, 0, 0])

    const next = layer({ ...TILE_FRAMES, current: 2 }, { opacity: 0.5 })
    expect(rendered.update?.(next)).toBe(true)
    const shown = opacities(slots).findIndex((opacity) => opacity > 0)
    expect(urls(slots)[shown]).toContain(TIMES[2])
    expect(opacities(slots)[shown]).toBe(0.5)

    expect(rendered.update?.(layer({ ...TILE_FRAMES, frames: TILE_FRAMES.frames.slice(1) }))).toBe(
      false,
    )
  })

  it('removes its slots and hides its pane', async () => {
    const rendered = await leafletLayerRegistry.frames.render(map, layer(), {})
    const slots = rendered.event.instance as L.Layer[]
    rendered.setVisible(false)
    expect(map.getPane('radar')?.style.display).toBe('none')
    rendered.remove()
    expect(slots.some((slot) => map.hasLayer(slot))).toBe(false)
  })

  it('fails with a clear error for a current frame out of range', async () => {
    const rendered = await leafletLayerRegistry.frames.render(
      map,
      layer({ ...TILE_FRAMES, current: 9 }),
      {},
    )
    expect(rendered.event.error?.message).toContain('current')
  })
})
