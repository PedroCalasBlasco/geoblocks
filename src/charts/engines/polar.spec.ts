import { afterEach, describe, expect, it, vi } from 'vitest'
import { resolveSpec } from '@/charts/core/resolveSpec'
import { chartDataTable, chartToCsv } from '@/charts/core/data'
import { chartDescription } from '@/charts/core/describe'
import { fakeLocale, fakeTokens } from '@/charts/core/chart.fixtures'
import type { ChartProps, ChartSeries } from '@/charts/types/chart'
import {
  canvasAngle,
  polarAngle,
  polarCategories,
  polarHit,
  polarLayout,
  polarPoint,
  polarRadius,
  polarSeries,
  polarWedges,
  POLAR_BAR_FILL,
} from './polar'
import { toEChartsPolarOption } from './echarts'
import { drawPolar, polarTarget, toChartJsPolarConfig } from './chartjsPolar'

// Opciones de las librerías: tipos laxos a propósito.
type Any = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

const SIZE = 400

function bars(stack?: string): ChartSeries[] {
  return [
    {
      id: 'a',
      name: 'A',
      type: 'bar',
      stack,
      data: [
        ['N', 2],
        ['E', 4],
        ['S', 1],
        ['O', 3],
      ],
    },
    {
      id: 'b',
      name: 'B',
      type: 'bar',
      stack,
      data: [
        ['N', 1],
        ['E', 2],
        ['S', 0],
        ['O', 1],
      ],
    },
  ]
}

function polarSpec(extra: Partial<ChartProps> = {}, stack: string | null = 's') {
  return resolveSpec(
    { polar: true, xAxis: { type: 'category' }, series: bars(stack ?? undefined), ...extra },
    fakeTokens(),
    fakeLocale,
  )
}

afterEach(() => vi.restoreAllMocks())

describe('resolveSpec with polar', () => {
  it('is false without the prop', () => {
    expect(resolveSpec({ series: bars() }, fakeTokens(), fakeLocale).polar).toBe(false)
  })

  it('forces a category X axis and turns off annotations and zoom', () => {
    const spec = polarSpec({
      xAxis: { type: 'time' },
      zoom: true,
      annotations: { y: [{ value: 2, label: 'Umbral' }] },
    })
    expect(spec.xAxis.type).toBe('category')
    expect(spec.zoom).toBe(false)
    expect(spec.annotations).toEqual({ x: [], y: [] })
  })

  it.each([
    [{}, 0],
    [{ centerLabel: 'Calmas' }, 0.26],
    [{ centerLabel: 'Calmas', hole: 0.1 }, 0.1],
    [{ hole: 0.9 }, 0.5],
    [{ hole: -1 }, 0],
  ])('resolves the hole of %o to %d', (polar, hole) => {
    expect(polarSpec({ polar }).polar).toMatchObject({ hole })
  })

  it('keeps the center label', () => {
    expect(polarSpec({ polar: { centerLabel: 'Calmas\n4 %' } }).polar).toMatchObject({
      centerLabel: 'Calmas\n4 %',
    })
  })

  it('writes the centre value with the format of the first Y axis, unless there is a label', () => {
    const yAxes = [{ id: 'f', unit: '%' }]
    expect(polarSpec({ yAxes, polar: { center: { label: 'Calmas', value: 6 } } }).polar).toEqual({
      centerLabel: 'Calmas\n6\u00a0%',
      center: { label: 'Calmas', value: 6 },
      hole: 0.26,
    })
    const labelled = polarSpec({ polar: { centerLabel: 'Otro', center: { label: 'C', value: 1 } } })
    expect(labelled.polar).toMatchObject({ centerLabel: 'Otro' })
  })

  it('puts the centre value after the rows of the data table, the CSV and the description', () => {
    const spec = polarSpec({
      yAxes: [{ id: 'f', unit: '%' }],
      polar: { center: { label: 'Calmas', value: 6 } },
    })
    expect(chartDataTable(spec, fakeLocale.t).footer).toEqual({ label: 'Calmas', value: 6 })
    expect(chartToCsv(spec, fakeLocale.t).split('\r\n').at(-1)).toBe('Calmas;6')
    expect(chartDescription(spec, fakeLocale.t)).toContain('Calmas: 6\u00a0%.')
    expect(chartDataTable(polarSpec(), fakeLocale.t).footer).toBeUndefined()
    expect(chartToCsv(polarSpec(), fakeLocale.t)).not.toContain('Calmas')
  })

  it('warns once when there are series that are not bars', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const series: ChartSeries[] = [...bars(), { id: 'l', name: 'L', type: 'line', data: [] }]
    const spec = polarSpec({ series })
    expect(warn).toHaveBeenCalledOnce()
    expect(polarSeries(spec).map((s) => s.id)).toEqual(['a', 'b'])
  })
})

describe('polar geometry', () => {
  const spec = polarSpec()
  const layout = polarLayout(spec, SIZE, SIZE)

  it('takes the categories in the order of the series', () => {
    expect(polarCategories(spec)).toEqual(['N', 'E', 'S', 'O'])
  })

  it('centres the circle and leaves room for the category labels', () => {
    expect(layout).toMatchObject({ cx: 200, cy: 200, inner: 0, outer: 166 })
  })

  it('scales the radius to the largest stack, with rings up to the edge', () => {
    expect(layout.max).toBeGreaterThanOrEqual(6)
    expect(layout.ticks.at(-1)).toBe(layout.max)
    expect([...layout.ticks].sort((a, b) => a - b)).toEqual(layout.ticks)
    expect(layout.ticks).not.toContain(0)
  })

  it.each([
    [6, 6, [2, 4, 6]],
    [24, 25, [5, 10, 15, 20, 25]],
    [0.7, 0.8, [0.2, 0.4, 0.6, 0.8]],
    [130, 150, [50, 100, 150]],
  ])('rounds a largest bar of %d up to %d, with round rings', (largest, max, ticks) => {
    const single = polarSpec({
      series: [{ id: 'a', name: 'A', type: 'bar', data: [['N', largest]] }],
    })
    expect(polarLayout(single, SIZE, SIZE)).toMatchObject({ max, ticks })
  })

  it('has one ring at 1 without values', () => {
    const empty = polarSpec({ series: [{ id: 'a', name: 'A', type: 'bar', data: [['N', 0]] }] })
    expect(polarLayout(empty, SIZE, SIZE)).toMatchObject({ max: 1, ticks: [1] })
  })

  it('takes the maximum of the first Y axis when it is fixed', () => {
    const fixed = polarSpec({ yAxes: [{ id: 'f', max: 20 }] })
    expect(polarLayout(fixed, SIZE, SIZE)).toMatchObject({ max: 20, ticks: [5, 10, 15, 20] })
  })

  it('puts the ring labels on the border between the last category and the first', () => {
    expect(layout.labelAngle).toBe(-45)
  })

  it('maps values to radii from the hole to the edge, clamped', () => {
    const holed = polarLayout(polarSpec({ polar: { hole: 0.25 } }), SIZE, SIZE)
    expect(polarRadius(holed, 0)).toBeCloseTo(holed.inner)
    expect(polarRadius(holed, holed.max)).toBeCloseTo(holed.outer)
    expect(polarRadius(holed, holed.max * 2)).toBeCloseTo(holed.outer)
    expect(polarRadius(holed, -1)).toBeCloseTo(holed.inner)
  })

  it('stacks the series of the same stack outwards, in the same sector', () => {
    const north = polarWedges(spec, layout).filter((w) => w.category === 'N')
    expect(north.map((w) => w.series.id)).toEqual(['a', 'b'])
    const [a, b] = north
    expect(a).toMatchObject({ start: -36, end: 36, r0: 0, value: 2 })
    expect(b?.r0).toBeCloseTo(a?.r1 ?? 0)
    expect(b?.r1).toBeCloseTo(polarRadius(layout, 3))
  })

  it('splits the sector between the series without a stack', () => {
    const loose = polarSpec({}, null)
    const north = polarWedges(loose, polarLayout(loose, SIZE, SIZE)).filter(
      (w) => w.category === 'N',
    )
    const slice = (90 * POLAR_BAR_FILL) / 2
    expect(north.map((w) => [w.start, w.end])).toEqual([
      [-36, -36 + slice],
      [-36 + slice, 36],
    ])
    expect(north.every((w) => w.r0 === 0)).toBe(true)
  })

  it('leaves out zero values and hidden series', () => {
    expect(polarWedges(spec, layout).some((w) => w.category === 'S' && w.series.id === 'b')).toBe(
      false,
    )
    expect(new Set(polarWedges(spec, layout, new Set(['B'])).map((w) => w.series.id))).toEqual(
      new Set(['a']),
    )
  })

  it.each([
    [200, 100, 'N'],
    [300, 200, 'E'],
    [200, 300, 'S'],
    [100, 200, 'O'],
    [260, 140, 'E'],
    [140, 140, 'N'],
  ])('finds the category under (%d, %d): %s', (x, y, category) => {
    expect(polarHit(spec, layout, x, y)).toBe(category)
  })

  it('finds nothing outside the circle or in the hole', () => {
    expect(polarHit(spec, layout, 0, 0)).toBeNull()
    const holed = polarSpec({ polar: { centerLabel: 'Calmas' } })
    expect(polarHit(holed, polarLayout(holed, SIZE, SIZE), 200, 200)).toBeNull()
  })

  it('places points and angles clockwise from north', () => {
    expect(polarPoint(layout, 100, 0)).toMatchObject({ x: 200, y: 100 })
    const east = polarPoint(layout, 100, 90)
    expect(east.x).toBeCloseTo(300)
    expect(east.y).toBeCloseTo(200)
    expect(polarAngle(spec, 'S')).toBe(180)
    expect(polarAngle(spec, 'X')).toBeNull()
    expect(canvasAngle(0)).toBeCloseTo(-Math.PI / 2)
  })
})

describe('toEChartsPolarOption', () => {
  const spec = polarSpec({ polar: { centerLabel: 'Calmas' } })
  const option = toEChartsPolarOption(spec, SIZE, SIZE) as Any
  const layout = polarLayout(spec, SIZE, SIZE)

  it('uses the common centre, radii and scale', () => {
    expect(option.polar).toEqual({ center: [200, 200], radius: [layout.inner, layout.outer] })
    expect(option.radiusAxis).toMatchObject({ max: layout.max })
  })

  it('starts the first category at the top and goes clockwise', () => {
    expect(option.angleAxis).toMatchObject({
      type: 'category',
      data: ['N', 'E', 'S', 'O'],
      startAngle: 135,
      clockwise: true,
    })
  })

  it('draws the bars in the polar system with a value per category', () => {
    expect(option.series.map((s: Any) => [s.id, s.coordinateSystem, s.stack, s.data])).toEqual([
      ['a', 'polar', 's', [2, 4, 1, 3]],
      ['b', 'polar', 's', [1, 2, 0, 1]],
    ])
  })

  it('writes the centre label above the bars, and nothing without it', () => {
    expect(option.graphic[0]).toMatchObject({ x: 200, y: 200, style: { text: 'Calmas' } })
    expect(option.graphic[0].z).toBeGreaterThan(0)
    expect((toEChartsPolarOption(polarSpec(), SIZE, SIZE) as Any).graphic).toEqual([])
  })

  it('formats the ring labels and hides the outer one', () => {
    const { formatter, showMaxLabel } = option.radiusAxis.axisLabel
    expect(showMaxLabel).toBe(false)
    expect(formatter(0)).toBe('')
    expect(formatter(2)).toBe(spec.yAxes[0]?.formatValue(2))
  })

  it('shades the sector under the cursor', () => {
    expect(option.tooltip.axisPointer).toMatchObject({ type: 'shadow' })
  })
})

/** Un contexto de canvas que apunta lo que se dibuja. */
function recordingContext() {
  const texts: string[] = []
  const ctx = new Proxy(
    { texts },
    {
      get(target: Any, key: string) {
        if (key in target) return target[key]
        if (key === 'fillText') return (text: string) => texts.push(text)
        if (key === 'createPattern') return () => null
        return () => {}
      },
      set(target: Any, key: string, value: unknown) {
        target[key] = value
        return true
      },
    },
  )
  return { ctx: ctx as unknown as CanvasRenderingContext2D, texts }
}

describe('Chart.js polar drawing', () => {
  const spec = polarSpec({ polar: { centerLabel: 'Calmas\n6 %' } })

  it('is an empty canvas with axes off: the gbPolar plugin draws it all', () => {
    const config = toChartJsPolarConfig({ spec, hidden: new Set(), hovered: null }) as Any
    expect(config.data.datasets).toEqual([])
    expect(config.options.scales).toEqual({ x: { display: false }, y: { display: false } })
    expect(config.plugins.map((p: Any) => p.id)).toEqual(['gbPolar'])
  })

  it('writes the categories, the inner ring labels and the centre label line by line', () => {
    const { ctx, texts } = recordingContext()
    drawPolar(ctx, { spec, hidden: new Set(), hovered: 'E' }, { width: SIZE, height: SIZE })
    const layout = polarLayout(spec, SIZE, SIZE)
    const axis = spec.yAxes[0]
    const inner = layout.ticks.filter((t) => t < layout.max).map((t) => axis?.formatValue(t))
    expect(texts).toEqual(['N', 'E', 'S', 'O', ...inner, 'Calmas', '6 %'])
  })

  it('the plugin draws on the chart context', () => {
    const config = toChartJsPolarConfig({ spec, hidden: new Set(), hovered: null }) as Any
    const { ctx, texts } = recordingContext()
    config.plugins[0].afterDraw({ ctx, width: SIZE, height: SIZE })
    expect(texts).toContain('Calmas')
  })

  it('finds the category and the bar under a point', () => {
    const state = { spec, hidden: new Set<string>(), hovered: null }
    const size = { width: SIZE, height: SIZE }
    const layout = polarLayout(spec, SIZE, SIZE)
    const onA = polarPoint(layout, (layout.inner + polarRadius(layout, 2)) / 2, 0)
    expect(polarTarget(state, size, onA.x, onA.y)).toMatchObject({
      category: 'N',
      wedge: { series: { id: 'a' }, value: 2 },
    })
    const empty = polarPoint(layout, layout.outer - 1, 0)
    expect(polarTarget(state, size, empty.x, empty.y)).toEqual({
      category: 'N',
      wedge: undefined,
    })
    expect(polarTarget(state, size, 0, 0)).toBeNull()
  })
})
