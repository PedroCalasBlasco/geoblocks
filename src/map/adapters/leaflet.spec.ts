import { describe, expect, it, vi } from 'vitest'
import type * as L from 'leaflet'
import { createLeafletEngine } from './leaflet'
import type { ResolvedGraphic } from './types'

type Handler = (event?: unknown) => void

/** Mapa de Leaflet simulado, con lo que usa el motor. */
function fakeMap() {
  const handlers = new Map<string, Set<Handler>>()
  const container = document.createElement('div')
  const panes = new Map<string, HTMLElement>()
  let dragged = false
  const map = {
    getZoom: vi.fn(() => 10),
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
    getMaxZoom: () => 19,
    flyTo: vi.fn(),
    setView: vi.fn(),
    flyToBounds: vi.fn(),
    fitBounds: vi.fn(),
    latLngToContainerPoint: vi.fn(([lat, lng]: [number, number]) => ({ x: lng * 10, y: lat * 10 })),
    getContainer: () => container,
    getPane: (name: string) => panes.get(name),
    createPane: (name: string) => {
      const pane = document.createElement('div')
      panes.set(name, pane)
      return pane
    },
    doubleClickZoom: { enable: vi.fn(), disable: vi.fn() },
    dragging: { moved: () => dragged },
    on: vi.fn((event: string, handler: Handler) => {
      handlers.set(event, (handlers.get(event) ?? new Set()).add(handler))
    }),
    off: vi.fn((event: string, handler: Handler) => handlers.get(event)?.delete(handler)),
  }
  return {
    map,
    panes,
    container,
    fire: (event: string, payload?: unknown) => handlers.get(event)?.forEach((h) => h(payload)),
    setDragged: (value: boolean) => (dragged = value),
  }
}

/** Leaflet simulado: `geoJSON` guarda lo que recibe y devuelve una capa con `addTo`/`remove`. */
function fakeLeaflet() {
  const layers: {
    data: unknown
    options: Record<string, unknown>
    remove: ReturnType<typeof vi.fn>
  }[] = []
  const Leaflet = {
    geoJSON: vi.fn((data: unknown, options: Record<string, unknown>) => {
      const layer = { data, options, remove: vi.fn(), addTo: () => layer }
      layers.push(layer)
      return layer
    }),
    circleMarker: vi.fn((_latlng: unknown, options: unknown) => ({ options })),
  }
  return { Leaflet: Leaflet as unknown as typeof L, layers }
}

function engineFor(fake = fakeMap(), leaflet = fakeLeaflet(), interactive = true) {
  const engine = createLeafletEngine(fake.map as unknown as L.Map, leaflet.Leaflet, {
    interactive,
    baseLayer: BASE_LAYER,
  })
  return { engine, fake, leaflet }
}

const BASE_LAYER = { tileLayer: 'https://tiles.example.com/{z}/{x}/{y}.png', attribution: '© OSM' }

const GRAPHIC: ResolvedGraphic = {
  id: 'locate:position',
  geometry: { type: 'Point', coordinates: [-3, 40] },
  style: { color: '#f00', fillColor: '#0f0', fillOpacity: 1, weight: 2, radius: 6, dashed: true },
}

describe('createLeafletEngine', () => {
  describe('flyTo', () => {
    it('flies to a point in seconds and keeps the zoom when none is given', () => {
      const { engine, fake } = engineFor()
      engine.flyTo({ center: { lat: 41, lng: 2 } }, { animate: true, duration: 1500 })
      expect(fake.map.flyTo).toHaveBeenCalledWith([41, 2], 10, { duration: 1.5 })
    })

    it('jumps without animation', () => {
      const { engine, fake } = engineFor()
      engine.flyTo({ center: { lat: 41, lng: 2 }, zoom: 15 }, { animate: false })
      expect(fake.map.setView).toHaveBeenCalledWith([41, 2], 15, { animate: false })
    })

    it('fits bounds with padding and a zoom limit', () => {
      const { engine, fake } = engineFor()
      const bounds = { north: 41, south: 40, east: -3, west: -4 }
      engine.flyTo({ bounds, padding: 20, maxZoom: 16 }, { animate: false })
      expect(fake.map.fitBounds).toHaveBeenCalledWith(
        [
          [40, -4],
          [41, -3],
        ],
        { padding: [20, 20], maxZoom: 16, animate: false },
      )
      engine.flyTo({ bounds }, { animate: true })
      expect(fake.map.flyToBounds).toHaveBeenCalled()
    })
  })

  describe('graphics', () => {
    it('paints the graphics in their own pane above the layers', () => {
      const { engine, fake, leaflet } = engineFor()
      engine.renderGraphics([GRAPHIC])
      expect(fake.panes.get('gb-graphics')?.style.zIndex).toBe('640')
      const [layer] = leaflet.layers
      expect(layer?.options).toMatchObject({ pane: 'gb-graphics', interactive: false })
      expect(layer?.data).toMatchObject({
        features: [{ id: 'locate:position', geometry: GRAPHIC.geometry }],
      })
    })

    it('translates the style, with a dash pattern for dashed lines', () => {
      const { engine, leaflet } = engineFor()
      engine.renderGraphics([GRAPHIC])
      const style = leaflet.layers[0]?.options.style as (feature: unknown) => unknown
      expect(style({ properties: { style: GRAPHIC.style } })).toEqual({
        color: '#f00',
        fillColor: '#0f0',
        fillOpacity: 1,
        weight: 2,
        radius: 6,
        dashArray: '6 6',
      })
    })

    it('replaces the previous graphics and removes them all with an empty list', () => {
      const { engine, leaflet } = engineFor()
      engine.renderGraphics([GRAPHIC])
      engine.renderGraphics([GRAPHIC])
      expect(leaflet.layers[0]?.remove).toHaveBeenCalled()
      engine.renderGraphics([])
      expect(leaflet.layers[1]?.remove).toHaveBeenCalled()
      expect(leaflet.layers).toHaveLength(2)
    })
  })

  describe('interaction', () => {
    it('sets and restores the cursor', () => {
      const { engine, fake } = engineFor()
      engine.setCursor('crosshair')
      expect(fake.container.style.cursor).toBe('crosshair')
      engine.setCursor(null)
      expect(fake.container.style.cursor).toBe('')
    })

    it('toggles double-click zoom, but never enables it on a non-interactive map', () => {
      const { engine, fake } = engineFor()
      engine.setDoubleClickZoom(false)
      expect(fake.map.doubleClickZoom.disable).toHaveBeenCalled()
      engine.setDoubleClickZoom(true)
      expect(fake.map.doubleClickZoom.enable).toHaveBeenCalled()

      const readOnly = engineFor(fakeMap(), fakeLeaflet(), false)
      readOnly.engine.setDoubleClickZoom(true)
      expect(readOnly.fake.map.doubleClickZoom.enable).not.toHaveBeenCalled()
    })
  })

  describe('pointer events', () => {
    it('listens to clicks on preclick, so they also arrive over features', () => {
      const { engine, fake } = engineFor()
      const handler = vi.fn()
      engine.onPointer('click', handler)
      fake.fire('preclick', { latlng: { lat: 40.5, lng: -3.5 } })
      expect(handler).toHaveBeenCalledWith({ lat: 40.5, lng: -3.5 })
    })

    it('ignores the click that ends a drag of the map', () => {
      const { engine, fake } = engineFor()
      const handler = vi.fn()
      engine.onPointer('click', handler)
      fake.setDragged(true)
      fake.fire('preclick', { latlng: { lat: 40.5, lng: -3.5 } })
      expect(handler).not.toHaveBeenCalled()
    })

    it('maps pointermove to mousemove and stops listening when asked', () => {
      const { engine, fake } = engineFor()
      const handler = vi.fn()
      const stop = engine.onPointer('pointermove', handler)
      fake.fire('mousemove', { latlng: { lat: 1, lng: 2 } })
      stop()
      fake.fire('mousemove', { latlng: { lat: 1, lng: 2 } })
      expect(handler).toHaveBeenCalledTimes(1)
    })

    it('maps pointerleave to mouseout', () => {
      const { engine, fake } = engineFor()
      const handler = vi.fn()
      engine.onPointer('pointerleave', handler)
      fake.fire('mouseout', { latlng: { lat: 1, lng: 2 } })
      expect(handler).toHaveBeenCalledWith({ lat: 1, lng: 2 })
    })
  })

  it('always points north and cannot rotate', () => {
    const { engine } = engineFor()
    expect(engine.getBearing()).toBe(0)
    expect(engine.canRotate()).toBe(false)
    expect(() => engine.setBearing(90, { animate: false })).not.toThrow()
  })

  it('projects a coordinate to container pixels', () => {
    const { engine, fake } = engineFor()
    expect(engine.project({ lat: 40, lng: -3 })).toEqual({ x: -30, y: 400 })
    expect(fake.map.latLngToContainerPoint).toHaveBeenCalledWith([40, -3])
  })

  it('removes its graphics and cursor when destroyed', () => {
    const { engine, fake, leaflet } = engineFor()
    engine.renderGraphics([GRAPHIC])
    engine.setCursor('crosshair')
    engine.destroy()
    expect(leaflet.layers[0]?.remove).toHaveBeenCalled()
    expect(fake.container.style.cursor).toBe('')
  })
})
