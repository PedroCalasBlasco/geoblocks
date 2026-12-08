import { describe, expect, it } from 'vitest'
import type { LayerStyle } from '@/map/types/style'
import {
  DASH_OPTIONS,
  MARKER_CONTROL_SECTIONS,
  STYLE_CONTROL_SECTIONS_BY_GROUP,
  isFieldVisible,
  addDataStop,
  addGradientStop,
  isGradientValue,
  isToggleOn,
  type GradientStop,
  isThemeColor,
  MAX_STOP_ZOOM,
  STYLE_CONTROL_SECTIONS,
  addZoomStop,
  dashOptionIndex,
  getStyleValue,
  initialZoomStops,
  isHexColor,
  isNumberZoomValue,
  isStyleExpression,
  removeStop,
  setStyleValue,
  updateStop,
  type ZoomStop,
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
  const allFields = Object.values(STYLE_CONTROL_SECTIONS_BY_GROUP)
    .flat()
    .flatMap((section) => section.fields)

  it('has unique paths', () => {
    const paths = fields.map((field) => field.path.join('.'))
    expect(new Set(paths).size).toBe(paths.length)
  })

  it('gives every slider bounds and a default inside them', () => {
    for (const field of allFields.filter((f) => f.kind === 'range')) {
      expect(field.min).toBeTypeOf('number')
      expect(field.max).toBeGreaterThan(field.min ?? 0)
      expect(Number(field.fallback)).toBeGreaterThanOrEqual(field.min ?? 0)
      expect(Number(field.fallback)).toBeLessThanOrEqual(field.max ?? 0)
    }
  })
})

describe('isNumberZoomValue', () => {
  it.each([
    [{ zoom: [[6, 2]] }, true],
    [
      {
        zoom: [
          [6, 2],
          [12, 8],
        ],
      },
      true,
    ],
    [{ zoom: [[6, '#fff']] }, false],
    [{ zoom: [] }, false],
    [{ zoom: [[6, 2]], legend: {} }, false],
    [{ property: 'kind', match: {} }, false],
    [3, false],
  ])('%j → %s', (value, expected) => {
    expect(isNumberZoomValue(value)).toBe(expected)
  })
})

describe('initialZoomStops', () => {
  it('starts at the fixed value and doubles it at zoom 12', () => {
    expect(initialZoomStops(5, 1, 20)).toEqual([
      [6, 5],
      [12, 10],
    ])
  })

  it('clamps to the slider bounds', () => {
    expect(initialZoomStops(0.8, 0, 1)).toEqual([
      [6, 0.8],
      [12, 1],
    ])
  })

  it('grows to the middle of the range when the fixed value is 0', () => {
    expect(initialZoomStops(0, 0, 6)).toEqual([
      [6, 0],
      [12, 3],
    ])
  })
})

describe('zoom stop editing', () => {
  const STOPS: ZoomStop[] = [
    [6, 2],
    [9, 6],
    [12, 12],
  ]

  it('changes a value in place', () => {
    expect(updateStop(STOPS, 1, [9, 7])).toEqual([
      [6, 2],
      [9, 7],
      [12, 12],
    ])
  })

  it('keeps the stops sorted when a zoom moves past another', () => {
    expect(updateStop(STOPS, 0, [14, 2])).toEqual([
      [9, 6],
      [12, 12],
      [14, 2],
    ])
  })

  it('ignores a zoom already used by another stop', () => {
    expect(updateStop(STOPS, 0, [9, 2])).toBe(STOPS)
  })

  it('adds a stop after the last one with its value', () => {
    expect(addZoomStop(STOPS).at(-1)).toEqual([14, 12])
  })

  it('caps new stops at the maximum zoom', () => {
    expect(addZoomStop([[MAX_STOP_ZOOM - 1, 3]]).at(-1)).toEqual([MAX_STOP_ZOOM, 3])
    const atMax: ZoomStop[] = [[MAX_STOP_ZOOM, 3]]
    expect(addZoomStop(atMax)).toBe(atMax)
  })

  it('removes a stop but never leaves fewer than two', () => {
    expect(removeStop(STOPS, 1)).toEqual([
      [6, 2],
      [12, 12],
    ])
    const two = STOPS.slice(0, 2)
    expect(removeStop(two, 0)).toBe(two)
  })
})

describe('addDataStop', () => {
  it('repeats the gap between the last two stops and the last value', () => {
    expect(
      addDataStop([
        [10, 'a'],
        [30, 'b'],
      ]).at(-1),
    ).toEqual([50, 'b'])
  })

  it('steps one unit after a single stop', () => {
    expect(addDataStop([[10, 4]]).at(-1)).toEqual([11, 4])
  })
})

describe('isThemeColor', () => {
  it.each([
    ['var(--gb-color-primary)', true],
    ['var(--gb-data-cat-8)', true],
    ['var(--gb-data-seq-550)', true],
    ['var(--gb-alert-rojo)', true],
    ['var(--gb-alert-rojo-text)', true],
    ['var(--gb-alert-morado)', false],
    ['#ffffff', false],
  ])('%s → %s', (value, expected) => {
    expect(isThemeColor(value)).toBe(expected)
  })
})

describe('addGradientStop', () => {
  it('splits the widest gap with the color of its left stop', () => {
    expect(
      addGradientStop([
        [0, 'a'],
        [0.2, 'b'],
        [1, 'c'],
      ]),
    ).toEqual([
      [0, 'a'],
      [0.2, 'b'],
      [0.6, 'b'],
      [1, 'c'],
    ])
  })

  it('leaves a single stop alone', () => {
    const one: GradientStop[] = [[0, 'a']]
    expect(addGradientStop(one)).toBe(one)
  })
})

describe('isGradientValue', () => {
  it.each([
    [[[0, '#fff']], true],
    [[[0, 3]], false],
    [[], false],
    [true, false],
  ])('%j → %s', (value, expected) => {
    expect(isGradientValue(value)).toBe(expected)
  })
})

describe('isToggleOn', () => {
  it.each([
    [{ line: { casing: true } }, true],
    [{ line: { casing: { width: 2 } } }, true],
    [{ line: { casing: false } }, false],
    [{ line: {} }, false],
  ])('%j → %s', (style, expected) => {
    expect(isToggleOn(style as LayerStyle, ['line', 'casing'])).toBe(expected)
  })
})

describe('STYLE_CONTROL_SECTIONS_BY_GROUP', () => {
  it('has controls for the basics, data, lines, polygons and markers groups', () => {
    expect(Object.keys(STYLE_CONTROL_SECTIONS_BY_GROUP).sort()).toEqual([
      'basics',
      'data',
      'lines',
      'markers',
      'polygons',
    ])
  })

  it('gives every list control its options and every toggle a value', () => {
    const sections = Object.values(STYLE_CONTROL_SECTIONS_BY_GROUP).flat()
    for (const section of sections) {
      if (section.toggle) expect(section.toggle.value).toBeDefined()
      for (const field of section.fields.filter((f) => f.kind === 'choice')) {
        expect(field.options?.length).toBeGreaterThan(1)
      }
    }
  })
})

describe('isFieldVisible', () => {
  const SHAPE = MARKER_CONTROL_SECTIONS.flatMap((section) => section.fields).find(
    (field) => field.path.join('.') === 'point.shape',
  )

  it('shows a field without condition always', () => {
    expect(isFieldVisible({}, { path: ['color'], label: 'Color', kind: 'color' })).toBe(true)
  })

  it.each([
    [{ point: { type: 'marker' } }, true],
    [{ point: { type: 'icon' } }, false],
    [{}, false],
  ])('shows the marker shape for %j → %s', (style, expected) => {
    expect(SHAPE && isFieldVisible(style as LayerStyle, SHAPE)).toBe(expected)
  })

  it('shows exactly one stroke width for each point type', () => {
    const widths = MARKER_CONTROL_SECTIONS.flatMap((section) => section.fields).filter(
      (field) => field.path.join('.') === 'point.stroke.width',
    )
    for (const type of ['circle', 'marker', 'icon']) {
      const style: LayerStyle = { point: { type: type as 'circle' } }
      expect(widths.filter((field) => isFieldVisible(style, field))).toHaveLength(1)
    }
  })
})
