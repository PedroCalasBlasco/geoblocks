import { describe, expect, it } from 'vitest'
import { resolveParticles } from '@/map/layers/style/particles'
import { resolveCrests } from '@/map/layers/style/crests'
import { resolveVectorFieldEffect } from '@/map/layers/vectorFieldEffect'
import { resolveLineFlow, resolveLineWaves } from '@/map/layers/style/line'
import { resolvePointPulse } from '@/map/layers/style/pulse'
import { resolveAnimation } from '@/map/layers/style/resolve'
import { resolveFramesStyle } from '@/map/layers/style/frames'
import type { LayerStyle } from '@/map/types/style'
import {
  CLOUD_CONTROL_SECTIONS,
  PRECIPITATION_CONTROL_SECTIONS,
  ANIMATION_CONTROL_SECTIONS,
  DASH_OPTIONS,
  FRAMES_CONTROL_SECTIONS,
  CREST_CONTROL_SECTIONS,
  PARTICLE_CONTROL_SECTIONS,
  SYMBOL_CONTROL_SECTIONS,
  LABEL_CONTROL_SECTIONS,
  STATE_CONTROL_SECTIONS,
  isSectionOn,
  setFieldValue,
  setToggle,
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
    expect(DASH_OPTIONS[dashOptionIndex(undefined)]?.label).toEqual({ es: 'Continua', en: 'Solid' })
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

  it('gives every slider bounds and a default inside them, or a word for it', () => {
    for (const field of allFields.filter((f) => f.kind === 'range')) {
      expect(field.min).toBeTypeOf('number')
      expect(field.max).toBeGreaterThan(field.min ?? 0)
      if (field.unsetText) continue
      expect(Number(field.fallback), field.path.join('.')).toBeGreaterThanOrEqual(field.min ?? 0)
      expect(Number(field.fallback), field.path.join('.')).toBeLessThanOrEqual(field.max ?? 0)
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
    expect(
      isToggleOn(style as LayerStyle, { path: ['line', 'casing'], label: '', value: true }),
    ).toBe(expected)
  })
})

describe('STYLE_CONTROL_SECTIONS_BY_GROUP', () => {
  it('has controls for every group of style properties', () => {
    expect(Object.keys(STYLE_CONTROL_SECTIONS_BY_GROUP).sort()).toEqual([
      'animations',
      'basics',
      'clouds',
      'clusters',
      'crests',
      'data',
      'frames',
      'heatmap',
      'labels',
      'lines',
      'markers',
      'particles',
      'polygons',
      'precipitation',
      'raster',
      'states',
      'symbols',
      'time',
    ])
  })

  it('gives every list control its options and every toggle a value', () => {
    const sections = Object.values(STYLE_CONTROL_SECTIONS_BY_GROUP).flat()
    for (const section of sections) {
      // Una pieza activa por defecto se enciende quitando su `false`: no necesita valor.
      if (section.toggle && !section.toggle.isOnByDefault) {
        expect(section.toggle.value ?? section.toggle.initialValue).toBeDefined()
      }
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

describe('toggles', () => {
  const CASING = { path: ['line', 'casing'], label: 'Con borde', value: true }
  const HALO = {
    path: ['label', 'halo'],
    label: 'Con contorno',
    value: undefined,
    isOnByDefault: true,
  }

  it('treats a missing piece as on when it is on by default', () => {
    expect(isToggleOn({ label: {} }, HALO)).toBe(true)
    expect(isToggleOn({ label: { halo: false } }, HALO)).toBe(false)
  })

  it('turns a piece on with its value and off by removing it', () => {
    expect(setToggle({}, CASING, true)).toEqual({ line: { casing: true } })
    expect(setToggle({ line: { casing: { width: 2 }, width: 3 } }, CASING, false)).toEqual({
      line: { width: 3 },
    })
  })

  it('turns a piece that is on by default off with false and back on by removing it', () => {
    const off = setToggle({ label: { text: '{name}' } }, HALO, false)
    expect(off).toEqual({ label: { text: '{name}', halo: false } })
    expect(setToggle(off, HALO, true)).toEqual({ label: { text: '{name}' } })
  })

  it('keeps a piece on when its last field is removed', () => {
    const field = { path: ['line', 'casing', 'width'], label: 'Grosor', kind: 'range' as const }
    expect(setFieldValue({ line: { casing: { width: 2 } } }, field, undefined, CASING)).toEqual({
      line: { casing: true },
    })
    expect(setFieldValue({ line: { casing: { width: 2 } } }, field, undefined)).toEqual({})
  })

  it('hides a section whose dependency is off', () => {
    const [labelSection, placement] = LABEL_CONTROL_SECTIONS
    expect(placement && isSectionOn({}, placement)).toBe(false)
    expect(placement && isSectionOn({ label: { text: '{name}' } }, placement)).toBe(true)
    expect(labelSection && isSectionOn({ label: false }, labelSection)).toBe(false)
  })
})

describe('STATE_CONTROL_SECTIONS', () => {
  function fieldOf(section: string, key: string) {
    return STATE_CONTROL_SECTIONS.find((s) => s.id === section)?.fields.find(
      (f) => f.path.at(-1) === key,
    )
  }

  it('shows the defaults of each state', () => {
    expect(fieldOf('hover', 'grow')?.fallback).toBe(1)
    expect(fieldOf('selected', 'grow')?.fallback).toBe(2)
    expect(fieldOf('dimmed', 'opacity')?.fallback).toBe(0.35)
    expect(fieldOf('dimmed', 'strokeWidth')?.unsetText).toEqual({ es: 'el suyo', en: 'its own' })
  })

  it('offers only fixed values, since states take no expressions', () => {
    const fields = STATE_CONTROL_SECTIONS.flatMap((s) => s.fields).filter(
      (f) => f.kind === 'range' || f.kind === 'color',
    )
    expect(fields.every((f) => f.modes?.join() === 'fixed')).toBe(true)
  })
})

describe('setToggle with a value from the data', () => {
  it('builds the initial value from the properties', () => {
    const toggle = {
      path: ['cluster', 'donut'],
      label: 'Con anillo',
      value: undefined,
      initialValue: () => ({ property: 'kind', colors: {} }),
    }
    expect(setToggle({ cluster: true }, toggle, true)).toEqual({
      cluster: { donut: { property: 'kind', colors: {} } },
    })
  })
})

describe('vector field and frames controls', () => {
  const particleFields = PARTICLE_CONTROL_SECTIONS.flatMap((section) => section.fields)
  const frameFields = FRAMES_CONTROL_SECTIONS.flatMap((section) => section.fields)

  it('colors the particles only by fixed values or numeric speed ramps', () => {
    const color = particleFields.find((field) => field.kind === 'color')
    expect(color?.modes).toEqual(['fixed', 'steps', 'interpolate'])
  })

  it.each(['min', 'max'] as const)(
    'keeps every particle slider %s valid for the library',
    (end) => {
      for (const field of particleFields.filter((f) => f.kind === 'range')) {
        const style = setStyleValue({}, field.path, field[end])
        expect(() => resolveParticles(style.particles, (c) => c)).not.toThrow()
      }
    },
  )

  it.each(['min', 'max'] as const)('keeps every crest slider %s valid for the library', (end) => {
    const crestFields = CREST_CONTROL_SECTIONS.flatMap((section) => section.fields)
    for (const field of crestFields.filter((f) => f.kind === 'range')) {
      const style = setStyleValue({}, field.path, field[end])
      expect(() => resolveCrests(style.crests ?? {}, (c) => c)).not.toThrow()
    }
  })

  it.each(['min', 'max'] as const)('keeps every symbol slider %s valid for the library', (end) => {
    for (const section of SYMBOL_CONTROL_SECTIONS) {
      for (const field of section.fields.filter((f) => f.kind === 'range')) {
        const style = setStyleValue({}, field.path, field[end])
        expect(() => resolveVectorFieldEffect(style, (c) => c)).not.toThrow()
      }
    }
  })

  it('shows each symbol section only for the symbol the layer paints', () => {
    for (const section of SYMBOL_CONTROL_SECTIONS) {
      const [piece] = section.requires ?? []
      expect(section.requires).toHaveLength(1)
      expect(section.id.startsWith(piece ?? '-')).toBe(true)
      expect(section.fields.every((field) => field.path[0] === piece)).toBe(true)
    }
  })

  it('offers every precipitation look and slider values the library accepts', () => {
    const fields = PRECIPITATION_CONTROL_SECTIONS.flatMap((section) => section.fields)
    const look = fields.find((field) => field.path.join('.') === 'precipitation.look')
    expect(look?.options?.map((option) => option.value).sort()).toEqual(['rain', 'snow'])
    const snowLine = { band: 'rate', snow: { band: 't2m', below: 1 } }
    for (const field of fields.filter((item) => item.kind === 'range')) {
      for (const value of [field.min, field.max]) {
        const style = setStyleValue({ precipitation: snowLine }, field.path, value)
        expect(() => resolveVectorFieldEffect(style, (c) => c)).not.toThrow()
      }
    }
  })

  it('shows the snow line threshold only when the style has a snow line', () => {
    const fields = PRECIPITATION_CONTROL_SECTIONS.flatMap((section) => section.fields)
    const below = fields.find((field) => field.path.join('.') === 'precipitation.snow.below')
    expect(below && isFieldVisible({ precipitation: {} }, below)).toBe(false)
    const snowLine = { precipitation: { snow: { band: 't2m', below: 1 } } }
    expect(below && isFieldVisible(snowLine, below)).toBe(true)
  })

  it('offers every cloud look and slider values the library accepts', () => {
    const fields = CLOUD_CONTROL_SECTIONS.flatMap((section) => section.fields)
    const look = fields.find((field) => field.path.join('.') === 'clouds.look')
    expect(look?.options?.map((option) => option.value).sort()).toEqual(['clouds', 'haze'])
    for (const field of fields.filter((item) => item.kind === 'range')) {
      for (const value of [field.min, field.max]) {
        const style = { clouds: { [field.path[1] ?? '']: value } }
        expect(() => resolveVectorFieldEffect(style, (c) => c)).not.toThrow()
      }
    }
  })

  it('turns the streamline flow on with a speed the library accepts', () => {
    const flow = SYMBOL_CONTROL_SECTIONS.find((section) => section.id === 'streamlines-flow')
    expect(flow?.toggle).toEqual({
      path: ['streamlines', 'flow'],
      label: { es: 'En movimiento', en: 'Moving' },
      value: true,
    })
    const speed = flow?.fields.find((field) => field.path.join('.') === 'streamlines.flow.speed')
    for (const value of [speed?.min, speed?.max, speed?.fallback]) {
      const style = { streamlines: { flow: { speed: value as number } } }
      expect(() => resolveVectorFieldEffect(style, (c) => c)).not.toThrow()
    }
  })

  it('offers every crest mode the library knows', () => {
    const mode = CREST_CONTROL_SECTIONS.flatMap((section) => section.fields).find(
      (field) => field.kind === 'choice',
    )
    for (const option of mode?.options ?? []) {
      expect(() => resolveCrests({ mode: option.value as never }, (c) => c)).not.toThrow()
    }
    expect(mode?.options?.map((option) => option.value).sort()).toEqual([
      'both',
      'lines',
      'texture',
    ])
  })

  it.each(['min', 'max'] as const)('keeps every frames slider %s valid for the library', (end) => {
    for (const field of frameFields.filter((f) => f.path[0] === 'frames')) {
      const style = setStyleValue({}, field.path, field[end])
      expect(() => resolveFramesStyle(style.frames)).not.toThrow()
    }
  })

  it('adds the raster adjustments to the frames controls', () => {
    expect(frameFields.map((field) => field.path.join('.'))).toContain('raster.saturation')
  })
})

describe('animation controls', () => {
  const sliders = ANIMATION_CONTROL_SECTIONS.flatMap((section) => section.fields).filter(
    (field) =>
      field.kind === 'range' && ['flow', 'waves', 'pulse', 'speed'].includes(field.path[1] ?? ''),
  )

  function resolveEffects(style: LayerStyle): void {
    const keep = (color: unknown) => color as string
    resolveLineFlow(style.line?.flow, keep)
    resolveLineWaves(style.line?.waves, '#000000', keep)
    resolvePointPulse(style.point?.pulse, '#000000', keep)
    resolveAnimation(style.animation)
  }

  it('covers the flow, the waves, the pulse and the layer speed', () => {
    expect(new Set(sliders.map((field) => field.path[1]))).toEqual(
      new Set(['flow', 'waves', 'pulse', 'speed']),
    )
  })

  it.each(['min', 'max'] as const)('keeps every effect slider %s valid for the library', (end) => {
    for (const field of sliders) {
      expect(
        () => resolveEffects(setStyleValue({}, field.path, field[end])),
        field.path.join('.'),
      ).not.toThrow()
    }
  })

  it('never lets the flow speed depend on the zoom', () => {
    const speed = sliders.find((field) => field.path.join('.') === 'line.flow.speed')
    expect(speed?.modes).not.toContain('zoom')
  })
})
