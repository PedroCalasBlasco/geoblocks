import { describe, expect, it } from 'vitest'
import type { VectorFieldMask, VectorFieldMaskGeometry } from '@/map/types/layers'
import {
  DEFAULT_COAST_WIDTH,
  coastDistanceField,
  isMaskAllowed,
  metersToViewPixels,
  prepareFieldMask,
  rasterizeFieldMask,
  type MaskView,
  type ViewMask,
} from './fieldMask'
import { toMercator } from './vectorField'

/** Una vista de 100 × 100 px sobre 10° de longitud, centrada en una latitud. */
function viewAt(lat: number, west = 0, east = 10): MaskView {
  const northWest = toMercator(west, lat + 5)
  const southEast = toMercator(east, lat - 5)
  const width = 100
  // Píxeles cuadrados: el alto sale de la misma escala que el ancho.
  const height = Math.round(((southEast.y - northWest.y) / (southEast.x - northWest.x)) * width)
  return { x0: northWest.x, y0: northWest.y, x1: southEast.x, y1: southEast.y, width, height }
}

const EQUATOR = viewAt(0)
/** Metros de un píxel en el ecuador con 10° en 100 px. */
const METERS_PER_PIXEL = (2 * Math.PI * 6_371_008.8) / 360 / 10

function pixelOf(view: MaskView, lng: number, lat: number): [number, number] {
  const point = toMercator(lng, lat)
  return [
    ((point.x - view.x0) / (view.x1 - view.x0)) * view.width,
    ((point.y - view.y0) / (view.y1 - view.y0)) * view.height,
  ]
}

function allowedAt(mask: ViewMask | null, view: MaskView, lng: number, lat: number): boolean {
  const [x, y] = pixelOf(view, lng, lat)
  return isMaskAllowed(mask, x, y)
}

function square(west: number, south: number, east: number, north: number): number[][] {
  return [
    [west, south],
    [east, south],
    [east, north],
    [west, north],
    [west, south],
  ]
}

function rasterize(mask: VectorFieldMask, view = EQUATOR): ViewMask | null {
  return rasterizeFieldMask(prepareFieldMask(mask), view, 1)
}

const SQUARE = { type: 'Polygon', coordinates: [square(2, -1, 4, 1)] }

describe('prepareFieldMask', () => {
  it('has nothing to prepare without a geometric condition', () => {
    expect(prepareFieldMask(undefined)).toBeNull()
    expect(prepareFieldMask({ threshold: { band: 'depth', min: 0 } })).toBeNull()
  })

  it.each([
    [
      {
        inside: {
          type: 'LineString',
          coordinates: [
            [0, 0],
            [1, 1],
          ],
        },
      },
      '`mask.inside`',
    ],
    [{ outside: { type: 'FeatureCollection', features: [] } }, '`mask.outside`'],
    [{ coast: { type: 'Point', coordinates: [0, 0] } }, '`mask.coast`'],
    [{ coast: SQUARE, width: 0 }, '`mask.width`'],
  ])('rejects %o', (mask, message) => {
    expect(() => prepareFieldMask(mask as VectorFieldMask)).toThrow(message)
  })

  it('uses a 2 km coastal band by default', () => {
    expect(prepareFieldMask({ coast: SQUARE })?.coast?.width).toBe(DEFAULT_COAST_WIDTH)
  })
})

describe('rasterizeFieldMask', () => {
  it('has no mask without a prepared mask', () => {
    expect(rasterizeFieldMask(null, EQUATOR)).toBeNull()
  })

  it('keeps only what is inside the polygons', () => {
    const mask = rasterize({ inside: SQUARE })
    expect(allowedAt(mask, EQUATOR, 3, 0)).toBe(true)
    expect(allowedAt(mask, EQUATOR, 6, 0)).toBe(false)
    expect(allowedAt(mask, EQUATOR, 3, 2)).toBe(false)
  })

  it('keeps only what is outside the polygons', () => {
    const mask = rasterize({ outside: SQUARE })
    expect(allowedAt(mask, EQUATOR, 3, 0)).toBe(false)
    expect(allowedAt(mask, EQUATOR, 6, 0)).toBe(true)
  })

  it('leaves the holes of a polygon out', () => {
    const holed = { type: 'Polygon', coordinates: [square(1, -3, 9, 3), square(4, -1, 6, 1)] }
    const mask = rasterize({ inside: holed })
    expect(allowedAt(mask, EQUATOR, 2, 0)).toBe(true)
    expect(allowedAt(mask, EQUATOR, 5, 0)).toBe(false)
  })

  it('reads polygons from features, collections and multipolygons', () => {
    const collection: VectorFieldMaskGeometry = {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: {},
          geometry: { type: 'MultiPolygon', coordinates: [[square(1, -1, 2, 1)]] },
        },
        { type: 'Feature', properties: {}, geometry: SQUARE },
      ],
    }
    const mask = rasterize({ inside: collection })
    expect(allowedAt(mask, EQUATOR, 1.5, 0)).toBe(true)
    expect(allowedAt(mask, EQUATOR, 3, 0)).toBe(true)
    expect(allowedAt(mask, EQUATOR, 8, 0)).toBe(false)
  })

  it('keeps a band of the given meters on both sides of a coast line', () => {
    const coast = {
      type: 'LineString',
      coordinates: [
        [5, -5],
        [5, 5],
      ],
    }
    // 3 px de franja: la línea cae en el píxel 50.
    const mask = rasterize({ coast, width: 3 * METERS_PER_PIXEL })
    expect(isMaskAllowed(mask, 52.2, 50)).toBe(true)
    expect(isMaskAllowed(mask, 47.8, 50)).toBe(true)
    expect(isMaskAllowed(mask, 53.6, 50)).toBe(false)
    expect(isMaskAllowed(mask, 46.4, 50)).toBe(false)
  })

  it('widens the band in pixels away from the equator, as Mercator stretches', () => {
    const north = viewAt(60)
    const coast = {
      type: 'LineString',
      coordinates: [
        [5, 55],
        [5, 65],
      ],
    }
    // A 60° un píxel mide la mitad: 1,5 píxeles de ecuador son 3 aquí.
    const mask = rasterize({ coast, width: 1.5 * METERS_PER_PIXEL }, north)
    const y = Math.round(north.height / 2) + 0.5
    expect(isMaskAllowed(mask, 52.2, y)).toBe(true)
    expect(isMaskAllowed(mask, 53.6, y)).toBe(false)
  })

  it('keeps the band only on the sea side of a land polygon', () => {
    const land = { type: 'Polygon', coordinates: [square(-1, -6, 5, 6)] }
    const mask = rasterize({ coast: land, width: 3 * METERS_PER_PIXEL })
    expect(isMaskAllowed(mask, 52.2, 50)).toBe(true)
    expect(isMaskAllowed(mask, 47.8, 50)).toBe(false)
    expect(isMaskAllowed(mask, 55, 50)).toBe(false)
  })

  it('combines every condition at once', () => {
    const coast = {
      type: 'LineString',
      coordinates: [
        [3, -5],
        [3, 5],
      ],
    }
    const mask = rasterize({ inside: SQUARE, coast, width: 3 * METERS_PER_PIXEL })
    expect(allowedAt(mask, EQUATOR, 3, 0)).toBe(true)
    expect(allowedAt(mask, EQUATOR, 3, 3)).toBe(false)
  })

  it('repeats the geometry on the copies of the world past the date line', () => {
    const view = viewAt(0, 170, 190)
    const pacific = { type: 'Polygon', coordinates: [square(-178, -1, -176, 1)] }
    const mask = rasterizeFieldMask(prepareFieldMask({ inside: pacific }), view, 1)
    // -177° es 183° en la copia de la derecha.
    expect(allowedAt(mask, view, 183, 0)).toBe(true)
    expect(allowedAt(mask, view, 175, 0)).toBe(false)
  })
})

describe('isMaskAllowed', () => {
  it('allows everything without a mask', () => {
    expect(isMaskAllowed(null, -10, 5000)).toBe(true)
  })

  it('allows nothing outside the view', () => {
    const mask = rasterize({ outside: SQUARE })
    expect(isMaskAllowed(mask, -1, 10)).toBe(false)
    expect(isMaskAllowed(mask, 10, 1000)).toBe(false)
  })
})

describe('coastDistanceField', () => {
  const coast = {
    type: 'LineString',
    coordinates: [
      [5, -5],
      [5, 5],
    ],
  }

  it('has no distances without a coast', () => {
    expect(coastDistanceField(null, EQUATOR, 1, 10)).toBeNull()
    expect(coastDistanceField(prepareFieldMask({ inside: SQUARE }), EQUATOR, 1, 10)).toBeNull()
  })

  it('gives the distance in pixels from each cell to the coast, up to a limit', () => {
    const distances = coastDistanceField(prepareFieldMask({ coast }), EQUATOR, 1, 10)
    if (!distances) throw new Error('sin distancias')
    const row = 50 * EQUATOR.width
    // La línea cae en el píxel 50: el centro de la celda 50 está a 0,5 px.
    expect(distances[row + 50]).toBeCloseTo(0.5, 1)
    expect(distances[row + 55]).toBeCloseTo(5.5, 1)
    expect(distances[row + 44]).toBeCloseTo(5.5, 1)
    expect(distances[row + 70]).toBe(Number.POSITIVE_INFINITY)
  })

  it('counts in cells of the given size', () => {
    const distances = coastDistanceField(prepareFieldMask({ coast }), EQUATOR, 4, 20)
    expect(distances).toHaveLength(25 * Math.ceil(EQUATOR.height / 4))
    // La celda 13 (píxeles 52 a 56) tiene el centro a 4 px de la costa.
    expect(distances?.[12 * 25 + 13]).toBeCloseTo(4, 1)
  })
})

describe('metersToViewPixels', () => {
  it('converts meters to pixels at the latitude of the center of the view', () => {
    expect(metersToViewPixels(3 * METERS_PER_PIXEL, EQUATOR)).toBeCloseTo(3, 2)
    // El centro Mercator de 55° a 65° cae algo al norte de 60°: algo más de 6.
    const north = metersToViewPixels(3 * METERS_PER_PIXEL, viewAt(60))
    expect(north).toBeGreaterThan(6)
    expect(north).toBeLessThan(6.2)
  })
})
