import { describe, expect, it, vi } from 'vitest'
import type * as L from 'leaflet'
import { createLeafletLayerClip } from './leafletClip'

const SVG_NS = 'http://www.w3.org/2000/svg'
const RECT = { x: 100, y: 0, width: 50, height: 80 }

type Handler = () => void

/**
 * Mapa de Leaflet simulado: el origen de las coordenadas de capa está a
 * `offset` píxeles del contenedor (lo que cambia al desplazar el mapa).
 */
function fakeMap(panes: Record<string, HTMLElement> = {}) {
  const handlers = new Set<Handler>()
  const offset = { x: 0, y: 0 }
  const container = document.createElement('div')
  const map = {
    getPane: (id: string) => panes[id],
    getContainer: () => container,
    containerPointToLayerPoint: ([x, y]: [number, number]) => ({
      x: x - offset.x,
      y: y - offset.y,
    }),
    layerPointToContainerPoint: ([x, y]: [number, number]) => ({
      x: x + offset.x,
      y: y + offset.y,
    }),
    on: vi.fn((_events: string, handler: Handler) => handlers.add(handler)),
    off: vi.fn((_events: string, handler: Handler) => handlers.delete(handler)),
  }
  return {
    map: map as unknown as L.Map,
    pan: (x: number, y: number) => {
      offset.x = x
      offset.y = y
      handlers.forEach((handler) => handler())
    },
    listeners: () => handlers.size,
  }
}

/** Un grupo con un trazo SVG y un marcador, como un `L.GeoJSON`. */
function fakeGroup() {
  const svg = document.createElementNS(SVG_NS, 'svg')
  const path = document.createElementNS(SVG_NS, 'path')
  svg.appendChild(path)
  const icon = document.createElement('img')
  const sublayers = [{ _path: path, _renderer: { _container: svg } }, { getElement: () => icon }]
  const events = new Map<string, Handler>()
  const group = {
    eachLayer: (fn: (layer: unknown) => void) => sublayers.forEach(fn),
    on: vi.fn((event: string, fn: Handler) => events.set(event, fn)),
    off: vi.fn((event: string) => events.delete(event)),
  }
  return { group, svg, path, icon, sublayers, readd: () => events.get('add')?.() }
}

describe('createLeafletLayerClip', () => {
  describe('layers with their own pane', () => {
    it('clips the pane and follows the map when it moves', () => {
      const pane = document.createElement('div')
      const { map, pan } = fakeMap({ tiles: pane })
      createLeafletLayerClip(map, 'tiles', {})?.(RECT)
      expect(pane.style.clipPath).toBe('polygon(100px 0px, 150px 0px, 150px 80px, 100px 80px)')
      pan(30, 10)
      expect(pane.style.clipPath).toBe('polygon(70px -10px, 120px -10px, 120px 70px, 70px 70px)')
    })

    it('removes the clip and stops following the map with null', () => {
      const pane = document.createElement('div')
      const { map, listeners } = fakeMap({ tiles: pane })
      const clip = createLeafletLayerClip(map, 'tiles', {})
      clip?.(RECT)
      clip?.(null)
      expect(pane.style.clipPath).toBe('')
      expect(listeners()).toBe(0)
    })
  })

  describe('vector layers', () => {
    it('clips each path with a clipPath in layer coordinates', () => {
      const { map, pan } = fakeMap()
      const { group, svg, path } = fakeGroup()
      createLeafletLayerClip(map, 'flood', group)?.(RECT)
      const rect = svg.querySelector('clipPath rect')
      const clipId = svg.querySelector('clipPath')?.id
      expect(path.getAttribute('clip-path')).toBe(`url(#${clipId})`)
      expect([rect?.getAttribute('x'), rect?.getAttribute('width')]).toEqual(['100', '50'])
      pan(30, 0)
      expect(rect?.getAttribute('x')).toBe('70')
    })

    it('clips marker icons in their own coordinates', () => {
      const { map } = fakeMap()
      const { group, icon } = fakeGroup()
      icon.getBoundingClientRect = () => ({ left: 120, top: 10 }) as DOMRect
      createLeafletLayerClip(map, 'flood', group)?.(RECT)
      expect(icon.style.clipPath).toBe('polygon(-20px -10px, 30px -10px, 30px 70px, -20px 70px)')
    })

    it('clips the new paths when the layer is shown again', () => {
      const { map } = fakeMap()
      const { group, sublayers, readd } = fakeGroup()
      createLeafletLayerClip(map, 'flood', group)?.(RECT)
      const fresh = document.createElementNS(SVG_NS, 'path')
      const first = sublayers[0] as { _path: SVGElement }
      first._path = fresh
      readd()
      expect(fresh.getAttribute('clip-path')).toMatch(/^url\(#gb-layer-clip-/)
    })

    it('removes every clip with null', () => {
      const { map } = fakeMap()
      const { group, svg, path, icon } = fakeGroup()
      const clip = createLeafletLayerClip(map, 'flood', group)
      clip?.(RECT)
      clip?.(null)
      expect(path.hasAttribute('clip-path')).toBe(false)
      expect(svg.querySelector('clipPath')).toBeNull()
      expect(icon.style.clipPath).toBe('')
      expect(group.off).toHaveBeenCalledWith('add', expect.any(Function))
    })
  })

  it('also clips the pane of the labels of a vector layer', () => {
    const labels = document.createElement('div')
    const { map, pan } = fakeMap({ 'flood-labels': labels })
    const { group, path } = fakeGroup()
    const clip = createLeafletLayerClip(map, 'flood', group)
    clip?.(RECT)
    expect(path.hasAttribute('clip-path')).toBe(true)
    expect(labels.style.clipPath).toBe('polygon(100px 0px, 150px 0px, 150px 80px, 100px 80px)')
    pan(30, 0)
    expect(labels.style.clipPath).toBe('polygon(70px 0px, 120px 0px, 120px 80px, 70px 80px)')
    clip?.(null)
    expect(labels.style.clipPath).toBe('')
  })

  it('also clips the pane of the heatmap, with the labels', () => {
    const labels = document.createElement('div')
    const heatmap = document.createElement('div')
    const { map } = fakeMap({ 'flood-labels': labels, 'flood-heatmap': heatmap })
    const { group } = fakeGroup()
    const clip = createLeafletLayerClip(map, 'flood', group)
    clip?.(RECT)
    expect(heatmap.style.clipPath).toBe('polygon(100px 0px, 150px 0px, 150px 80px, 100px 80px)')
    expect(labels.style.clipPath).not.toBe('')
    clip?.(null)
    expect(heatmap.style.clipPath).toBe('')
  })

  it('also clips the pane of the line arrows', () => {
    const arrows = document.createElement('div')
    const { map } = fakeMap({ 'flood-arrows': arrows })
    const { group } = fakeGroup()
    const clip = createLeafletLayerClip(map, 'flood', group)
    clip?.(RECT)
    expect(arrows.style.clipPath).toBe('polygon(100px 0px, 150px 0px, 150px 80px, 100px 80px)')
    clip?.(null)
    expect(arrows.style.clipPath).toBe('')
  })

  it('cannot clip a layer without pane that is not a group', () => {
    const { map } = fakeMap()
    expect(createLeafletLayerClip(map, 'other', {})).toBeUndefined()
  })
})
