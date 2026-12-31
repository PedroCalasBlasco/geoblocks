import { describe, expect, it } from 'vitest'
import { buildCalendar } from './calendarChart'
import { fakeLocale } from './chart.fixtures'
import type { ChartPoint } from '@/charts/types/chart'
import type { CalendarChartProps } from '@/charts/types/CalendarChartProps'

const day = (d: number, h = 0) => new Date(2026, 0, d, h)
const values: [Date, number | null][] = [
  [day(1, 6), 0],
  [day(2, 6), 0.4],
  [day(2, 18), 0.4],
  [day(3), 4],
  [day(4), 12],
  [day(5), 35],
  [day(6), null],
]

const build = (extra: Partial<CalendarChartProps> = {}) =>
  buildCalendar({ values, ...extra }, fakeLocale)
const points = (chart: ReturnType<typeof build>, index: number) =>
  chart.series[index]?.data as ChartPoint[]

describe('buildCalendar', () => {
  it('draws one series per class in calendar mode', () => {
    const chart = build({ thresholds: [1, 10], unit: 'mm' })
    expect(chart.series.map((s) => s.id)).toEqual(['class-0', 'class-1', 'class-2'])
    expect(chart.series.every((s) => s.type === 'bar' && s.yAxis === 'value')).toBe(true)
    expect(chart.calendar).toEqual({
      startMonth: undefined,
      firstDay: undefined,
      orient: undefined,
    })
    expect(chart.xAxis).toEqual({ type: 'time', label: 'Día' })
    expect(chart.yAxes?.[0]).toEqual({ id: 'value', label: 'Valor', unit: 'mm' })
    expect(chart.legend).toBe('bottom')
    expect(chart.tooltip).toBe(true)
  })

  it('sums each day and puts it in its class', () => {
    const chart = build({ thresholds: [1, 10] })
    expect(points(chart, 0)).toEqual([
      [day(1), 0],
      [day(2), 0.8],
    ])
    expect(points(chart, 1)).toEqual([[day(3), 4]])
    expect(points(chart, 2)).toEqual([
      [day(4), 12],
      [day(5), 35],
    ])
  })

  it('combines the days with another aggregate', () => {
    expect(points(build({ thresholds: [1, 10], aggregate: 'max' }), 0)[1]).toEqual([day(2), 0.4])
  })

  it('names the classes with their range and the unit', () => {
    const names = build({ thresholds: [10, 1], unit: 'mm' }).series.map((s) => s.name)
    expect(names).toEqual(['Menos de 1 mm', '1 – 10 mm', '10 mm o más'])
    expect(build({ thresholds: [1] }).series.map((s) => s.name)).toEqual(['Menos de 1', '1 o más'])
  })

  it('colours the classes with the sequential palette, lightest first', () => {
    expect(build({ thresholds: [1, 10] }).series.map((s) => s.color)).toEqual([
      'var(--gb-data-seq-300)',
      'var(--gb-data-seq-500)',
      'var(--gb-data-seq-700)',
    ])
  })

  it('finds round thresholds from the data by default', () => {
    const chart = build({ unit: 'mm' })
    expect(chart.series.map((s) => s.name)).toEqual([
      'Menos de 2 mm',
      '2 – 5 mm',
      '5 – 10 mm',
      '10 – 20 mm',
      '20 mm o más',
    ])
  })

  it('draws a single class for all the days without positive values', () => {
    const chart = build({ values: [[day(1), 0]] })
    expect(chart.series).toHaveLength(1)
    expect(chart.series[0]).toMatchObject({
      name: 'Todos los días',
      color: 'var(--gb-data-seq-700)',
    })
  })

  it('draws no day without values', () => {
    const chart = build({ values: undefined, thresholds: [1] })
    expect(chart.series.map((s) => s.data)).toEqual([[], []])
  })

  it('takes custom classes in order, with alert level names and colours', () => {
    const chart = build({
      unit: 'mm',
      classes: [
        { from: 10, level: 'rojo' },
        { from: 0, level: 'normal', name: 'Sin aviso' },
        { from: 1, color: '#123456' },
      ],
    })
    expect(chart.series.map((s) => s.name)).toEqual(['Sin aviso', '1 – 10 mm', 'Rojo'])
    expect(chart.series.map((s) => s.color)).toEqual([
      'var(--gb-alert-normal)',
      '#123456',
      'var(--gb-alert-rojo)',
    ])
    expect(points(chart, 0)).toHaveLength(2)
    expect(points(chart, 2)).toHaveLength(2)
  })

  it('names and colours custom classes without level from their range and the palette', () => {
    const chart = build({ classes: [{ from: 5 }, { from: 20 }] })
    expect(chart.series.map((s) => s.name)).toEqual(['Menos de 20', '20 o más'])
    expect(chart.series.map((s) => s.color)).toEqual([
      'var(--gb-data-seq-300)',
      'var(--gb-data-seq-700)',
    ])
    // La primera clase recoge también lo que queda por debajo de su límite.
    expect(points(chart, 0)).toHaveLength(4)
  })

  it('passes the calendar settings and applies the overrides', () => {
    const chart = build({
      thresholds: [1],
      startMonth: 10,
      firstDay: 0,
      orient: 'vertical',
      seriesOverrides: { 'class-1': { name: 'Lluvia', id: 'x', data: [] } as never },
      yAxisOverrides: { value: { label: 'Precipitación' } },
    })
    expect(chart.calendar).toEqual({ startMonth: 10, firstDay: 0, orient: 'vertical' })
    expect(chart.series[1]).toMatchObject({ id: 'class-1', name: 'Lluvia' })
    expect(points(chart, 1)).toHaveLength(3)
    expect(chart.yAxes?.[0]?.label).toBe('Precipitación')
  })
})
