import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MapLibreMap } from 'maplibre-gl'
import { createMaplibreEngine } from './maplibre'
import type { MaplibreMapConstructor } from './maplibreMinimap'
import type { ResolvedGraphic } from './types'

type Handler = (event?: unknown) => void

/** Mapa de MapLibre simulado, con lo que usa el motor. */
function fakeMap({ styleLoaded = true } = {}) {
  const handlers = new Map<string, Set<Handler>>()
  const once = new Map<string, Handler>()
  const sources = new Map<string, { setData: ReturnType<typeof vi.fn>; spec: unknown }>()
  const layerIds: string[] = []
  const canvas = document.createElement('canvas')
  const container = document.createElement('div')
  let loaded = styleLoaded
  const map = {
    getZoom: () => 10,
    setZoom: vi.fn(),
    getCenter: () => ({ lat: 40, lng: -3 }),
    panTo: vi.fn(),
    getBounds: () => ({
      getNorth: () => 41,
      getSouth: () => 39,
      getEast: () => -2,
      getWest: () => -4,
    }),
    getMinZoom: () => 0,
    getMaxZoom: () => 22,
    flyTo: vi.fn(),
    jumpTo: vi.fn(),
    fitBounds: vi.fn(),
    project: vi.fn(([lng, lat]: [number, number]) => ({ x: lng * 10, y: lat * 10 })),
    isStyleLoaded: () => loaded,
    once: vi.fn((event: string, handler: Handler) => once.set(event, handler)),
    getSource: (id: string) => sources.get(id),
    addSource: vi.fn((id: string, spec: unknown) => sources.set(id, { setData: vi.fn(), spec })),
    removeSource: vi.fn((id: string) => sources.delete(id)),
    getLayer: (id: string) => (layerIds.includes(id) ? { id } : undefined),
    addLayer: vi.fn((layer: { id: string }) => layerIds.push(layer.id)),
    removeLayer: vi.fn((id: string) => layerIds.splice(layerIds.indexOf(id), 1)),
    moveLayer: vi.fn((id: string) => {
      layerIds.splice(layerIds.indexOf(id), 1)
      layerIds.push(id)
    }),
    getCanvas: () => canvas,
    getContainer: () => container,
    triggerRepaint: vi.fn(),
    getBearing: () => 45,
    rotateTo: vi.fn(),
    dragRotate: { isEnabled: () => true },
    doubleClickZoom: { enable: vi.fn(), disable: vi.fn() },
    on: vi.fn((event: string, handler: Handler) => {
      handlers.set(event, (handlers.get(event) ?? new Set()).add(handler))
    }),
    off: vi.fn((event: string, handler: Handler) => handlers.get(event)?.delete(handler)),
  }
  return {
    map,
    sources,
    layerIds,
    canvas,
    container,
    once,
    fire: (event: string, payload?: unknown) => handlers.get(event)?.forEach((h) => h(payload)),
    finishLoading: () => {
      loaded = true
      once.get('load')?.()
    },
    /** Tras `load`, `isStyleLoaded()` vuelve a dar false mientras cargan teselas. */
    startLoadingTiles: () => {
      loaded = false
    },
  }
}

/** Opciones del motor; el constructor del minimapa no se usa en estos tests. */
function engineOptions(interactive: boolean) {
  return {
    interactive,
    baseLayer: { tileLayer: 'https://tiles.example.com/{z}/{x}/{y}.png', attribution: '© OSM' },
    MapClass: vi.fn() as unknown as MaplibreMapConstructor,
  }
}

function engineFor(fake = fakeMap(), interactive = true) {
  const engine = createMaplibreEngine(
    fake.map as unknown as MapLibreMap,
    engineOptions(interactive),
  )
  return { engine, fake }
}

const GRAPHIC: ResolvedGraphic = {
  id: 'locate:position',
  geometry: { type: 'Point', coordinates: [-3, 40] },
  style: { color: '#f00', fillColor: '#0f0', fillOpacity: 1, weight: 2, radius: 6, dashed: false },
}

describe('createMaplibreEngine', () => {
  describe('flyTo', () => {
    it('flies to a point in [lng, lat] and keeps the zoom when none is given', () => {
      const { engine, fake } = engineFor()
      engine.flyTo({ center: { lat: 41, lng: 2 } }, { animate: true, duration: 1500 })
      expect(fake.map.flyTo).toHaveBeenCalledWith({ center: [2, 41], zoom: 10, duration: 1500 })
    })

    it('jumps without animation', () => {
      const { engine, fake } = engineFor()
      engine.flyTo({ center: { lat: 41, lng: 2 }, zoom: 15 }, { animate: false })
      expect(fake.map.jumpTo).toHaveBeenCalledWith({ center: [2, 41], zoom: 15 })
    })

    it('fits bounds in [[west, south], [east, north]]', () => {
      const { engine, fake } = engineFor()
      engine.flyTo(
        { bounds: { north: 41, south: 40, east: -3, west: -4 }, padding: 20, maxZoom: 16 },
        { animate: false },
      )
      expect(fake.map.fitBounds).toHaveBeenCalledWith(
        [
          [-4, 40],
          [-3, 41],
        ],
        { padding: 20, maxZoom: 16, animate: false },
      )
    })

    it('leaves out the options without value, so MapLibre keeps its defaults', () => {
      const { engine, fake } = engineFor()
      engine.flyTo({ bounds: { north: 41, south: 40, east: -3, west: -4 } }, { animate: true })
      expect(Object.keys(fake.map.fitBounds.mock.calls[0]?.[1] ?? {})).toEqual([
        'padding',
        'animate',
      ])
      engine.flyTo({ center: { lat: 41, lng: 2 } }, { animate: true })
      expect(Object.keys(fake.map.flyTo.mock.calls[0]?.[0] ?? {})).toEqual(['center', 'zoom'])
    })
  })

  describe('graphics', () => {
    it('adds one source and the fill, line, dashed line and point layers', () => {
      const { engine, fake } = engineFor()
      engine.renderGraphics([GRAPHIC])
      expect(fake.layerIds).toEqual([
        'gb-graphics-fill',
        'gb-graphics-line',
        'gb-graphics-line-dashed',
        'gb-graphics-point',
      ])
      expect(fake.sources.get('gb-graphics')?.spec).toMatchObject({
        type: 'geojson',
        data: {
          features: [
            { id: 'locate:position', properties: { color: '#f00', radius: 6, dashed: false } },
          ],
        },
      })
    })

    it('updates the data of the existing source on the next render', () => {
      const { engine, fake } = engineFor()
      engine.renderGraphics([GRAPHIC])
      engine.renderGraphics([])
      expect(fake.map.addSource).toHaveBeenCalledTimes(1)
      expect(fake.sources.get('gb-graphics')?.setData).toHaveBeenCalledWith({
        type: 'FeatureCollection',
        features: [],
      })
    })

    it('waits for the style to load and paints the latest graphics', () => {
      const fake = fakeMap({ styleLoaded: false })
      const { engine } = engineFor(fake)
      engine.renderGraphics([])
      engine.renderGraphics([GRAPHIC])
      expect(fake.map.addSource).not.toHaveBeenCalled()
      expect(fake.map.once).toHaveBeenCalledTimes(1)
      fake.finishLoading()
      expect(fake.sources.get('gb-graphics')?.spec).toMatchObject({
        data: { features: [{ id: 'locate:position' }] },
      })
    })

    it('paints right away after load even while tiles are loading', () => {
      const fake = fakeMap({ styleLoaded: false })
      const { engine } = engineFor(fake)
      fake.finishLoading()
      fake.startLoadingTiles()
      engine.renderGraphics([GRAPHIC])
      expect(fake.map.addSource).toHaveBeenCalledTimes(1)
    })

    it('raises its layers above layers added later', () => {
      const { engine, fake } = engineFor()
      engine.renderGraphics([GRAPHIC])
      fake.layerIds.push('project-layer')
      engine.raiseGraphics()
      expect(fake.layerIds[0]).toBe('project-layer')
      expect(fake.layerIds.at(-1)).toBe('gb-graphics-point')
    })

    it('removes its source and layers when destroyed', () => {
      const { engine, fake } = engineFor()
      engine.renderGraphics([GRAPHIC])
      engine.destroy()
      expect(fake.layerIds).toEqual([])
      expect(fake.sources.size).toBe(0)
    })
  })

  describe('interaction', () => {
    it('sets the cursor on the canvas', () => {
      const { engine, fake } = engineFor()
      engine.setCursor('crosshair')
      expect(fake.canvas.style.cursor).toBe('crosshair')
      engine.setCursor(null)
      expect(fake.canvas.style.cursor).toBe('')
    })

    it('never enables double-click zoom on a non-interactive map', () => {
      const { engine, fake } = engineFor(fakeMap(), false)
      engine.setDoubleClickZoom(true)
      expect(fake.map.doubleClickZoom.enable).not.toHaveBeenCalled()
      expect(fake.map.doubleClickZoom.disable).toHaveBeenCalled()
    })
  })

  describe('captureImage', () => {
    afterEach(() => vi.restoreAllMocks())

    it('copies the canvas on the next frame, with the attribution', async () => {
      const drawImage = vi.fn()
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
        drawImage,
      } as unknown as CanvasRenderingContext2D)
      const { engine, fake } = engineFor()
      fake.canvas.width = 800
      fake.canvas.height = 400
      Object.defineProperty(fake.canvas, 'clientWidth', { value: 400 })
      Object.defineProperty(fake.canvas, 'clientHeight', { value: 200 })
      fake.container.innerHTML =
        '<div class="maplibregl-ctrl-attrib-inner">© MapLibre <b>© OpenStreetMap</b></div>'

      const capture = engine.captureImage()
      expect(fake.map.triggerRepaint).toHaveBeenCalled()
      expect(drawImage).not.toHaveBeenCalled()
      fake.once.get('render')?.()
      const image = await capture

      expect(drawImage).toHaveBeenCalledWith(fake.canvas, 0, 0)
      expect(image).toMatchObject({
        width: 400,
        height: 200,
        pixelRatio: 2,
        attribution: '© MapLibre © OpenStreetMap',
      })
      expect(image.canvas.width).toBe(800)
    })

    it('fails when the browser cannot draw on a canvas', async () => {
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
      const { engine, fake } = engineFor()
      const capture = engine.captureImage()
      fake.once.get('render')?.()
      await expect(capture).rejects.toThrow()
    })
  })

  describe('pointer events', () => {
    it('sends the coordinate of clicks and mouse moves until unsubscribed', () => {
      const { engine, fake } = engineFor()
      const handler = vi.fn()
      const stop = engine.onPointer('pointermove', handler)
      fake.fire('mousemove', { lngLat: { lat: 40.5, lng: -3.5 } })
      expect(handler).toHaveBeenCalledWith({ lat: 40.5, lng: -3.5 })
      stop()
      fake.fire('mousemove', { lngLat: { lat: 40.5, lng: -3.5 } })
      expect(handler).toHaveBeenCalledTimes(1)
    })

    it('maps pointerleave to mouseout', () => {
      const { engine, fake } = engineFor()
      const handler = vi.fn()
      engine.onPointer('pointerleave', handler)
      fake.fire('mouseout', { lngLat: { lat: 40.5, lng: -3.5 } })
      expect(handler).toHaveBeenCalledWith({ lat: 40.5, lng: -3.5 })
    })
  })

  it('reads, turns and reports whether the map can rotate', () => {
    const { map } = fakeMap()
    const engine = createMaplibreEngine(map as unknown as MapLibreMap, engineOptions(true))
    expect(engine.getBearing()).toBe(45)
    expect(engine.canRotate()).toBe(true)
    engine.setBearing(0, { animate: true, duration: 300 })
    expect(map.rotateTo).toHaveBeenCalledWith(0, { animate: true, duration: 300 })
    const still = createMaplibreEngine(map as unknown as MapLibreMap, engineOptions(false))
    expect(still.canRotate()).toBe(false)
  })

  it('projects a coordinate to container pixels, with MapLibre [lng, lat] order', () => {
    const { engine, fake } = engineFor()
    expect(engine.project({ lat: 40, lng: -3 })).toEqual({ x: -30, y: 400 })
    expect(fake.map.project).toHaveBeenCalledWith([-3, 40])
  })
})
