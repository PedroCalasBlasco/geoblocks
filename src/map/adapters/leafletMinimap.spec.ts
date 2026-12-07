import { describe, expect, it, vi } from 'vitest'
import type * as L from 'leaflet'
import { createLeafletMinimap } from './leafletMinimap'
import type { ResolvedMinimapOptions } from './types'

type Handler = () => void

const BASE_LAYER = { tileLayer: 'https://main.example.com/{z}/{x}/{y}.png', attribution: '© OSM' }
const FOOTPRINT = {
  color: '#2563eb',
  fillColor: '#2563eb',
  fillOpacity: 0.15,
  weight: 2,
  radius: 6,
  dashed: false,
}
const OPTIONS: ResolvedMinimapOptions = {
  zoomOffset: 5,
  minZoom: 0,
  maxZoom: 18,
  footprint: FOOTPRINT,
}

/** Mapa principal simulado, a zoom 12 sobre (40, -3) con una vista de 1° × 2°. */
function fakeMain() {
  const handlers = new Map<string, Handler>()
  let center = { lat: 40, lng: -3 }
  const main = {
    getCenter: () => center,
    getZoom: () => 12,
    getBounds: () => ({
      getNorth: () => center.lat + 0.5,
      getSouth: () => center.lat - 0.5,
      getEast: () => center.lng + 1,
      getWest: () => center.lng - 1,
    }),
    on: vi.fn((events: string, handler: Handler) => handlers.set(events, handler)),
    off: vi.fn(),
    panTo: vi.fn(),
    setView: vi.fn(),
  }
  return {
    main,
    moveTo: (next: { lat: number; lng: number }) => {
      center = next
      handlers.forEach((handler) => handler())
    },
  }
}

/** Leaflet simulado: el minimapa convierte 1° en 100 px, con (0, 0) en lat 41, lng -4. */
function fakeLeaflet() {
  const mini = {
    setView: vi.fn(),
    invalidateSize: vi.fn(),
    remove: vi.fn(),
    containerPointToLatLng: ([x, y]: [number, number]) => ({
      lat: 41 - y / 100,
      lng: -4 + x / 100,
    }),
    latLngToContainerPoint: ([lat, lng]: [number, number]) => ({
      x: (lng + 4) * 100,
      y: (41 - lat) * 100,
    }),
  }
  const polygon = { addTo: vi.fn(() => polygon), setLatLngs: vi.fn() }
  const tiles = { addTo: vi.fn(() => tiles) }
  const Leaflet = {
    map: vi.fn(() => mini),
    tileLayer: vi.fn(() => tiles),
    polygon: vi.fn(() => polygon),
  }
  return { Leaflet: Leaflet as unknown as typeof L, spies: Leaflet, mini, polygon }
}

function setup(options: ResolvedMinimapOptions = OPTIONS) {
  const fake = fakeMain()
  const leaflet = fakeLeaflet()
  const container = document.createElement('div')
  container.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 150 }) as DOMRect
  const handle = createLeafletMinimap(
    fake.main as unknown as L.Map,
    leaflet.Leaflet,
    container,
    options,
    BASE_LAYER,
  )
  return { ...fake, ...leaflet, container, handle }
}

function click(target: HTMLElement, x: number, y: number) {
  for (const type of ['pointerdown', 'pointerup']) {
    const event = new MouseEvent(type, { clientX: x, clientY: y, button: 0 })
    Object.defineProperty(event, 'pointerId', { value: 1 })
    target.dispatchEvent(event)
  }
}

describe('createLeafletMinimap', () => {
  it('creates a still map, zoomed out from the main one, with its base layer', () => {
    const { spies, container } = setup()
    expect(spies.map).toHaveBeenCalledWith(
      container,
      expect.objectContaining({
        zoom: 7,
        zoomControl: false,
        attributionControl: false,
        dragging: false,
        scrollWheelZoom: false,
      }),
    )
    expect(spies.tileLayer).toHaveBeenCalledWith(
      BASE_LAYER.tileLayer,
      expect.objectContaining({ crossOrigin: 'anonymous' }),
    )
  })

  it('uses its own base layer when it has one', () => {
    const { spies } = setup({ ...OPTIONS, baseLayer: { tileLayer: 'https://own.example.com' } })
    expect(spies.tileLayer).toHaveBeenCalledWith('https://own.example.com', expect.anything())
  })

  it('draws the view as a footprint', () => {
    const { spies } = setup()
    expect(spies.polygon).toHaveBeenCalledWith(
      [
        [40.5, -4],
        [40.5, -2],
        [39.5, -2],
        [39.5, -4],
      ],
      expect.objectContaining({ color: '#2563eb', fillOpacity: 0.15, interactive: false }),
    )
  })

  it('follows the main map', () => {
    const { moveTo, mini, polygon } = setup()
    moveTo({ lat: 41, lng: -2 })
    expect(polygon.setLatLngs).toHaveBeenLastCalledWith([
      [41.5, -3],
      [41.5, -1],
      [40.5, -1],
      [40.5, -3],
    ])
    expect(mini.setView).toHaveBeenLastCalledWith({ lat: 41, lng: -2 }, 7, { animate: false })
  })

  it('centers the main map where the minimap is clicked', () => {
    const { container, main } = setup()
    click(container, 20, 10)
    expect(main.panTo).toHaveBeenCalledWith([40.9, -3.8])
  })

  it('resizes and cleans up', () => {
    const { handle, mini, main } = setup()
    handle.resize()
    expect(mini.invalidateSize).toHaveBeenCalled()
    handle.destroy()
    expect(main.off).toHaveBeenCalled()
    expect(mini.remove).toHaveBeenCalled()
  })
})
