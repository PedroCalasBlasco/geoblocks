import { describe, expect, it } from 'vitest'
import { placeKind, resultTarget, splitPlaceLabel, RESULT_PADDING_PX } from './addressSearch'
import type { GeocodeResult } from '@/map/types/geocoding'

const SOL: GeocodeResult = {
  id: 'node/1',
  label: 'Puerta del Sol, Sol, Centro, Madrid',
  coordinates: { lat: 40.4168, lng: -3.7038 },
}

describe('placeKind', () => {
  it.each([
    [{ category: 'place', type: 'city' }, 'city'],
    [{ category: 'place', type: 'hamlet' }, 'village'],
    [{ category: 'boundary', type: 'administrative' }, 'region'],
    [{ category: 'highway', type: 'residential' }, 'street'],
    [{ category: 'amenity', type: 'pharmacy' }, 'poi'],
    [{ category: 'waterway', type: 'river' }, 'water'],
    [{ category: 'railway', type: 'station' }, 'transport'],
  ] as const)('classifies %o as %s', (result, kind) => {
    expect(placeKind(result)).toBe(kind)
  })

  it('prefers the type over the category', () => {
    expect(placeKind({ category: 'building', type: 'house' })).toBe('building')
    expect(placeKind({ category: 'natural', type: 'water' })).toBe('water')
  })

  it('falls back to a generic place', () => {
    expect(placeKind({})).toBe('place')
    expect(placeKind({ category: 'craft', type: 'brewery' })).toBe('place')
  })
})

describe('splitPlaceLabel', () => {
  it('splits at the first comma', () => {
    expect(splitPlaceLabel(SOL.label)).toEqual({
      name: 'Puerta del Sol',
      detail: 'Sol, Centro, Madrid',
    })
  })

  it('keeps a label without commas whole', () => {
    expect(splitPlaceLabel(' Madrid ')).toEqual({ name: 'Madrid', detail: '' })
  })
})

describe('resultTarget', () => {
  it('flies to the point at the given zoom without bounds', () => {
    expect(resultTarget(SOL, 17)).toEqual({ center: SOL.coordinates, zoom: 17 })
  })

  it('frames the bounds with padding, capped at the zoom', () => {
    const bounds = { north: 40.6, south: 40.3, east: -3.5, west: -3.9 }
    expect(resultTarget({ ...SOL, bounds }, 15)).toEqual({
      bounds,
      padding: RESULT_PADDING_PX,
      maxZoom: 15,
    })
  })
})
