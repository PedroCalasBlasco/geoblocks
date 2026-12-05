import { describe, expect, it } from 'vitest'
import { formatCoordinates, parseCoordinate, parseCoordinates } from './coordinates'

const NBSP = ' '

/** Quita los espacios duros para que las expectativas se lean mejor. */
function plain(text: string): string {
  return text.replaceAll(NBSP, ' ')
}

describe('parseCoordinates', () => {
  describe('decimal', () => {
    it.each([
      ['40.4168, -3.7038'],
      ['40.4168,-3.7038'],
      ['40,4168, -3,7038'],
      ['40,4168 -3,7038'],
      ['40.4168 -3.7038'],
      ['40.4168;-3.7038'],
      ['  40.4168 ,  -3.7038  '],
    ])('reads %s', (text) => {
      const result = parseCoordinates(text)
      expect(result.ok).toBe(true)
      if (!result.ok) return
      expect(result.value.lat).toBeCloseTo(40.4168, 9)
      expect(result.value.lng).toBeCloseTo(-3.7038, 9)
    })

    it('reads integers', () => {
      expect(parseCoordinates('40, -3')).toEqual({ ok: true, value: { lat: 40, lng: -3 } })
    })

    it('swaps the values with order lng-lat', () => {
      expect(parseCoordinates('-3.7, 40.4', 'lng-lat')).toEqual({
        ok: true,
        value: { lat: 40.4, lng: -3.7 },
      })
    })
  })

  describe('degrees, minutes and seconds', () => {
    const expected = { lat: 40 + 25 / 60 + 0.5 / 3600, lng: -(3 + 42 / 60 + 13.7 / 3600) }

    it.each([
      [`40°25'0.5"N 3°42'13.7"O`],
      [`40°25'0.5"N 3°42'13.7"W`],
      [`40º25′0,5″N, 3º42′13,7″W`],
      [`40° 25' 0.5'' N, 3° 42' 13.7'' W`],
      [`N 40 25 0.5, W 3 42 13.7`],
      [`3°42'13.7"W 40°25'0.5"N`],
      [`40°25'0.5" -3°42'13.7"`],
      [`40 25 0.5 n 3 42 13.7 o`],
    ])('reads %s', (text) => {
      const result = parseCoordinates(text)
      expect(result.ok).toBe(true)
      if (!result.ok) return
      expect(result.value.lat).toBeCloseTo(expected.lat, 9)
      expect(result.value.lng).toBeCloseTo(expected.lng, 9)
    })

    it('reads decimal degrees with hemispheres', () => {
      expect(parseCoordinates('40.5 S, 3.25 E')).toEqual({
        ok: true,
        value: { lat: -40.5, lng: 3.25 },
      })
    })

    it('uses the hemispheres over the order', () => {
      expect(parseCoordinates('3 E, 40 N', 'lat-lng')).toEqual({
        ok: true,
        value: { lat: 40, lng: 3 },
      })
    })
  })

  describe('errors', () => {
    it.each([[''], ['   ']])('reports an empty text (%j)', (text) => {
      expect(parseCoordinates(text)).toEqual({ ok: false, error: 'empty' })
    })

    it.each([
      ['40.4168'],
      ['40.4168, -3.7038, 12'],
      ['abc, def'],
      ['40.4168 x -3.7038'],
      ['40 N, 3 S'],
      ['40 E, 3 O'],
      ['40 N, -3'],
      ['-40 N, 3 E'],
      [`40°61'0"N 3°0'0"E`],
      [`40°25'61"N 3°0'0"E`],
      [`40.5°25'N 3°0'E`],
    ])('rejects %j as a format error', (text) => {
      expect(parseCoordinates(text)).toEqual({ ok: false, error: 'format' })
    })

    it('reports a latitude out of range', () => {
      expect(parseCoordinates('90.5, 10')).toEqual({ ok: false, error: 'latitude-range' })
    })

    it('reports a longitude out of range', () => {
      expect(parseCoordinates('10, -180.5')).toEqual({ ok: false, error: 'longitude-range' })
    })

    it('accepts the exact limits', () => {
      expect(parseCoordinates('90, 180')).toEqual({ ok: true, value: { lat: 90, lng: 180 } })
      expect(parseCoordinates('-90, -180')).toEqual({ ok: true, value: { lat: -90, lng: -180 } })
    })
  })
})

describe('parseCoordinate', () => {
  const SOUTH_30_20 = -(30 + 20 / 60)

  describe('the four forms, for both axes', () => {
    it.each([
      ['-40.4', 'latitude', -40.4],
      ['-40,4', 'latitude', -40.4],
      ['40.4S', 'latitude', -40.4],
      ['40,4 s', 'latitude', -40.4],
      ['S 40.4', 'latitude', -40.4],
      ['40.4N', 'latitude', 40.4],
      ["-30°20'", 'latitude', SOUTH_30_20],
      ["-30º20'", 'latitude', SOUTH_30_20],
      ["30°20'S", 'latitude', SOUTH_30_20],
      ["30º 20' S", 'latitude', SOUTH_30_20],
      ['-3.7', 'longitude', -3.7],
      ['3.7W', 'longitude', -3.7],
      ['3,7 O', 'longitude', -3.7],
      ['3.7E', 'longitude', 3.7],
      ["-30°20'", 'longitude', SOUTH_30_20],
      ["30°20'W", 'longitude', SOUTH_30_20],
      ["30º20'O", 'longitude', SOUTH_30_20],
    ] as const)('reads %s as a %s', (text, axis, expected) => {
      const result = parseCoordinate(text, axis)
      expect(result.ok).toBe(true)
      if (result.ok) expect(result.value).toBeCloseTo(expected, 9)
    })

    it('reads degrees, minutes and seconds', () => {
      const result = parseCoordinate(`40°25'0.5"N`, 'latitude')
      expect(result.ok && result.value).toBeCloseTo(40.4168, 4)
    })
  })

  describe('errors', () => {
    it('reports an empty text', () => {
      expect(parseCoordinate('  ', 'latitude')).toEqual({ ok: false, error: 'empty' })
    })

    it.each([['abc'], ['40.4SN'], ['-40.4S'], ['40, 3'], ['40 3'], ["30°60'"]])(
      'rejects %s',
      (text) => {
        expect(parseCoordinate(text, 'latitude')).toEqual({ ok: false, error: 'format' })
      },
    )

    it('rejects the hemisphere of the other axis', () => {
      expect(parseCoordinate('40.4E', 'latitude')).toEqual({ ok: false, error: 'hemisphere' })
      expect(parseCoordinate('3.7N', 'longitude')).toEqual({ ok: false, error: 'hemisphere' })
    })

    it('checks the range of each axis, limits included', () => {
      expect(parseCoordinate('90', 'latitude')).toEqual({ ok: true, value: 90 })
      expect(parseCoordinate('90.1S', 'latitude')).toEqual({ ok: false, error: 'range' })
      expect(parseCoordinate('-180', 'longitude')).toEqual({ ok: true, value: -180 })
      expect(parseCoordinate('180.1', 'longitude')).toEqual({ ok: false, error: 'range' })
    })
  })
})

describe('formatCoordinates', () => {
  const madrid = { lat: 40.4168, lng: -3.7038 }

  it('defaults to decimal degrees with Spanish hemispheres and 5 decimals', () => {
    const { lat, lng } = formatCoordinates(madrid)
    expect(plain(lat)).toBe('40,41680° N')
    expect(plain(lng)).toBe('3,70380° O')
  })

  it('writes signed decimals', () => {
    expect(formatCoordinates(madrid, { format: 'signed', precision: 4 })).toEqual({
      lat: '40,4168',
      lng: '-3,7038',
    })
  })

  it('writes degrees, minutes and seconds', () => {
    const { lat, lng } = formatCoordinates(madrid, { format: 'dms' })
    expect(plain(lat)).toBe('40° 25′ 0,5″ N')
    expect(plain(lng)).toBe('3° 42′ 13,7″ O')
  })

  it('carries a rounded 60″ up to the next minute and degree', () => {
    const { lat } = formatCoordinates({ lat: 40.99999, lng: 0 }, { format: 'dms' })
    expect(plain(lat)).toBe('41° 0′ 0,0″ N')
  })

  it('follows the locale and the hemisphere labels', () => {
    const { lat, lng } = formatCoordinates(
      { lat: -33.5, lng: -70.25 },
      { locale: 'en-GB', hemispheres: { north: 'N', south: 'S', east: 'E', west: 'W' } },
    )
    expect(plain(lat)).toBe('33.50000° S')
    expect(plain(lng)).toBe('70.25000° W')
  })

  it('round-trips through parseCoordinates', () => {
    const { lat, lng } = formatCoordinates(madrid, { format: 'dms', precision: 3 })
    const result = parseCoordinates(`${lat} ${lng}`)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.value.lat).toBeCloseTo(madrid.lat, 6)
    expect(result.value.lng).toBeCloseTo(madrid.lng, 6)
  })
})
