import { describe, expect, it } from 'vitest'
import {
  EMPTY_VALUE,
  featureRows,
  fieldsFor,
  formatValue,
  highlightGraphics,
  isWebLink,
  layerConfigFor,
  resolveFieldType,
  resolveTitle,
  titleKeysOf,
  type FeatureValueFormatters,
} from './featureInfo'
import type { FeatureSelectedEvent } from '@/map/types/layers'

const formatters: FeatureValueFormatters = {
  formatNumber: (value, options) =>
    `n(${value}${options?.maximumFractionDigits === undefined ? '' : `,${options.maximumFractionDigits}`})`,
  formatUnit: (value, unit) => `u(${value} ${unit})`,
  formatDate: (date, format) =>
    `${format}(${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()})`,
  formatBoolean: (value) => (value ? 'Sí' : 'No'),
}

function selected(
  properties: Record<string, unknown>,
  layerId = 'reservoirs',
): FeatureSelectedEvent {
  return {
    layerId,
    feature: { type: 'Feature', geometry: null, properties },
    properties,
    coordinates: [-3, 40],
  }
}

describe('layerConfigFor', () => {
  const layers = [{ id: 'reservoirs', title: '{name}' }]

  it('opens every layer with an automatic configuration when there is no list', () => {
    expect(layerConfigFor(undefined, 'rivers')).toEqual({ id: 'rivers' })
  })

  it('returns the configuration of a listed layer and nothing for the rest', () => {
    expect(layerConfigFor(layers, 'reservoirs')).toBe(layers[0])
    expect(layerConfigFor(layers, 'rivers')).toBeUndefined()
    expect(layerConfigFor([], 'rivers')).toBeUndefined()
  })
})

describe('titleKeysOf', () => {
  it('reads the attributes of a template', () => {
    expect(titleKeysOf({}, 'Estación {code} · {river}')).toEqual(['code', 'river'])
    expect(titleKeysOf({ name: 'A' }, 'Embalses')).toEqual([])
  })

  it.each([
    [{ name: 'A', nombre: 'B' }, ['name']],
    [{ nombre: 'B', title: 'C' }, ['nombre']],
    [{ name: '', titulo: 'D' }, ['titulo']],
    [{ code: 1 }, []],
  ])(
    'without a template, picks the first default key with a value in %o',
    (properties, expected) => {
      expect(titleKeysOf(properties)).toEqual(expected)
    },
  )
})

describe('resolveTitle', () => {
  const properties = { name: 'Santillana', code: 'E-12', river: '', volume: 0 }

  it.each([
    ['{name}', 'Santillana'],
    ['Embalse de {name}', 'Embalse de Santillana'],
    ['Estación {code} · {volume}', 'Estación E-12 · 0'],
    ['{code} {river}', 'E-12'],
    ['Embalses', 'Embalses'],
  ])('fills %s as %s', (title, expected) => {
    expect(resolveTitle(properties, title)).toBe(expected)
  })

  it('gives nothing when none of the attributes of the template has a value', () => {
    expect(resolveTitle(properties, 'Río {river}')).toBe('')
    expect(resolveTitle(properties, 'Río {missing}')).toBe('')
  })

  it('writes each value with the given function', () => {
    expect(resolveTitle({ volume: 41.25 }, '{volume} hm³', (value) => `<${String(value)}>`)).toBe(
      '<41.25> hm³',
    )
  })

  it('uses the default keys without a template', () => {
    expect(resolveTitle(properties)).toBe('Santillana')
    expect(resolveTitle({ code: 1 })).toBe('')
  })
})

describe('fieldsFor', () => {
  const event = selected({ name: 'A', code: 'E-1', volume: 4, level: 2 })

  it('lists every attribute but the title when the layer has no fields', () => {
    expect(fieldsFor(event, { id: 'reservoirs' })).toEqual([
      { key: 'code' },
      { key: 'volume' },
      { key: 'level' },
    ])
    expect(fieldsFor(event, { id: 'reservoirs', title: '{name} ({code})' })).toEqual([
      { key: 'volume' },
      { key: 'level' },
    ])
  })

  it('uses the fields of the layer as they are', () => {
    const fields = [{ key: 'level', label: 'Cota' }, { key: 'name' }]
    expect(fieldsFor(event, { id: 'reservoirs', fields })).toBe(fields)
  })
})

describe('resolveFieldType', () => {
  it.each([
    [12.5, 'number'],
    [new Date(2026, 0, 1), 'datetime'],
    ['2026-10-18', 'date'],
    ['2026-10-18T06:00:00Z', 'datetime'],
    ['2026-10-18 06:00', 'datetime'],
    ['https://example.org/a', 'link'],
    ['18/10/2026', 'text'],
    ['12', 'text'],
    [true, 'text'],
    [null, 'text'],
  ])('guesses %o as %s', (value, expected) => {
    expect(resolveFieldType('auto', value)).toBe(expected)
  })

  it('keeps an explicit type', () => {
    expect(resolveFieldType('number', '12')).toBe('number')
  })
})

describe('formatValue', () => {
  it.each([null, undefined, ''])('writes %o as empty', (value) => {
    expect(formatValue(value, 'text', { key: 'a' }, formatters)).toBe(EMPTY_VALUE)
  })

  it('writes numbers with their unit and decimals', () => {
    expect(formatValue(4, 'number', { key: 'a' }, formatters)).toBe('n(4)')
    expect(formatValue('4.5', 'number', { key: 'a', maximumFractionDigits: 1 }, formatters)).toBe(
      'n(4.5,1)',
    )
    expect(formatValue(41, 'number', { key: 'a', unit: 'hm³' }, formatters)).toBe('u(41 hm³)')
  })

  it('leaves values that are not numbers as they are', () => {
    expect(formatValue('n/d', 'number', { key: 'a' }, formatters)).toBe('n/d')
  })

  it('writes a date without time as that local day', () => {
    expect(formatValue('2026-10-18', 'date', { key: 'a' }, formatters)).toBe('date(2026-10-18)')
  })

  it('leaves invalid dates as they are', () => {
    expect(formatValue('soon', 'date', { key: 'a' }, formatters)).toBe('soon')
  })

  it('writes booleans, objects and text', () => {
    expect(formatValue(true, 'text', { key: 'a' }, formatters)).toBe('Sí')
    expect(formatValue({ a: 1 }, 'text', { key: 'a' }, formatters)).toBe('{"a":1}')
    expect(formatValue(7, 'text', { key: 'a' }, formatters)).toBe('7')
  })
})

describe('featureRows', () => {
  it('resolves label, type and text of each field', () => {
    const event = selected({ volume: 41, updated: '2026-10-18', web: 'https://e.org' })
    const rows = featureRows(
      event,
      [
        { key: 'volume', label: 'Volumen', unit: 'hm³' },
        { key: 'updated' },
        { key: 'web' },
        { key: 'missing' },
      ],
      formatters,
    )
    expect(rows).toEqual([
      { key: 'volume', label: 'Volumen', value: 41, type: 'number', text: 'u(41 hm³)' },
      {
        key: 'updated',
        label: 'updated',
        value: '2026-10-18',
        type: 'date',
        text: 'date(2026-10-18)',
      },
      { key: 'web', label: 'web', value: 'https://e.org', type: 'link', text: 'https://e.org' },
      { key: 'missing', label: 'missing', value: undefined, type: 'text', text: EMPTY_VALUE },
    ])
  })
})

describe('highlightGraphics', () => {
  it('draws a hollow halo around a point over a wider white casing', () => {
    const geometry = { type: 'Point', coordinates: [-3, 40] as [number, number] }
    expect(highlightGraphics(geometry, '#f00')).toEqual([
      {
        id: 'highlight-0-casing',
        geometry,
        style: { color: '#ffffff', fillOpacity: 0, weight: 8, radius: 11 },
      },
      {
        id: 'highlight-0',
        geometry,
        style: { color: '#f00', fillOpacity: 0, weight: 4, radius: 11 },
      },
    ])
  })

  it('fills polygons lightly (not their casing) and leaves lines unfilled', () => {
    const line = highlightGraphics(
      {
        type: 'LineString',
        coordinates: [
          [0, 0],
          [1, 1],
        ],
      },
      '#f00',
    )
    const polygon = highlightGraphics(
      {
        type: 'Polygon',
        coordinates: [
          [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 0],
          ],
        ],
      },
      '#f00',
    )
    expect(line.map((graphic) => graphic.style)).toEqual([
      { color: '#ffffff', weight: 8, fillOpacity: 0 },
      { color: '#f00', weight: 4, fillOpacity: 0 },
    ])
    expect(polygon.map((graphic) => graphic.style?.fillOpacity)).toEqual([0, 0.15])
  })

  it('splits multi geometries into a pair of graphics per part', () => {
    const graphics = highlightGraphics(
      {
        type: 'MultiLineString',
        coordinates: [
          [
            [0, 0],
            [1, 1],
          ],
          [
            [2, 2],
            [3, 3],
          ],
        ],
      },
      '#f00',
    )
    expect(graphics.map((graphic) => [graphic.id, graphic.geometry.type])).toEqual([
      ['highlight-0-casing', 'LineString'],
      ['highlight-0', 'LineString'],
      ['highlight-1-casing', 'LineString'],
      ['highlight-1', 'LineString'],
    ])
    expect(
      highlightGraphics(
        {
          type: 'MultiPoint',
          coordinates: [
            [0, 0],
            [1, 1],
          ],
        },
        '#f00',
      ),
    ).toHaveLength(4)
    expect(
      highlightGraphics(
        {
          type: 'MultiPolygon',
          coordinates: [
            [
              [
                [0, 0],
                [1, 0],
                [0, 0],
              ],
            ],
          ],
        },
        '#f00',
      ),
    ).toHaveLength(2)
  })

  it('draws nothing without a geometry or with an unknown one', () => {
    expect(highlightGraphics(null, '#f00')).toEqual([])
    expect(highlightGraphics({ type: 'GeometryCollection', coordinates: [] }, '#f00')).toEqual([])
  })
})

describe('isWebLink', () => {
  it.each([
    ['https://example.org', true],
    ['HTTP://example.org/a?b=1', true],
    ['javascript:alert(1)', false],
    ['//example.org', false],
    ['https://exa mple.org', false],
  ])('%s is a web link: %s', (text, expected) => {
    expect(isWebLink(text)).toBe(expected)
  })
})
