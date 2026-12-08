import { describe, expect, it } from 'vitest'
import type { ColorValue, PolygonPatternKind, StyleValue } from '@/map/types/style'
import {
  POLYGON_EXTRUSION_DEFAULTS,
  resolvePolygonExtrusion,
  resolvePolygonPattern,
} from './polygon'
import { resolveLayerStyle } from './resolve'

function upper(value: ColorValue): ColorValue {
  return typeof value === 'string' ? value.toUpperCase() : value
}

function keep(color: string): string {
  return color
}

describe('resolvePolygonPattern', () => {
  it('returns null without pattern', () => {
    expect(resolvePolygonPattern(undefined, '#111111', upper)).toBeNull()
  })

  it('takes the fill color by default', () => {
    expect(resolvePolygonPattern({ kind: 'dots' }, '#111111', upper)).toEqual({
      kind: 'dots',
      color: '#111111',
    })
  })

  it('resolves its own color and keeps a kind by category', () => {
    const kind: StyleValue<PolygonPatternKind> = {
      property: 'tipo',
      match: { inundable: 'diagonal' },
      default: 'none',
    }
    expect(resolvePolygonPattern({ kind, color: '#abc' }, '#111111', upper)).toEqual({
      kind,
      color: '#ABC',
    })
  })

  it('throws with an unknown kind, also inside a category', () => {
    const unknown = 'zigzag' as PolygonPatternKind
    expect(() => resolvePolygonPattern({ kind: unknown }, '#111', upper)).toThrow(/zigzag/)
    expect(() =>
      resolvePolygonPattern(
        { kind: { property: 'x', match: { a: unknown }, default: 'none' } },
        '#111',
        upper,
      ),
    ).toThrow(/zigzag/)
  })

  it('throws when the kind depends on the zoom', () => {
    const kind = { zoom: [[5, 'dots'] as [number, PolygonPatternKind]] }
    expect(() => resolvePolygonPattern({ kind }, '#111', upper)).toThrow(/zoom/)
  })

  it('throws when its color, own or from the fill, depends on the zoom', () => {
    const byZoom = { zoom: [[5, '#000000'] as [number, string]] }
    expect(() => resolvePolygonPattern({ kind: 'grid', color: byZoom }, '#111', upper)).toThrow(
      /zoom/,
    )
    expect(() => resolvePolygonPattern({ kind: 'grid' }, byZoom, upper)).toThrow(/zoom/)
  })
})

describe('resolvePolygonExtrusion', () => {
  it('returns null without extrusion', () => {
    expect(resolvePolygonExtrusion(undefined, '#111111', upper, false)).toBeNull()
  })

  it('fills in the defaults and takes the fill color', () => {
    expect(resolvePolygonExtrusion({ height: 30 }, '#111111', upper, false)).toEqual({
      height: 30,
      base: POLYGON_EXTRUSION_DEFAULTS.base,
      color: '#111111',
      opacity: POLYGON_EXTRUSION_DEFAULTS.opacity,
    })
  })

  it('resolves its own values', () => {
    const height = { property: 'h', interpolate: [[0, 0] as [number, number]] }
    expect(
      resolvePolygonExtrusion({ height, base: 5, color: '#abc', opacity: 0 }, '#1', upper, false),
    ).toEqual({ height, base: 5, color: '#ABC', opacity: 0 })
  })

  it('throws with a pattern', () => {
    expect(() => resolvePolygonExtrusion({ height: 1 }, '#111', upper, true)).toThrow(/pattern/)
  })

  it.each([-0.1, 1.5])('throws with an opacity of %s', (opacity) => {
    expect(() => resolvePolygonExtrusion({ height: 1, opacity }, '#111', upper, false)).toThrow(
      /extrusion\.opacity/,
    )
  })
})

describe('resolveLayerStyle with polygon decorations', () => {
  it('resolves pattern and extrusion with the theme colors', () => {
    const resolved = resolveLayerStyle(
      { color: 'var(--a)', polygon: { pattern: { kind: 'grid' } }, rules: [] },
      (color) => `[${color}]`,
    )
    expect(resolved.base.polygon.pattern).toEqual({ kind: 'grid', color: '[var(--a)]' })
    const extruded = resolveLayerStyle(
      { polygon: { fill: 'var(--b)', extrusion: { height: 10 } } },
      (color) => `[${color}]`,
    )
    expect(extruded.base.polygon.extrusion?.color).toBe('[var(--b)]')
  })

  it('has no decorations by default', () => {
    const { polygon } = resolveLayerStyle(undefined, keep).base
    expect([polygon.pattern, polygon.extrusion]).toEqual([null, null])
  })

  it('marks the style as zoom-dependent when the height uses zoom', () => {
    const height = {
      zoom: [
        [14, 0],
        [16, 40],
      ] as [number, number][],
    }
    expect(resolveLayerStyle({ polygon: { extrusion: { height } } }, keep).usesZoom).toBe(true)
    expect(resolveLayerStyle({ polygon: { pattern: { kind: 'dots' } } }, keep).usesZoom).toBe(false)
  })
})
