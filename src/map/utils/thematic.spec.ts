import { afterEach, describe, expect, it, vi } from 'vitest'
import type { GeoJsonFeatureCollection } from '@/map/types/layers'
import { evaluateStyleValue } from './styleExpressions'
import { choropleth, proportionalSymbols, sequentialColors, styleByCategory } from './thematic'

function collection(values: number[]): GeoJsonFeatureCollection {
  return {
    type: 'FeatureCollection',
    features: values.map((rain) => ({ type: 'Feature', geometry: null, properties: { rain } })),
  }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('sequentialColors', () => {
  it('spreads the colors from the lightest to the darkest step', () => {
    expect(sequentialColors(3)).toEqual([
      'var(--gb-data-seq-100)',
      'var(--gb-data-seq-400)',
      'var(--gb-data-seq-700)',
    ])
  })

  it('uses the middle step for a single color', () => {
    expect(sequentialColors(1)).toEqual(['var(--gb-data-seq-400)'])
  })

  it.each([2, 5, 7, 13])('returns %i distinct tokens', (count) => {
    expect(new Set(sequentialColors(count)).size).toBe(count)
  })
})

describe('choropleth', () => {
  it('classifies the data into steps of the sequential ramp', () => {
    const style = choropleth('rain', { data: collection([1, 2, 3, 4, 5, 6]), classes: 3 })
    expect(style.polygon?.fill).toEqual({
      property: 'rain',
      steps: [
        [3, 'var(--gb-data-seq-400)'],
        [5, 'var(--gb-data-seq-700)'],
      ],
      default: 'var(--gb-data-seq-100)',
    })
  })

  it('uses the given breaks and colors, and keeps the legend info', () => {
    const style = choropleth('rain', {
      breaks: [50, 10],
      colors: ['#eee', '#999', '#333'],
      legend: { title: 'Lluvia', unit: 'mm' },
    })
    expect(style.polygon?.fill).toEqual({
      property: 'rain',
      steps: [
        [10, '#999'],
        [50, '#333'],
      ],
      default: '#eee',
      legend: { title: 'Lluvia', unit: 'mm' },
    })
  })

  it('paints each value with the color of its class', () => {
    const style = choropleth('rain', { breaks: [10, 50], colors: ['a', 'b', 'c'] })
    const fill = style.polygon?.fill ?? ''
    expect(evaluateStyleValue(fill, { rain: 9.9 }, 0)).toBe('a')
    expect(evaluateStyleValue(fill, { rain: 10 }, 0)).toBe('b')
    expect(evaluateStyleValue(fill, { rain: 50 }, 0)).toBe('c')
  })

  it('accepts plain numbers and a list of features as data', () => {
    const fromNumbers = choropleth('rain', { data: [1, 2, 3, 4], classes: 2 })
    const fromFeatures = choropleth('rain', { data: collection([1, 2, 3, 4]).features, classes: 2 })
    expect(fromNumbers).toEqual(fromFeatures)
  })

  it('warns and paints a single class without data or breaks', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const style = choropleth('rain', {})
    expect(style.polygon?.fill).toMatchObject({ steps: [] })
    expect(warn).toHaveBeenCalledOnce()
  })

  it('sets a translucent fill and a thin border by default', () => {
    expect(choropleth('rain', { breaks: [1] }).polygon).toMatchObject({
      fillOpacity: 0.7,
      stroke: { width: 1 },
    })
  })
})

describe('styleByCategory', () => {
  it('gives each category the next categorical color', () => {
    expect(styleByCategory('kind', ['a', 'b']).color).toEqual({
      property: 'kind',
      match: { a: 'var(--gb-data-cat-1)', b: 'var(--gb-data-cat-2)' },
      default: 'var(--gb-color-text-muted, #64748b)',
    })
  })

  it('sends the 9th category onwards to the default, with a warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const categories = Array.from({ length: 10 }, (_, index) => `c${index}`)
    const color = styleByCategory('kind', categories).color
    expect(Object.keys((color as { match: object }).match)).toHaveLength(8)
    expect(warn).toHaveBeenCalledOnce()
  })

  it('keeps fixed colors, the default and the legend labels', () => {
    const style = styleByCategory(
      'kind',
      { a: 'red' },
      { default: 'gray', legend: { labels: { a: 'A' } } },
    )
    expect(style.color).toEqual({
      property: 'kind',
      match: { a: 'red' },
      default: 'gray',
      legend: { labels: { a: 'A' } },
    })
  })
})

describe('proportionalSymbols', () => {
  function radiusAt(style: ReturnType<typeof proportionalSymbols>, value: number): number {
    return evaluateStyleValue(style.point?.radius ?? 0, { flow: value }, 0)
  }

  it('reaches the maximum radius at the maximum value', () => {
    const style = proportionalSymbols('flow', { max: 400, maxRadius: 20 })
    expect(radiusAt(style, 400)).toBe(20)
    expect(radiusAt(style, 9999)).toBe(20)
  })

  it.each([1, 10, 25, 70, 100, 333, 777])(
    'keeps the area proportional within 2 %% at %i',
    (value) => {
      const style = proportionalSymbols('flow', { max: 1000, maxRadius: 20, minRadius: 0 })
      const exact = 20 * Math.sqrt(value / 1000)
      expect(Math.abs(radiusAt(style, value) - exact) / exact).toBeLessThan(0.02)
    },
  )

  it('keeps small values visible with the minimum radius', () => {
    const style = proportionalSymbols('flow', { max: 1000, minRadius: 3 })
    expect(radiusAt(style, 0)).toBe(3)
  })

  it('takes the maximum from the data', () => {
    const style = proportionalSymbols('flow', { data: [5, 80, 20], maxRadius: 10, minRadius: 0 })
    expect(radiusAt(style, 80)).toBeCloseTo(10)
  })

  it('warns without a positive maximum', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const style = proportionalSymbols('flow', { data: [] })
    expect(radiusAt(style, 10)).toBe(2)
    expect(warn).toHaveBeenCalledOnce()
  })

  it('sets the color, opacity and legend info', () => {
    const style = proportionalSymbols('flow', {
      max: 10,
      color: 'red',
      opacity: 0.5,
      legend: { unit: 'm³/s' },
    })
    expect(style.point).toMatchObject({ color: 'red', opacity: 0.5 })
    expect(style.point?.radius).toMatchObject({ legend: { unit: 'm³/s' } })
  })
})
