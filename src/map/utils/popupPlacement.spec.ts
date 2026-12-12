import { describe, expect, it } from 'vitest'
import type { FeatureSelectedEvent } from '@/map/types/layers'
import { placePopup, popupAnchor, type PopupPlacementInput } from './popupPlacement'

const BASE: PopupPlacementInput = {
  anchor: { x: 400, y: 300 },
  popup: { width: 200, height: 100 },
  viewport: { width: 800, height: 600 },
  gap: 12,
  margin: 8,
  arrowInset: 16,
}

function place(overrides: Partial<PopupPlacementInput>) {
  return placePopup({ ...BASE, ...overrides })
}

function selection(geometry: FeatureSelectedEvent['feature']['geometry']): FeatureSelectedEvent {
  return {
    layerId: 'stations',
    feature: { type: 'Feature', geometry, properties: {} },
    properties: {},
    coordinates: [-3.7, 40.4],
  }
}

describe('popupAnchor', () => {
  it('points at the point itself, not where the click fell', () => {
    expect(popupAnchor(selection({ type: 'Point', coordinates: [-0.88, 41.65] }))).toEqual([
      -0.88, 41.65,
    ])
  })

  it('uses the click position for lines and polygons', () => {
    const line = selection({
      type: 'LineString',
      coordinates: [
        [0, 0],
        [1, 1],
      ],
    })
    expect(popupAnchor(line)).toEqual([-3.7, 40.4])
  })
})

describe('placePopup', () => {
  describe('vertical side', () => {
    it('goes above the point, centred, with the arrow in the middle', () => {
      expect(place({})).toEqual({
        left: 300,
        top: 188,
        side: 'above',
        arrowX: 100,
        isVisible: true,
        maxHeight: null,
      })
    })

    it('goes below when it does not fit above', () => {
      const placement = place({ anchor: { x: 400, y: 100 } })
      expect(placement.side).toBe('below')
      expect(placement.top).toBe(112)
    })

    it('switches side exactly when the room above runs out', () => {
      // Sitio encima: y - gap - margin. Con y = 120 hay 100 px: cabe justo.
      expect(place({ anchor: { x: 400, y: 120 } }).side).toBe('above')
      expect(place({ anchor: { x: 400, y: 119 } }).side).toBe('below')
    })

    it('picks the side with more room when it fits on neither, limited to that room', () => {
      const tall = { width: 200, height: 500 }
      // Encima quedan 350 - 12 - 8 = 330 px; debajo, 230.
      expect(place({ popup: tall, anchor: { x: 400, y: 350 } })).toMatchObject({
        side: 'above',
        maxHeight: 330,
        top: 8,
      })
      // Encima quedan 230 px; debajo, 600 - 250 - 12 - 8 = 330.
      expect(place({ popup: tall, anchor: { x: 400, y: 250 } })).toMatchObject({
        side: 'below',
        maxHeight: 330,
        top: 262,
      })
    })

    it('has no height limit when it fits whole', () => {
      expect(place({ anchor: { x: 400, y: 100 } }).maxHeight).toBeNull()
    })
  })

  describe('horizontal edges', () => {
    it('shifts inwards near the left edge and moves the arrow to keep pointing', () => {
      const placement = place({ anchor: { x: 50, y: 300 } })
      expect(placement.left).toBe(8)
      expect(placement.arrowX).toBe(42)
    })

    it('shifts inwards near the right edge', () => {
      const placement = place({ anchor: { x: 780, y: 300 } })
      expect(placement.left).toBe(592)
      expect(placement.arrowX).toBe(184)
    })

    it('keeps the arrow off the rounded corners', () => {
      expect(place({ anchor: { x: 2, y: 300 } }).arrowX).toBe(16)
      expect(place({ anchor: { x: 799, y: 300 } }).arrowX).toBe(184)
    })

    it('sticks to the left margin when wider than the map', () => {
      expect(place({ popup: { width: 900, height: 100 } }).left).toBe(8)
    })
  })

  describe('visibility', () => {
    it.each([
      [{ x: 0, y: 0 }, true],
      [{ x: 800, y: 600 }, true],
      [{ x: -1, y: 300 }, false],
      [{ x: 400, y: 601 }, false],
    ])('anchor %o is visible: %s', (anchor, isVisible) => {
      expect(place({ anchor }).isVisible).toBe(isVisible)
    })
  })
})
