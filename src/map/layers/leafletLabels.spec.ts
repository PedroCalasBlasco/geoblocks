import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as Leaflet from 'leaflet'
import type { GeoJsonFeature } from '@/map/types/layers'
import type { LeafletLabelStyle } from './style/leaflet'
import { createLeafletLabels, haloShadow, LABEL_CLASS, labelPaneName } from './leafletLabels'

/** Ancho que mide el canvas simulado por cada carácter. */
const CHAR_WIDTH = 6

const STYLE: LeafletLabelStyle = {
  text: '',
  size: 12,
  color: '#111111',
  haloColor: '#ffffff',
  haloWidth: 1,
  bold: false,
  position: 'bottom',
  offset: 4,
  allowOverlap: false,
  opacity: 1,
}

function point(name: string, lng: number, lat: number): GeoJsonFeature {
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [lng, lat] },
    properties: { name },
  }
}

/** Mapa real de 800 × 600 (jsdom no mide los elementos). */
function realMap(): Leaflet.Map {
  const container = document.createElement('div')
  Object.defineProperty(container, 'clientWidth', { value: 800 })
  Object.defineProperty(container, 'clientHeight', { value: 600 })
  document.body.appendChild(container)
  return Leaflet.map(container, { center: [40, -3], zoom: 6, zoomAnimation: false })
}

function render(features: GeoJsonFeature[], style: Partial<LeafletLabelStyle> = {}, opacity = 1) {
  const map = realMap()
  const label = vi.fn((feature: GeoJsonFeature) => {
    const name = feature.properties.name
    return typeof name === 'string' ? { ...STYLE, ...style, text: name } : null
  })
  const labels = createLeafletLabels(map, { layerId: 'capa', features, label, opacity })
  const pane = map.getPane(labelPaneName('capa')) as HTMLElement
  function shown(): HTMLElement[] {
    return [...pane.querySelectorAll<HTMLElement>(`.${LABEL_CLASS}`)]
  }
  return { map, labels, label, pane, shown }
}

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
    font: '',
    measureText: (text: string) => ({ width: text.length * CHAR_WIDTH }),
  } as unknown as CanvasRenderingContext2D)
})

afterEach(() => {
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

describe('createLeafletLabels', () => {
  it('draws each label in its own pane, above the markers and without clicks', () => {
    const { pane, shown } = render([point('Madrid', -3.7, 40.4)])
    expect(pane.style.zIndex).toBe('625')
    expect(pane.style.pointerEvents).toBe('none')
    expect(shown().map((element) => element.textContent)).toEqual(['Madrid'])
  })

  it('applies the font, colors and halo of the style', () => {
    const { shown } = render([point('Madrid', -3.7, 40.4)], { bold: true, size: 14 })
    const [element] = shown()
    expect(element?.style.font).toContain('700 14px')
    expect(element?.style.color).toBe('rgb(17, 17, 17)')
    expect(element?.style.textShadow).not.toBe('none')
  })

  it('puts a point label below the point, centered, at the offset', () => {
    const { map, shown } = render([point('Madrid', -3.7, 40.4)])
    const at = map.latLngToLayerPoint([40.4, -3.7])
    const width = 'Madrid'.length * CHAR_WIDTH
    expect(shown()[0]?.style.transform).toBe(
      `translate(${at.x - width / 2}px, ${at.y + STYLE.offset}px)`,
    )
  })

  it('hides the labels that collide, unless they allow overlap', () => {
    const features = [point('Uno', -3, 40), point('Dos', -3.01, 40), point('Tres', -1, 41)]
    expect(
      render(features)
        .shown()
        .map((element) => element.textContent),
    ).toEqual(['Uno', 'Tres'])
    document.body.replaceChildren()
    expect(render(features, { allowOverlap: true }).shown()).toHaveLength(3)
  })

  it('skips the features without a label and those out of view', () => {
    const unnamed: GeoJsonFeature = { ...point('x', -3, 40), properties: {} }
    const { shown } = render([unnamed, point('Lejos', 60, 10), point('Cerca', -3, 40)])
    expect(shown().map((element) => element.textContent)).toEqual(['Cerca'])
  })

  it('rotates a line label with its line, at its centre', () => {
    const line: GeoJsonFeature = {
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [
          [-4, 39],
          [-2, 41],
        ],
      },
      properties: { name: 'Río' },
    }
    const transform = render([line]).shown()[0]?.style.transform ?? ''
    const angle = Number(/rotate\((-?[\d.]+)deg\)/.exec(transform)?.[1])
    expect(transform).toContain('translate(-50%, -50%)')
    // Hacia el noreste: en pantalla sube, así que el giro es negativo.
    expect(angle).toBeLessThan(0)
    expect(angle).toBeGreaterThan(-90)
  })

  it('labels a polygon at its pole of inaccessibility', () => {
    const square: GeoJsonFeature = {
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [-4, 39],
            [-2, 39],
            [-2, 41],
            [-4, 41],
            [-4, 39],
          ],
        ],
      },
      properties: { name: 'Cuenca' },
    }
    const { map, shown } = render([square])
    const southWest = map.latLngToLayerPoint([39, -4])
    const northEast = map.latLngToLayerPoint([41, -2])
    const width = 'Cuenca'.length * CHAR_WIDTH
    const height = STYLE.size * 1.2
    const [, x, y] =
      /translate\((-?[\d.]+)px, (-?[\d.]+)px\)/.exec(shown()[0]?.style.transform ?? '') ?? []
    const centre = { x: Number(x) + width / 2, y: Number(y) + height / 2 }
    // En Mercator el cuadrado es más alto que ancho: el polo está en el eje vertical,
    // a media anchura de los lados.
    // Leaflet redondea los píxeles de capa: a un par de píxeles.
    expect(Math.abs(centre.x - (southWest.x + northEast.x) / 2)).toBeLessThanOrEqual(2)
    const halfWidth = (northEast.x - southWest.x) / 2
    expect(centre.y).toBeGreaterThanOrEqual(northEast.y + halfWidth - 1)
    expect(centre.y).toBeLessThanOrEqual(southWest.y - halfWidth + 1)
  })

  it('applies the opacity of the layer to all of them', () => {
    const { shown } = render([point('Madrid', -3.7, 40.4)], {}, 0.5)
    expect(shown()[0]?.parentElement?.style.opacity).toBe('0.5')
  })

  it('hides them while zooming and places them again when the map stops', () => {
    const { map, label, shown } = render([point('Madrid', -3.7, 40.4)])
    const container = shown()[0]?.parentElement as HTMLElement
    map.fire('zoomstart')
    expect(container.hidden).toBe(true)
    label.mockClear()
    map.fire('moveend')
    expect(container.hidden).toBe(false)
    expect(label).toHaveBeenCalled()
  })

  it('shows and hides them with the layer', () => {
    const { labels, shown } = render([point('Madrid', -3.7, 40.4)])
    labels.setVisible(false)
    expect(shown()).toHaveLength(0)
    labels.setVisible(true)
    expect(shown()).toHaveLength(1)
  })

  it('asks for the labels again on update', () => {
    const { labels, label } = render([point('Madrid', -3.7, 40.4)])
    label.mockClear()
    labels.update()
    expect(label).toHaveBeenCalledTimes(1)
  })

  it('removes them and stops following the map', () => {
    const { map, labels, label, pane } = render([point('Madrid', -3.7, 40.4)])
    labels.remove()
    label.mockClear()
    map.fire('moveend')
    expect(pane.children).toHaveLength(0)
    expect(label).not.toHaveBeenCalled()
  })

  it('estimates the width when there is no canvas to measure', () => {
    vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValue(null)
    expect(render([point('Madrid', -3.7, 40.4)]).shown()).toHaveLength(1)
  })
})

describe('haloShadow', () => {
  it('has no shadow without a halo', () => {
    expect(haloShadow('#fff', 0)).toBe('none')
  })

  it('surrounds the text with more shadows when the halo is thick', () => {
    expect(haloShadow('#fff', 1).split(', ')).toHaveLength(8)
    expect(haloShadow('#fff', 3).split(', ')).toHaveLength(16)
    expect(haloShadow('#fff', 1)).toContain('1px 0px 0 #fff')
  })
})
