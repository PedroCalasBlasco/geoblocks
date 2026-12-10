import { afterEach, describe, expect, it, vi } from 'vitest'
import type {
  LatLng,
  MapAdapterEvent,
  MapGraphicGeometry,
  MapPointerEventType,
} from '@/map/types/map'
import type { FeatureSelectedEvent } from '@/map/types/layers'
import { createMapAdapterHub } from './hub'
import type { MapEngine, ResolvedGraphic, ResolvedMinimapOptions } from './types'

const CENTER = { lat: 40, lng: -3 }

/** Motor simulado: registra lo que se le pide y deja disparar eventos. */
function fakeEngine() {
  const view = new Map<MapAdapterEvent, Set<() => void>>()
  const pointer = new Map<MapPointerEventType, Set<(latlng: LatLng) => void>>()
  const engine = {
    getZoom: vi.fn(() => 12),
    setZoom: vi.fn(),
    getCenter: vi.fn(() => CENTER),
    setCenter: vi.fn(),
    getBounds: vi.fn(() => ({ north: 41, south: 39, east: -2, west: -4 })),
    getMinZoom: vi.fn(() => 2),
    getMaxZoom: vi.fn(() => 19),
    flyTo: vi.fn(),
    renderGraphics: vi.fn((_graphics: ResolvedGraphic[]) => {}),
    raiseGraphics: vi.fn(),
    setCursor: vi.fn(),
    setDoubleClickZoom: vi.fn(),
    on: vi.fn((event: MapAdapterEvent, handler: () => void) => {
      const set = view.get(event) ?? new Set()
      view.set(event, set.add(handler))
      return () => set.delete(handler)
    }),
    onPointer: vi.fn((type: MapPointerEventType, handler: (latlng: LatLng) => void) => {
      const set = pointer.get(type) ?? new Set()
      pointer.set(type, set.add(handler))
      return () => set.delete(handler)
    }),
    project: vi.fn((latlng: LatLng) => ({ x: latlng.lng * 10, y: -latlng.lat * 10 })),
    getBearing: vi.fn(() => 30),
    setBearing: vi.fn(),
    canRotate: vi.fn(() => true),
    captureImage: vi.fn(async () => ({
      canvas: document.createElement('canvas'),
      width: 100,
      height: 50,
      pixelRatio: 2,
      attribution: '© OSM',
    })),
    createMinimap: vi.fn((_container: HTMLElement, _options: ResolvedMinimapOptions) => ({
      resize: vi.fn(),
      destroy: vi.fn(),
    })),
    destroy: vi.fn(),
  } satisfies MapEngine
  return {
    engine,
    fireView: (event: MapAdapterEvent) => view.get(event)?.forEach((handler) => handler()),
    firePointer: (type: MapPointerEventType, latlng: LatLng) =>
      pointer.get(type)?.forEach((handler) => handler(latlng)),
    listenerCount: () =>
      [...view.values(), ...pointer.values()].reduce((sum, set) => sum + set.size, 0),
  }
}

function createHub() {
  return createMapAdapterHub({
    fallbackView: () => ({ center: { lat: 1, lng: 2 }, zoom: 5 }),
    defaultColor: () => '#2563eb',
  })
}

const POINT: MapGraphicGeometry = { type: 'Point', coordinates: [-3, 40] }

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('createMapAdapterHub', () => {
  describe('view', () => {
    it('answers from the fallback view while there is no map', () => {
      const { adapter } = createHub()
      expect(adapter.getZoom()).toBe(5)
      expect(adapter.getCenter()).toEqual({ lat: 1, lng: 2 })
    })

    it('reads and moves the attached engine', () => {
      const hub = createHub()
      const { engine } = fakeEngine()
      hub.attach(engine)
      expect(hub.adapter.getZoom()).toBe(12)
      expect(hub.adapter.getMaxZoom()).toBe(19)
      hub.adapter.setCenter(CENTER)
      expect(engine.setCenter).toHaveBeenCalledWith(CENTER)
    })

    it('sends the view state to view listeners', () => {
      const hub = createHub()
      const fake = fakeEngine()
      hub.attach(fake.engine)
      const handler = vi.fn()
      hub.adapter.on('zoomend', handler)
      fake.fireView('zoomend')
      expect(handler).toHaveBeenCalledWith({
        center: CENTER,
        zoom: 12,
        bounds: { north: 41, south: 39, east: -2, west: -4 },
      })
      hub.adapter.off('zoomend', handler)
      fake.fireView('zoomend')
      expect(handler).toHaveBeenCalledTimes(1)
    })
  })

  describe('flyTo', () => {
    it('animates by default', () => {
      const hub = createHub()
      const { engine } = fakeEngine()
      hub.attach(engine)
      hub.adapter.flyTo({ center: CENTER, zoom: 15 }, { duration: 800 })
      expect(engine.flyTo).toHaveBeenCalledWith(
        { center: CENTER, zoom: 15 },
        { animate: true, duration: 800 },
      )
    })

    it('does not animate when the system asks to reduce motion', () => {
      vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') }))
      const hub = createHub()
      const { engine } = fakeEngine()
      hub.attach(engine)
      hub.adapter.flyTo({ center: CENTER })
      expect(engine.flyTo).toHaveBeenCalledWith({ center: CENTER }, { animate: false })
    })

    it('keeps a flight asked before the map exists and applies it without animation', () => {
      const hub = createHub()
      hub.adapter.flyTo({ center: CENTER, zoom: 9 })
      const { engine } = fakeEngine()
      hub.attach(engine)
      expect(engine.flyTo).toHaveBeenCalledWith({ center: CENTER, zoom: 9 }, { animate: false })
    })
  })

  describe('graphics', () => {
    it('fills in the default style and prefixes the id with the owner', () => {
      const hub = createHub()
      const { engine } = fakeEngine()
      hub.attach(engine)
      hub.adapter.setGraphics('locate', [{ id: 'position', geometry: POINT }])
      expect(engine.renderGraphics).toHaveBeenLastCalledWith([
        {
          id: 'locate:position',
          geometry: POINT,
          style: {
            color: '#2563eb',
            fillColor: '#2563eb',
            fillOpacity: 1,
            weight: 2,
            radius: 6,
            dashed: false,
          },
        },
      ])
    })

    it('uses a translucent fill for polygons and keeps the given style', () => {
      const hub = createHub()
      const { engine } = fakeEngine()
      hub.attach(engine)
      const polygon: MapGraphicGeometry = {
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 0],
          ],
        ],
      }
      hub.adapter.setGraphics('measure', [
        { id: 'shape', geometry: polygon, style: { color: '#f00', dashed: true } },
      ])
      expect(engine.renderGraphics.mock.lastCall?.[0][0]?.style).toMatchObject({
        color: '#f00',
        fillColor: '#f00',
        fillOpacity: 0.2,
        dashed: true,
      })
    })

    it('replaces only the graphics of the same owner and removes them with an empty list', () => {
      const hub = createHub()
      const { engine } = fakeEngine()
      hub.attach(engine)
      hub.adapter.setGraphics('a', [{ id: '1', geometry: POINT }])
      hub.adapter.setGraphics('b', [{ id: '1', geometry: POINT }])
      hub.adapter.setGraphics('a', [{ id: '2', geometry: POINT }])
      const ids = () => engine.renderGraphics.mock.lastCall?.[0].map((graphic) => graphic.id)
      expect(ids()).toEqual(['a:2', 'b:1'])
      hub.adapter.setGraphics('a', [])
      expect(ids()).toEqual(['b:1'])
    })

    it('paints the stored graphics again on a new engine', () => {
      const hub = createHub()
      hub.adapter.setGraphics('locate', [{ id: 'position', geometry: POINT }])
      const first = fakeEngine().engine
      hub.attach(first)
      const second = fakeEngine().engine
      hub.attach(second)
      expect(first.destroy).toHaveBeenCalled()
      expect(second.renderGraphics.mock.lastCall?.[0]).toHaveLength(1)
    })
  })

  describe('interaction', () => {
    it('applies the last requested mode and restores the previous one when released', () => {
      const hub = createHub()
      const { engine } = fakeEngine()
      hub.attach(engine)
      hub.adapter.setInteraction('measure', { cursor: 'crosshair', doubleClickZoom: false })
      expect(engine.setCursor).toHaveBeenLastCalledWith('crosshair')
      expect(engine.setDoubleClickZoom).toHaveBeenLastCalledWith(false)

      hub.adapter.setInteraction('reverse', { cursor: 'pointer', captureClicks: true })
      expect(engine.setCursor).toHaveBeenLastCalledWith('pointer')
      expect(engine.setDoubleClickZoom).toHaveBeenLastCalledWith(true)
      expect(hub.isCapturingClicks()).toBe(true)
      expect(hub.adapter.isCapturingClicks()).toBe(true)

      hub.adapter.setInteraction('reverse', null)
      expect(engine.setCursor).toHaveBeenLastCalledWith('crosshair')
      expect(hub.isCapturingClicks()).toBe(false)
      expect(hub.adapter.isCapturingClicks()).toBe(false)

      hub.adapter.setInteraction('measure', null)
      expect(engine.setCursor).toHaveBeenLastCalledWith(null)
      expect(engine.setDoubleClickZoom).toHaveBeenLastCalledWith(true)
    })

    it('applies the current mode to a new engine', () => {
      const hub = createHub()
      hub.adapter.setInteraction('measure', { cursor: 'crosshair' })
      const { engine } = fakeEngine()
      hub.attach(engine)
      expect(engine.setCursor).toHaveBeenLastCalledWith('crosshair')
    })
  })

  describe('bearing', () => {
    it('is north and cannot rotate without a map', () => {
      const hub = createHub()
      expect(hub.adapter.getBearing()).toBe(0)
      expect(hub.adapter.canRotate()).toBe(false)
    })

    it('reads and turns the attached engine, animating unless motion is reduced', () => {
      const hub = createHub()
      const { engine } = fakeEngine()
      hub.attach(engine)
      expect(hub.adapter.getBearing()).toBe(30)
      expect(hub.adapter.canRotate()).toBe(true)
      hub.adapter.setBearing(0)
      expect(engine.setBearing).toHaveBeenLastCalledWith(0, { animate: true, duration: undefined })
      vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') }))
      hub.adapter.setBearing(0, { duration: 300 })
      expect(engine.setBearing).toHaveBeenLastCalledWith(0, { animate: false, duration: 300 })
    })

    it('tells view listeners when the map rotates', () => {
      const hub = createHub()
      const fake = fakeEngine()
      hub.attach(fake.engine)
      const handler = vi.fn()
      hub.adapter.on('rotate', handler)
      fake.fireView('rotate')
      expect(handler).toHaveBeenCalledTimes(1)
    })
  })

  describe('project', () => {
    it('is null without a map and asks the engine once attached', () => {
      const hub = createHub()
      expect(hub.adapter.project({ lat: 40, lng: -3 })).toBeNull()
      hub.attach(fakeEngine().engine)
      expect(hub.adapter.project({ lat: 40, lng: -3 })).toEqual({ x: -30, y: -400 })
    })
  })

  describe('selection', () => {
    const SELECTED: FeatureSelectedEvent = {
      layerId: 'reservoirs',
      feature: { type: 'Feature', geometry: null, properties: { name: 'X' } },
      properties: { name: 'X' },
      coordinates: [-3, 40],
    }

    it('delivers selections and empty clicks until unsubscribed', () => {
      const hub = createHub()
      const handler = vi.fn()
      const stop = hub.adapter.onFeatureSelected(handler)
      hub.select(SELECTED)
      hub.select(null)
      expect(handler.mock.calls).toEqual([[SELECTED], [null]])
      stop()
      hub.select(SELECTED)
      expect(handler).toHaveBeenCalledTimes(2)
    })

    it('delivers the hovered feature until unsubscribed', () => {
      const hub = createHub()
      const handler = vi.fn()
      const stop = hub.adapter.onFeatureHovered(handler)
      hub.hover(SELECTED)
      hub.hover(null)
      expect(handler.mock.calls).toEqual([[SELECTED], [null]])
      stop()
      hub.hover(SELECTED)
      expect(handler).toHaveBeenCalledTimes(2)
    })

    it('forwards the hovered feature to the given function', () => {
      const hoverFeature = vi.fn()
      const hub = createMapAdapterHub({
        fallbackView: () => ({ center: { lat: 1, lng: 2 }, zoom: 5 }),
        defaultColor: () => '#2563eb',
        hoverFeature,
      })
      hub.adapter.setHoveredFeature(SELECTED)
      hub.adapter.setHoveredFeature(null)
      expect(hoverFeature.mock.calls).toEqual([[SELECTED], [null]])
      expect(() => createHub().adapter.setHoveredFeature(SELECTED)).not.toThrow()
    })

    it('resolves layer names with the given function', () => {
      const hub = createMapAdapterHub({
        fallbackView: () => ({ center: { lat: 1, lng: 2 }, zoom: 5 }),
        defaultColor: () => '#2563eb',
        layerName: (id) => (id === 'reservoirs' ? 'Embalses' : undefined),
      })
      expect(hub.adapter.getLayerName('reservoirs')).toBe('Embalses')
      expect(hub.adapter.getLayerName('other')).toBeUndefined()
      expect(createHub().adapter.getLayerName('reservoirs')).toBeUndefined()
    })

    it('forwards the selected feature to the given function', () => {
      const selectFeature = vi.fn()
      const hub = createMapAdapterHub({
        fallbackView: () => ({ center: { lat: 1, lng: 2 }, zoom: 5 }),
        defaultColor: () => '#2563eb',
        selectFeature,
      })
      hub.adapter.setSelectedFeature?.(SELECTED)
      hub.adapter.setSelectedFeature?.(null)
      expect(selectFeature.mock.calls).toEqual([[SELECTED], [null]])
      expect(() => createHub().adapter.setSelectedFeature?.(SELECTED)).not.toThrow()
    })

    it('forwards layer clips to the given function', () => {
      const clipLayer = vi.fn()
      const hub = createMapAdapterHub({
        fallbackView: () => ({ center: { lat: 1, lng: 2 }, zoom: 5 }),
        defaultColor: () => '#2563eb',
        clipLayer,
      })
      const rect = { x: 0, y: 0, width: 10, height: 20 }
      hub.adapter.setLayerClip?.('flood', rect)
      hub.adapter.setLayerClip?.('flood', null)
      expect(clipLayer.mock.calls).toEqual([
        ['flood', rect],
        ['flood', null],
      ])
      expect(() => createHub().adapter.setLayerClip?.('flood', rect)).not.toThrow()
    })
  })

  describe('captureImage', () => {
    it('asks the engine for the image of the view', async () => {
      const hub = createHub()
      const fake = fakeEngine()
      hub.attach(fake.engine)
      await expect(hub.adapter.captureImage()).resolves.toMatchObject({ attribution: '© OSM' })
      expect(fake.engine.captureImage).toHaveBeenCalled()
    })

    it('fails while there is no map', async () => {
      await expect(createHub().adapter.captureImage()).rejects.toThrow()
    })

    it('holds the layer animations still while capturing, even if the capture fails', async () => {
      const calls: string[] = []
      const hub = createMapAdapterHub({
        fallbackView: () => ({ center: { lat: 1, lng: 2 }, zoom: 5 }),
        defaultColor: () => '#2563eb',
        holdAnimations: (isHeld) => calls.push(isHeld ? 'hold' : 'release'),
      })
      const fake = fakeEngine()
      fake.engine.captureImage = vi.fn(async () => {
        calls.push('capture')
        throw new Error('canvas tainted')
      })
      hub.attach(fake.engine)
      await expect(hub.adapter.captureImage()).rejects.toThrow('canvas tainted')
      expect(calls).toEqual(['hold', 'capture', 'release'])
    })
  })

  describe('createMinimap', () => {
    const OPTIONS = { zoomOffset: 5, minZoom: 0, maxZoom: 18 }

    it('asks the engine for a minimap, with the footprint in the color of the theme', () => {
      const hub = createHub()
      const fake = fakeEngine()
      hub.attach(fake.engine)
      const container = document.createElement('div')
      hub.adapter.createMinimap(container, OPTIONS)
      expect(fake.engine.createMinimap).toHaveBeenCalledWith(container, {
        ...OPTIONS,
        footprint: {
          color: '#2563eb',
          fillColor: '#2563eb',
          fillOpacity: 0.15,
          weight: 2,
          radius: 6,
          dashed: false,
        },
      })
    })

    it('keeps the footprint style it is given', () => {
      const hub = createHub()
      const fake = fakeEngine()
      hub.attach(fake.engine)
      hub.adapter.createMinimap(document.createElement('div'), {
        ...OPTIONS,
        footprint: { color: '#f00', fillOpacity: 0 },
      })
      expect(fake.engine.createMinimap.mock.calls[0]?.[1].footprint).toMatchObject({
        color: '#f00',
        fillColor: '#f00',
        fillOpacity: 0,
      })
    })

    it('creates the minimap when the map arrives and again with a new engine', () => {
      const hub = createHub()
      const minimap = hub.adapter.createMinimap(document.createElement('div'), OPTIONS)
      const first = fakeEngine()
      hub.attach(first.engine)
      expect(first.engine.createMinimap).toHaveBeenCalledTimes(1)
      const firstHandle = first.engine.createMinimap.mock.results[0]?.value
      const second = fakeEngine()
      hub.attach(second.engine)
      expect(firstHandle.destroy).toHaveBeenCalled()
      expect(second.engine.createMinimap).toHaveBeenCalledTimes(1)
      minimap.resize()
      expect(second.engine.createMinimap.mock.results[0]?.value.resize).toHaveBeenCalled()
    })

    it('forgets a destroyed minimap', () => {
      const hub = createHub()
      const fake = fakeEngine()
      hub.attach(fake.engine)
      const minimap = hub.adapter.createMinimap(document.createElement('div'), OPTIONS)
      minimap.destroy()
      expect(fake.engine.createMinimap.mock.results[0]?.value.destroy).toHaveBeenCalled()
      const next = fakeEngine()
      hub.attach(next.engine)
      expect(next.engine.createMinimap).not.toHaveBeenCalled()
    })
  })

  describe('pointer events', () => {
    it('delivers pointer events until unsubscribed', () => {
      const hub = createHub()
      const fake = fakeEngine()
      hub.attach(fake.engine)
      const handler = vi.fn()
      const stop = hub.adapter.onPointer('click', handler)
      fake.firePointer('click', CENTER)
      expect(handler).toHaveBeenCalledWith({ type: 'click', latlng: CENTER })
      stop()
      fake.firePointer('click', CENTER)
      expect(handler).toHaveBeenCalledTimes(1)
    })

    it('keeps the listeners across engines and frees those of the old one', () => {
      const hub = createHub()
      const handler = vi.fn()
      hub.adapter.onPointer('pointermove', handler)
      const first = fakeEngine()
      hub.attach(first.engine)
      const second = fakeEngine()
      hub.attach(second.engine)
      expect(first.listenerCount()).toBe(0)
      second.firePointer('pointermove', CENTER)
      expect(handler).toHaveBeenCalledTimes(1)
    })

    it('delivers the pointer leaving the map', () => {
      const hub = createHub()
      const fake = fakeEngine()
      hub.attach(fake.engine)
      const handler = vi.fn()
      hub.adapter.onPointer('pointerleave', handler)
      fake.firePointer('pointerleave', CENTER)
      expect(handler).toHaveBeenCalledWith({ type: 'pointerleave', latlng: CENTER })
    })

    it('frees every engine listener when detached', () => {
      const hub = createHub()
      const fake = fakeEngine()
      hub.attach(fake.engine)
      hub.attach(null)
      expect(fake.listenerCount()).toBe(0)
      expect(fake.engine.destroy).toHaveBeenCalled()
    })
  })
})
