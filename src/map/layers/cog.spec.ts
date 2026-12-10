import { describe, expect, it } from 'vitest'
import type { COGColorScale } from '@/map/types/layers'
import {
  RASTER_RAMPS,
  colorScaleClasses,
  createColorScale,
  hexToRgb,
  interpolateColorScale,
  rgbToHex,
} from './cog'

describe('createColorScale', () => {
  describe('continuous ramp', () => {
    const scale: COGColorScale = { min: 0, max: 100, colors: ['#000000', '#ffffff'] }

    it.each([
      [0, [0, 0, 0, 255]],
      [50, [128, 128, 128, 255]],
      [100, [255, 255, 255, 255]],
    ])('colors %s as %o', (value, expected) => {
      expect(createColorScale(scale)(value)).toEqual(expected)
    })

    it('clamps values outside min..max to the ends of the ramp', () => {
      const colorOf = createColorScale(scale)
      expect(colorOf(-50)).toEqual([0, 0, 0, 255])
      expect(colorOf(500)).toEqual([255, 255, 255, 255])
    })

    it('goes through every stop of a longer ramp', () => {
      const colorOf = createColorScale({
        min: 0,
        max: 2,
        colors: ['#ff0000', '#00ff00', '#0000ff'],
      })
      expect(colorOf(1)).toEqual([0, 255, 0, 255])
    })

    it('falls back to black to white without enough colors', () => {
      expect(createColorScale({ min: 0, max: 1, colors: ['#ff0000'] })(1)).toEqual([
        255, 255, 255, 255,
      ])
    })
  })

  describe('named ramps', () => {
    it.each(Object.keys(RASTER_RAMPS) as (keyof typeof RASTER_RAMPS)[])(
      'starts and ends the %s ramp on its first and last color',
      (name) => {
        const ramp = RASTER_RAMPS[name]
        const colorOf = createColorScale({ min: 0, max: 1, colors: name })
        expect(rgbToHex(colorOf(0))).toBe(ramp[0])
        expect(rgbToHex(colorOf(1))).toBe(ramp[ramp.length - 1])
      },
    )

    it('takes seq from the light theme sequential tokens', () => {
      expect(RASTER_RAMPS.seq[0]).toBe('#cde2fb')
      expect(RASTER_RAMPS.seq[RASTER_RAMPS.seq.length - 1]).toBe('#0d366b')
    })
  })

  describe('classes', () => {
    it('gives each interval its own color, with each break opening its class', () => {
      const colorOf = createColorScale({
        min: 0,
        max: 100,
        colors: ['#ff0000', '#00ff00', '#0000ff'],
        breaks: [10, 50],
      })
      expect(rgbToHex(colorOf(-5))).toBe('#ff0000')
      expect(rgbToHex(colorOf(9.99))).toBe('#ff0000')
      expect(rgbToHex(colorOf(10))).toBe('#00ff00')
      expect(rgbToHex(colorOf(49.9))).toBe('#00ff00')
      expect(rgbToHex(colorOf(50))).toBe('#0000ff')
      expect(rgbToHex(colorOf(1000))).toBe('#0000ff')
    })

    it('spreads a named ramp from the first to the last class', () => {
      const classes = colorScaleClasses({
        min: 0,
        max: 1,
        colors: 'seq',
        breaks: [0.25, 0.5, 0.75],
      })
      expect(classes).toHaveLength(4)
      expect(classes[0]).toBe(RASTER_RAMPS.seq[0])
      expect(classes[3]).toBe(RASTER_RAMPS.seq[RASTER_RAMPS.seq.length - 1])
    })

    it('spreads the default ramp when there are no colors', () => {
      expect(colorScaleClasses({ min: 0, max: 1, breaks: [0.5] })).toEqual(['#000000', '#ffffff'])
    })

    it('has no classes without breaks', () => {
      expect(colorScaleClasses({ min: 0, max: 1 })).toEqual([])
    })
  })

  describe('validation', () => {
    it.each<[COGColorScale, RegExp]>([
      [{ min: 10, max: 10 }, /min .*menor que max/],
      [{ min: 0, max: 1, colors: 'arcoiris' as never }, /no hay una rampa 'arcoiris'/],
      [{ min: 0, max: 1, colors: ['red', '#ffffff'] }, /'red' no es un color #rrggbb/],
      [{ min: 0, max: 1, breaks: [] }, /breaks .*de menor a mayor/],
      [{ min: 0, max: 1, breaks: [0.5, 0.2] }, /breaks .*de menor a mayor/],
      [{ min: 0, max: 1, breaks: [0.5, 0.5] }, /breaks .*de menor a mayor/],
      [{ min: 0, max: 1, breaks: [Number.NaN] }, /breaks .*de menor a mayor/],
      [
        { min: 0, max: 1, colors: ['#000000', '#ffffff'], breaks: [0.2, 0.6] },
        /con 2 umbrales hacen falta 3 colores/,
      ],
    ])('rejects %o', (scale, message) => {
      expect(() => createColorScale(scale)).toThrow(message)
    })
  })
})

describe('interpolateColorScale', () => {
  it('colors a single value like createColorScale', () => {
    const scale: COGColorScale = { min: 0, max: 10, colors: 'temperatura' }
    expect(interpolateColorScale(3, scale)).toEqual(createColorScale(scale)(3))
  })
})

describe('hexToRgb and rgbToHex', () => {
  it.each(['#000000', '#ffffff', '#3987e5', '#0e61bb'])('round-trips %s', (hex) => {
    expect(rgbToHex(hexToRgb(hex))).toBe(hex)
  })
})
