import { describe, expect, it } from 'vitest'
import type { LayerStyle } from '@/map/types/style'
import {
  DASH_OPTIONS,
  STYLE_CONTROL_SECTIONS,
  dashOptionIndex,
  getStyleValue,
  isHexColor,
  isStyleExpression,
  setStyleValue,
} from './styleControls'

const FIXED: LayerStyle = {
  color: 'var(--gb-data-cat-2)',
  point: { radius: 7, stroke: { color: '#ffffff', width: 1.5 } },
  line: { width: 3 },
}

describe('getStyleValue', () => {
  it.each([
    [['color'], 'var(--gb-data-cat-2)'],
    [['point', 'radius'], 7],
    [['point', 'stroke', 'width'], 1.5],
    [['polygon', 'fill'], undefined],
    [['line', 'width', 'deeper'], undefined],
  ])('reads %j', (path, expected) => {
    expect(getStyleValue(FIXED, path)).toEqual(expected)
  })
})

describe('setStyleValue', () => {
  it('writes a nested value without mutating the original', () => {
    const before = structuredClone(FIXED)
    const next = setStyleValue(FIXED, ['point', 'stroke', 'width'], 3)
    expect(next.point?.stroke).toEqual({ color: '#ffffff', width: 3 })
    expect(next.line).toBe(FIXED.line)
    expect(FIXED).toEqual(before)
  })

  it('creates the missing objects along the path', () => {
    expect(setStyleValue({}, ['polygon', 'stroke', 'dash'], [4, 2])).toEqual({
      polygon: { stroke: { dash: [4, 2] } },
    })
  })

  it('removes the property and prunes the objects left empty', () => {
    const next = setStyleValue({ line: { width: 3 }, color: 'red' }, ['line', 'width'], undefined)
    expect(next).toEqual({ color: 'red' })
    expect(setStyleValue({ line: { width: 3 } }, ['line', 'width'], undefined)).toEqual({})
  })
})

describe('isStyleExpression', () => {
  it.each([
    [{ zoom: [[5, 1]] }, true],
    [{ property: 'kind', match: {}, default: '#000' }, true],
    ['#ff0000', false],
    [3, false],
    [[4, 2], false],
    [undefined, false],
  ])('%j → %s', (value, expected) => {
    expect(isStyleExpression(value)).toBe(expected)
  })
})

describe('isHexColor', () => {
  it.each([
    ['#1a2B3c', true],
    ['#fff', false],
    ['var(--gb-data-cat-1)', false],
    [42, false],
  ])('%j → %s', (value, expected) => {
    expect(isHexColor(value)).toBe(expected)
  })
})

describe('dashOptionIndex', () => {
  it('maps a missing dash to the solid option and known patterns to theirs', () => {
    expect(DASH_OPTIONS[dashOptionIndex(undefined)]?.label).toBe('Continua')
    expect(DASH_OPTIONS[dashOptionIndex([4, 2])]?.value).toEqual([4, 2])
  })

  it('returns -1 for a pattern outside the list', () => {
    expect(dashOptionIndex([9, 9])).toBe(-1)
  })
})

describe('STYLE_CONTROL_SECTIONS', () => {
  const fields = STYLE_CONTROL_SECTIONS.flatMap((section) => section.fields)

  it('has unique paths', () => {
    const paths = fields.map((field) => field.path.join('.'))
    expect(new Set(paths).size).toBe(paths.length)
  })

  it('gives every slider bounds and a default inside them', () => {
    for (const field of fields.filter((f) => f.kind === 'range')) {
      expect(field.min).toBeTypeOf('number')
      expect(field.max).toBeGreaterThan(field.min ?? 0)
      expect(Number(field.fallback)).toBeGreaterThanOrEqual(field.min ?? 0)
      expect(Number(field.fallback)).toBeLessThanOrEqual(field.max ?? 0)
    }
  })
})
