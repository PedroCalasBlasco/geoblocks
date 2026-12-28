import { describe, expect, it } from 'vitest'
import { buildWindRose } from './windRoseChart'
import { fakeLocale } from './chart.fixtures'
import { createTranslator } from '@/core/i18n/translate'
import { en } from '@/core/i18n/messages'
import type { ChartPoint } from '@/charts/types/chart'
import type { WindObservation, WindRoseProps } from '@/charts/types/WindRoseProps'

const observations: WindObservation[] = [
  { direction: 0, speed: 1 },
  { direction: 90, speed: 3 },
  { direction: 270, speed: 12 },
  { direction: 180, speed: 0.2 },
]

const build = (extra: Partial<WindRoseProps> = {}) =>
  buildWindRose({ observations, ...extra }, fakeLocale)
const categories = (chart: ReturnType<typeof build>) =>
  (chart.series[0]?.data as ChartPoint[]).map(([x]) => x)

describe('buildWindRose', () => {
  it('draws one stacked bar series per speed class in polar coordinates', () => {
    const chart = build()
    expect(chart.series.map((s) => s.id)).toEqual([
      'class-0',
      'class-1',
      'class-2',
      'class-3',
      'class-4',
      'class-5',
    ])
    expect(chart.series.every((s) => s.type === 'bar' && s.stack === 'wind')).toBe(true)
    expect(chart.xAxis).toMatchObject({ type: 'category', label: 'Dirección' })
    expect(chart.yAxes?.[0]).toMatchObject({ id: 'frequency', label: 'Frecuencia', unit: '%' })
  })

  it('names the classes with their range, the last one without a top', () => {
    expect(build().series.map((s) => s.name)).toEqual([
      '0 – 2 m/s',
      '2 – 4 m/s',
      '4 – 6 m/s',
      '6 – 8 m/s',
      '8 – 10 m/s',
      '10 m/s o más',
    ])
  })

  it('colors the classes from light to dark with the sequential palette', () => {
    expect(build().series.map((s) => s.color)).toEqual([
      'var(--gb-data-seq-300)',
      'var(--gb-data-seq-400)',
      'var(--gb-data-seq-450)',
      'var(--gb-data-seq-550)',
      'var(--gb-data-seq-600)',
      'var(--gb-data-seq-700)',
    ])
    expect(build({ speedClasses: [5] }).series[0]?.color).toBe('var(--gb-data-seq-700)')
  })

  it('puts the frequency of each direction in each class and the calms in the centre', () => {
    const chart = build()
    expect(chart.series[0]?.data[0]).toEqual(['N', 25])
    expect(chart.series[1]?.data[4]).toEqual(['E', 25])
    expect(chart.series[5]?.data[12]).toEqual(['O', 25])
    expect(chart.polar).toEqual({ center: { label: 'Calmas', value: 25 } })
  })

  it('names 16, 8 and 4 directions, and others in degrees', () => {
    expect(categories(build())).toEqual([
      'N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
      'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO',
    ]) // prettier-ignore
    expect(categories(build({ sectors: 8 }))).toEqual(['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'])
    expect(categories(build({ table: { frequencies: [[1, 2, 3, 4]] } }))).toEqual([
      'N',
      'E',
      'S',
      'O',
    ])
    expect(categories(build({ table: { frequencies: [[1, 2, 3]] } }))).toEqual([
      '0°',
      '120°',
      '240°',
    ])
  })

  it('names the directions in English with W', () => {
    const english = { ...fakeLocale, t: createTranslator(en, 'en-GB') }
    const chart = buildWindRose({ observations, sectors: 8 }, english)
    expect(categories(chart)).toEqual(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'])
    expect(chart.polar).toMatchObject({ center: { label: 'Calm' } })
  })

  it('draws a computed table as it is, over the observations', () => {
    const chart = build({ table: { frequencies: [[10, 20], [5]], calm: 4 } })
    expect(chart.series.map((s) => s.data)).toEqual([
      [
        ['N', 10],
        ['S', 20],
      ],
      [
        ['N', 5],
        ['S', 0],
      ],
    ])
    expect(chart.polar).toEqual({ center: { label: 'Calmas', value: 4 } })
    expect(build({ table: { frequencies: [[1]] } }).polar).toMatchObject({ center: { value: 0 } })
  })

  it('names the classes of a table beyond the speed classes by number', () => {
    const chart = build({ speedClasses: [0], table: { frequencies: [[1], [2]] } })
    expect(chart.series.map((s) => s.name)).toEqual(['0 m/s o más', 'Clase 2'])
  })

  it('in km/h, uses its classes and a 2 km/h calm', () => {
    const chart = build({
      unit: 'km/h',
      observations: [
        { direction: 0, speed: 1.5 },
        { direction: 0, speed: 15 },
      ],
    })
    expect(chart.series[1]?.name).toBe('10 – 20 km/h')
    expect(chart.series[1]?.data[0]).toEqual(['N', 50])
    expect(chart.polar).toMatchObject({ center: { value: 50 } })
  })

  it('takes another calm threshold', () => {
    expect(build({ calm: 2 }).polar).toMatchObject({ center: { value: 50 } })
  })

  it('draws nothing without data', () => {
    const chart = build({ observations: [] })
    expect(chart.series).toEqual([])
    expect(chart.polar).toEqual({ center: { label: 'Calmas', value: 0 } })
  })

  it('applies the series and axis overrides', () => {
    const chart = build({
      seriesOverrides: { 'class-0': { color: '#123456', name: 'Brisa' } },
      yAxisOverrides: { frequency: { max: 40 } },
    })
    expect(chart.series[0]).toMatchObject({ id: 'class-0', color: '#123456', name: 'Brisa' })
    expect(chart.yAxes?.[0]).toMatchObject({ id: 'frequency', max: 40 })
  })

  it('passes the GBChart props through, with its own defaults', () => {
    expect(build()).toMatchObject({ tooltip: true, legend: 'bottom', legendValues: false })
    expect(build({ chartLibrary: 'chartjs', legend: 'right', height: 300 })).toMatchObject({
      chartLibrary: 'chartjs',
      legend: 'right',
      height: 300,
    })
  })
})
