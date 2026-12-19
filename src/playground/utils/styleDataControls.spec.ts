import { describe, expect, it } from 'vitest'
import type { StyleControlField } from '../types'
import { STYLE_CONTROL_SECTIONS_BY_GROUP, getStyleValue } from './styleControls'
import { STYLE_PRESETS } from './stylePresets'
import {
  MAX_CATEGORIES,
  changeDataProperty,
  clusterProperties,
  donutAsMatch,
  initialDonut,
  matchAsDonut,
  nextAggregateName,
  vectorFieldProperties,
  isMatchValue,
  modesFor,
  nextCategoryValue,
  numberRamp,
  quantileBreaks,
  removeCategory,
  representativeValue,
  roundNice,
  setCategoryValue,
  summarizeProperties,
  supportsMode,
  switchValueMode,
  valueModeOf,
  type MatchValue,
} from './styleDataControls'

const COLOR: StyleControlField = { path: ['point', 'color'], label: 'Color', kind: 'color' }
const RADIUS: StyleControlField = {
  path: ['point', 'radius'],
  label: 'Radio',
  kind: 'range',
  min: 1,
  max: 20,
  step: 0.5,
  fallback: 5,
}

const PROPERTIES = summarizeProperties([
  { properties: { kind: 'embalse', flow: 10, name: 'A' } },
  { properties: { kind: 'aforo', flow: 100, name: 'B' } },
  { properties: { kind: 'aforo', name: 'C' } },
  { properties: { kind: 'pluviometro', flow: 1000, name: 'D' } },
  { properties: null },
])

function property(name: string) {
  const found = PROPERTIES.find((p) => p.name === name)
  if (!found) throw new Error(name)
  return found
}

describe('summarizeProperties', () => {
  it('lists each property with its type, categories and sorted values', () => {
    expect(property('kind')).toEqual({
      name: 'kind',
      isNumeric: false,
      categories: ['aforo', 'embalse', 'pluviometro'],
      values: [],
    })
    expect(property('flow')).toEqual({
      name: 'flow',
      isNumeric: true,
      categories: ['10', '100', '1000'],
      values: [10, 100, 1000],
    })
  })

  it('drops the categories when there are too many for a match', () => {
    const many = summarizeProperties(
      Array.from({ length: MAX_CATEGORIES + 1 }, (_, i) => ({ properties: { id: `s${i}` } })),
    )
    expect(many[0]?.categories).toBeNull()
  })
})

describe('supportsMode and modesFor', () => {
  it('needs categories for match and numbers for steps and interpolate', () => {
    expect(supportsMode(property('kind'), 'match')).toBe(true)
    expect(supportsMode(property('kind'), 'steps')).toBe(false)
    expect(supportsMode(property('flow'), 'interpolate')).toBe(true)
  })

  it('offers zoom only for numbers', () => {
    expect(modesFor(RADIUS)).toContain('zoom')
    expect(modesFor(COLOR)).not.toContain('zoom')
  })
})

describe('valueModeOf', () => {
  it.each([
    [undefined, COLOR, 'fixed'],
    ['#ff0000', COLOR, 'fixed'],
    [{ zoom: [[6, 2]] }, RADIUS, 'zoom'],
    [{ property: 'kind', match: { a: '#fff' }, default: '#000' }, COLOR, 'match'],
    [{ property: 'flow', steps: [[10, 4]], default: 2 }, RADIUS, 'steps'],
    [{ property: 'flow', interpolate: [[0, '#000']] }, COLOR, 'interpolate'],
    [{ zoom: [[6, '#fff']] }, COLOR, null],
    [{ property: 'kind', match: { a: 4 }, default: 2 }, COLOR, null],
    [3, COLOR, null],
  ])('%j as %s → %s', (value, field, expected) => {
    expect(valueModeOf(value, field as StyleControlField)).toBe(expected)
  })
})

describe('representativeValue', () => {
  it.each([
    [7, 7],
    [{ zoom: [[6, 2]] }, 2],
    [{ property: 'flow', steps: [[10, 4]], default: 3 }, 3],
    [{ property: 'flow', interpolate: [[0, 6]] }, 6],
    [undefined, undefined],
  ])('%j → %j', (value, expected) => {
    expect(representativeValue(value, RADIUS)).toBe(expected)
  })
})

describe('switchValueMode', () => {
  it('goes back to a fixed value from the default of a data mode', () => {
    const match = { property: 'kind', match: { aforo: '#111111' }, default: '#222222' }
    expect(switchValueMode('fixed', match, COLOR, PROPERTIES)).toBe('#222222')
  })

  it('builds zoom stops from the fixed value', () => {
    expect(switchValueMode('zoom', 4, RADIUS, PROPERTIES)).toEqual({
      zoom: [
        [6, 4],
        [12, 8],
      ],
    })
  })

  it('colors each category of the first categorical property with the palette', () => {
    expect(switchValueMode('match', undefined, COLOR, PROPERTIES)).toEqual({
      property: 'kind',
      match: {
        aforo: 'var(--gb-data-cat-1)',
        embalse: 'var(--gb-data-cat-2)',
        pluviometro: 'var(--gb-data-cat-3)',
      },
      default: '#9ca3af',
    })
  })

  it('splits a numeric property in classes along the sequential ramp', () => {
    const steps = switchValueMode('steps', undefined, COLOR, PROPERTIES)
    expect(steps).toEqual({
      property: 'flow',
      steps: [
        [10, 'var(--gb-data-seq-400)'],
        [100, 'var(--gb-data-seq-550)'],
        [1000, 'var(--gb-data-seq-700)'],
      ],
      default: 'var(--gb-data-seq-250)',
    })
  })

  it('ramps numbers between the data extremes', () => {
    expect(switchValueMode('interpolate', 5, RADIUS, PROPERTIES)).toEqual({
      property: 'flow',
      interpolate: [
        [10, 4],
        [1000, 15.5],
      ],
    })
  })

  it('keeps the property and its legend when it suits the new mode', () => {
    const legend = { title: 'Caudal', unit: 'm³/s' }
    const steps = { property: 'flow', steps: [[10, 4]], default: 2, legend }
    expect(switchValueMode('interpolate', steps, RADIUS, PROPERTIES)).toMatchObject({
      property: 'flow',
      legend,
    })
  })

  it('drops the legend when the property changes', () => {
    const steps = { property: 'flow', steps: [[10, 4]], default: 2, legend: { title: 'Caudal' } }
    const match = switchValueMode('match', steps, RADIUS, PROPERTIES)
    expect(match).toMatchObject({ property: 'flow' })
    const byKind = changeDataProperty(match, 'kind', RADIUS, PROPERTIES)
    expect(byKind).toMatchObject({ property: 'kind' })
    expect(byKind).not.toHaveProperty('legend')
  })

  it('leaves the value as it is when no property suits the mode', () => {
    expect(switchValueMode('steps', 4, RADIUS, [property('kind')])).toBe(4)
  })
})

describe('changeDataProperty', () => {
  it('ignores a property that does not suit the mode', () => {
    const steps = { property: 'flow', steps: [[10, 4]], default: 2 }
    expect(changeDataProperty(steps, 'kind', RADIUS, PROPERTIES)).toBe(steps)
  })
})

describe('quantileBreaks', () => {
  it('cuts at the 20/40/60/80 % quantiles, rounded', () => {
    expect(quantileBreaks([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])).toEqual([3, 5, 7, 9])
  })

  it('drops repeated cuts and always returns at least one', () => {
    expect(quantileBreaks([5, 5, 5])).toEqual([5])
    expect(quantileBreaks([])).toEqual([0])
  })
})

describe('roundNice', () => {
  it.each([
    [0, 0],
    [123.4, 120],
    [0.01234, 0.012],
    [-47, -47],
  ])('%d → %d', (value, expected) => {
    expect(roundNice(value)).toBe(expected)
  })
})

describe('numberRamp', () => {
  it('spreads values from 15 % to 75 % of the slider, on its step', () => {
    expect(numberRamp(RADIUS, 3)).toEqual([4, 9.5, 15.5])
    expect(numberRamp(RADIUS, 1)).toEqual([4])
  })
})

describe('category editing', () => {
  const MATCH: MatchValue = {
    property: 'kind',
    match: { aforo: 'var(--gb-data-cat-1)' },
    default: '#9ca3af',
  }

  it('sets and removes a category without mutating the value', () => {
    const added = setCategoryValue(MATCH, 'embalse', '#123456')
    expect(added.match).toEqual({ aforo: 'var(--gb-data-cat-1)', embalse: '#123456' })
    expect(removeCategory(added, 'aforo').match).toEqual({ embalse: '#123456' })
    expect(MATCH.match).toEqual({ aforo: 'var(--gb-data-cat-1)' })
    expect(isMatchValue(added, COLOR)).toBe(true)
  })

  it('picks the first palette color not in use for a new category', () => {
    expect(nextCategoryValue(MATCH, COLOR)).toBe('var(--gb-data-cat-2)')
  })

  it('repeats the last number for a new numeric category', () => {
    expect(nextCategoryValue({ property: 'kind', match: { a: 3, b: 7 }, default: 1 }, RADIUS)).toBe(
      7,
    )
  })
})

describe('presets with controls', () => {
  const cases = STYLE_PRESETS.flatMap((preset) => {
    const sections = STYLE_CONTROL_SECTIONS_BY_GROUP[preset.group]
    return sections ? [[preset.id, preset, sections] as const] : []
  })

  it.each(cases)(
    'edits every value of %s without falling back to the JSON',
    (_id, preset, sections) => {
      for (const field of sections.flatMap((section) => section.fields)) {
        if (!['color', 'range', 'choice'].includes(field.kind)) continue
        expect(
          valueModeOf(getStyleValue(preset.style, field.path), field),
          field.path.join('.'),
        ).not.toBe(null)
      }
    },
  )
})

describe('list (choice) fields', () => {
  const KIND: StyleControlField = {
    path: ['polygon', 'pattern', 'kind'],
    label: 'Tipo',
    kind: 'choice',
    options: [
      { label: 'Ninguna', value: 'none' },
      { label: 'Puntos', value: 'dots' },
      { label: 'Cuadrícula', value: 'grid' },
    ],
  }

  it('accepts only its options and is never interpolated', () => {
    expect(valueModeOf('dots', KIND)).toBe('fixed')
    expect(valueModeOf('stripes', KIND)).toBe(null)
    expect(modesFor(KIND)).toEqual(['fixed', 'match', 'steps'])
  })

  it('starts classes from the first option as default and the rest in order', () => {
    expect(switchValueMode('steps', 'dots', KIND, PROPERTIES)).toEqual({
      property: 'flow',
      steps: [
        [10, 'dots'],
        [100, 'grid'],
        [1000, 'none'],
      ],
      default: 'none',
    })
  })

  it('starts categories the same way', () => {
    expect(switchValueMode('match', undefined, KIND, PROPERTIES)).toMatchObject({
      match: { aforo: 'dots', embalse: 'grid', pluviometro: 'none' },
      default: 'none',
    })
  })

  it('accepts any name or path in an icon field', () => {
    const icon: StyleControlField = { ...KIND, kind: 'icon' }
    expect(valueModeOf('mdi:gauge', icon)).toBe('fixed')
    expect(
      valueModeOf({ property: 'kind', match: { aforo: 'mdi:gauge' }, default: 'M0 0' }, icon),
    ).toBe('match')
    expect(valueModeOf(3, icon)).toBe(null)
  })

  it('honours the modes fixed by the field', () => {
    expect(modesFor({ ...RADIUS, modes: ['fixed'] })).toEqual(['fixed'])
  })
})

describe('cluster properties', () => {
  it('offers point_count and each valid summary, with sample values', () => {
    const cluster = clusterProperties(
      { worst: ['max', 'flow'], total: ['sum', 'flow'], broken: ['avg', 'flow'] },
      PROPERTIES,
    )
    expect(cluster.map((p) => p.name)).toEqual(['point_count', 'worst', 'total'])
    expect(cluster[1]?.values).toEqual([10, 100, 1000])
    expect(cluster[2]?.values).toEqual([10, 110, 1110])
  })

  it('names a new summary with the first free number', () => {
    expect(nextAggregateName(undefined)).toBe('resumen1')
    expect(nextAggregateName({ resumen1: ['max', 'flow'] })).toBe('resumen2')
  })
})

describe('donut as categories', () => {
  const DONUT = { property: 'kind', colors: { aforo: '#111111' }, width: 6 }

  it('reads a donut as a color match with the library default for the rest', () => {
    expect(donutAsMatch(DONUT)).toEqual({
      property: 'kind',
      match: { aforo: '#111111' },
      default: '#888888',
    })
    expect(donutAsMatch({ property: 'kind', colors: { a: 3 } })).toBeNull()
  })

  it('writes the edited match back, keeping the width and leaving the default out', () => {
    const match = { property: 'kind', match: { aforo: '#222222' }, default: '#888888' }
    expect(matchAsDonut(match, DONUT)).toEqual({
      property: 'kind',
      colors: { aforo: '#222222' },
      width: 6,
    })
    expect(matchAsDonut({ ...match, default: '#000000' }, DONUT).default).toBe('#000000')
  })

  it('starts a donut on the first categorical property with the palette', () => {
    expect(initialDonut(PROPERTIES)).toEqual({
      property: 'kind',
      colors: {
        aforo: 'var(--gb-data-cat-1)',
        embalse: 'var(--gb-data-cat-2)',
        pluviometro: 'var(--gb-data-cat-3)',
      },
    })
    expect(initialDonut([])).toBeUndefined()
  })
})

describe('vectorFieldProperties', () => {
  const BBOX: [number, number, number, number] = [0, 0, 1, 1]

  it('summarizes the speed of every cell with data', () => {
    const data = { bbox: BBOX, width: 2, height: 2, u: [3, 0, null, NaN], v: [4, 2, 1, 1] }
    expect(vectorFieldProperties({ data })).toEqual([
      { name: 'speed', isNumeric: true, categories: ['2', '5'], values: [2, 5] },
    ])
  })

  it('reads a field that comes from the gradient of a band', () => {
    const data = { bbox: BBOX, width: 2, height: 2, values: { head: [10, 0, 10, 0] } }
    const [speed, head] = vectorFieldProperties({ data, gradient: { band: 'head' } })
    expect(speed?.name).toBe('speed')
    expect(speed?.values.every((value) => value > 0)).toBe(true)
    expect(head?.name).toBe('head')
  })

  it('adds every band, only over the cells that pass the threshold', () => {
    const data = {
      bbox: BBOX,
      width: 2,
      height: 2,
      u: [1, 1, 1, 1],
      v: [0, 0, 0, 0],
      values: { depth: [0, 0.5, 2, 2] },
    }
    const properties = vectorFieldProperties({
      data,
      mask: { threshold: { band: 'depth', min: 0.05 } },
    })
    expect(properties.map(({ name }) => name)).toEqual(['speed', 'depth'])
    expect(properties[1]?.values).toEqual([0.5, 2, 2])
  })

  it('takes the speed from the magnitude band when the direction comes from degrees', () => {
    const data = {
      bbox: BBOX,
      width: 2,
      height: 2,
      values: { dir: [0, 90, 180, 270], hs: [1, 2, 3, 4] },
    }
    const properties = vectorFieldProperties({
      data,
      direction: { band: 'dir', convention: 'from', magnitude: 'hs' },
    })
    expect(properties[0]?.values).toEqual([1, 2, 3, 4])
  })

  it('gives nothing for a grid without data', () => {
    const data = { bbox: BBOX, width: 2, height: 2, u: [null, null, null, null], v: [1, 1, 1, 1] }
    expect(vectorFieldProperties({ data })).toEqual([])
  })
})
