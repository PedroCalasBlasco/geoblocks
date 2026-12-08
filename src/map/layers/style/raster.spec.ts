import { describe, expect, it } from 'vitest'
import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec'
import type { StyleSpecification } from 'maplibre-gl'
import type { RasterStyle } from '@/map/types/style'
import {
  NEUTRAL_RASTER,
  adjustRasterColor,
  changesRasterColor,
  maplibreRasterPaint,
  rasterColorMatrix,
  resolveRasterStyle,
  type ResolvedRaster,
} from './raster'

type Rgb = [number, number, number]

/**
 * El shader ráster de MapLibre, copiado de `raster.fragment.glsl` (y sus
 * uniformes, de `raster_program.ts`): la referencia con la que se compara la
 * matriz de Leaflet.
 */
function maplibreShader(color: Rgb, raster: ResolvedRaster): Rgb {
  const angle = (raster.hueRotate * Math.PI) / 180
  const s = Math.sin(angle)
  const c = Math.cos(angle)
  const w = [(2 * c + 1) / 3, (-Math.sqrt(3) * s - c + 1) / 3, (Math.sqrt(3) * s - c + 1) / 3]
  const saturation =
    raster.saturation > 0 ? 1 - 1 / (1.001 - raster.saturation) : -raster.saturation
  const contrast = raster.contrast > 0 ? 1 / (1 - raster.contrast) : 1 + raster.contrast
  const [r, g, b] = color
  const dot = (x: number, y: number, z: number): number => r * x + g * y + b * z
  let rgb: Rgb = [dot(w[0]!, w[1]!, w[2]!), dot(w[2]!, w[0]!, w[1]!), dot(w[1]!, w[2]!, w[0]!)]
  const average = (r + g + b) / 3
  rgb = rgb.map((v) => v + (average - v) * saturation) as Rgb
  rgb = rgb.map((v) => (v - 0.5) * contrast + 0.5) as Rgb
  rgb = rgb.map(
    (v) => raster.brightnessMin + (raster.brightnessMax - raster.brightnessMin) * v,
  ) as Rgb
  return rgb.map((v) => Math.min(1, Math.max(0, v))) as Rgb
}

/** Lo que hace `feColorMatrix` con un color sin premultiplicar (y opaco). */
function applyMatrix(color: Rgb, matrix: number[]): Rgb {
  const [r, g, b] = color
  return [0, 1, 2].map((row) => {
    const [m0, m1, m2, m3, m4] = matrix.slice(row * 5, row * 5 + 5) as number[]
    return Math.min(1, Math.max(0, m0! * r + m1! * g + m2! * b + m3! + m4!))
  }) as Rgb
}

const COLORS: Rgb[] = [
  [0, 0, 0],
  [1, 1, 1],
  [0.5, 0.5, 0.5],
  [0.9, 0.2, 0.1],
  [0.1, 0.6, 0.3],
  [0.2, 0.3, 0.95],
]

describe('resolveRasterStyle', () => {
  it('has no adjustments without a raster style', () => {
    expect(resolveRasterStyle(undefined)).toEqual(NEUTRAL_RASTER)
    expect(resolveRasterStyle({ color: 'red' })).toEqual(NEUTRAL_RASTER)
  })

  it('fills in the defaults', () => {
    expect(resolveRasterStyle({ raster: { contrast: 0.3 } })).toEqual({
      ...NEUTRAL_RASTER,
      contrast: 0.3,
    })
  })

  it.each([
    [0.4, 0.4, 1],
    [-0.4, 0, 0.6],
    [1, 1, 1],
    [-1, 0, 0],
  ])('maps brightness %s to the range %s..%s', (brightness, min, max) => {
    const resolved = resolveRasterStyle({ raster: { brightness } })
    expect(resolved.brightnessMin).toBeCloseTo(min)
    expect(resolved.brightnessMax).toBeCloseTo(max)
  })

  it.each<[RasterStyle, RegExp]>([
    [{ brightness: 1.5 }, /raster\.brightness .*-1 y 1/],
    [{ contrast: -2 }, /raster\.contrast/],
    [{ saturation: Number.NaN }, /raster\.saturation/],
    [{ hueRotate: Number.POSITIVE_INFINITY }, /raster\.hueRotate/],
    [{ resampling: 'cubic' as never }, /raster\.resampling .*'linear' o 'nearest'/],
  ])('rejects %o', (raster, message) => {
    expect(() => resolveRasterStyle({ raster })).toThrow(message)
  })
})

describe('changesRasterColor', () => {
  it('is false without adjustments, also when only resampling changes', () => {
    expect(changesRasterColor(NEUTRAL_RASTER)).toBe(false)
    expect(changesRasterColor(resolveRasterStyle({ raster: { resampling: 'nearest' } }))).toBe(
      false,
    )
  })

  it.each<RasterStyle>([
    { brightness: 0.1 },
    { brightness: -0.1 },
    { contrast: 0.1 },
    { saturation: -0.1 },
    { hueRotate: 90 },
  ])('is true with %o', (raster) => {
    expect(changesRasterColor(resolveRasterStyle({ raster }))).toBe(true)
  })
})

describe('maplibreRasterPaint', () => {
  it('translates every adjustment to a valid MapLibre raster layer', () => {
    const paint = maplibreRasterPaint(
      resolveRasterStyle({
        raster: {
          brightness: 0.2,
          contrast: -0.3,
          saturation: 0.5,
          hueRotate: 45,
          resampling: 'nearest',
        },
      }),
    )
    expect(paint).toEqual({
      'raster-brightness-min': 0.2,
      'raster-brightness-max': 1,
      'raster-contrast': -0.3,
      'raster-saturation': 0.5,
      'raster-hue-rotate': 45,
      'raster-resampling': 'nearest',
    })
    const style = {
      version: 8,
      sources: { image: { type: 'raster', tiles: ['https://example.com/{z}/{x}/{y}.png'] } },
      layers: [{ id: 'image', type: 'raster', source: 'image', paint }],
    } as unknown as StyleSpecification
    expect(validateStyleMin(style)).toEqual([])
  })
})

describe('rasterColorMatrix', () => {
  it('is the identity without adjustments', () => {
    expect(rasterColorMatrix(NEUTRAL_RASTER).map((value) => Math.round(value * 1e9) / 1e9)).toEqual(
      [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0],
    )
  })

  it.each<RasterStyle>([
    { brightness: 0.3 },
    { brightness: -0.6 },
    { contrast: 0.5 },
    { contrast: -0.7 },
    { saturation: 0.6 },
    { saturation: -1 },
    { hueRotate: 120 },
    { hueRotate: -35 },
    { brightness: 0.1, contrast: 0.4, saturation: -0.5, hueRotate: 200 },
    { brightness: -0.2, contrast: -0.3, saturation: 0.9, hueRotate: 15 },
  ])('gives the same color as the MapLibre shader with %o', (raster) => {
    const resolved = resolveRasterStyle({ raster })
    const matrix = rasterColorMatrix(resolved)
    for (const color of COLORS) {
      const expected = maplibreShader(color, resolved)
      applyMatrix(color, matrix).forEach((channel, index) => {
        expect(channel).toBeCloseTo(expected[index]!, 6)
      })
    }
  })

  it('stays finite with the maximum contrast and gives the same 8-bit color', () => {
    const resolved = resolveRasterStyle({ raster: { contrast: 1 } })
    const matrix = rasterColorMatrix(resolved)
    expect(matrix.every(Number.isFinite)).toBe(true)
    for (const color of COLORS.filter(([r, g, b]) => r !== 0.5 || g !== 0.5 || b !== 0.5)) {
      const expected = maplibreShader(color, resolved).map((v) => Math.round(v * 255))
      expect(applyMatrix(color, matrix).map((v) => Math.round(v * 255))).toEqual(expected)
    }
  })

  it('keeps the alpha channel untouched', () => {
    const matrix = rasterColorMatrix(
      resolveRasterStyle({ raster: { contrast: 0.5, hueRotate: 90 } }),
    )
    expect(matrix.slice(15)).toEqual([0, 0, 0, 1, 0])
  })
})

describe('adjustRasterColor', () => {
  it('leaves the color as it is without adjustments', () => {
    expect(adjustRasterColor([12, 200, 99], NEUTRAL_RASTER)).toEqual([12, 200, 99])
  })

  it.each<RasterStyle>([
    { saturation: -1 },
    { brightness: 0.3, contrast: -0.2 },
    { hueRotate: 180, saturation: 0.4 },
  ])('gives the 8-bit color of the MapLibre shader with %o', (raster) => {
    const resolved = resolveRasterStyle({ raster })
    for (const color of COLORS) {
      const bytes = color.map((channel) => Math.round(channel * 255)) as Rgb
      const expected = maplibreShader(bytes.map((channel) => channel / 255) as Rgb, resolved).map(
        (channel) => Math.round(channel * 255),
      )
      expect(adjustRasterColor(bytes, resolved)).toEqual(expected)
    }
  })
})
