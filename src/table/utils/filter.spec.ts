import { describe, expect, it } from 'vitest'
import { formatDate, formatNumber, formatUnit } from '@/core/utils/format'
import type { TableColumn } from '@/table/types/table'
import type { CellFormatters } from './cells'
import { filterKey, filterOptions, filterRows, normalizeSearch } from './filter'

interface Station {
  id: string
  name: string
  basin: string | null
  flow: number | null
  code: string
}

const stations: Station[] = [
  { id: 'a', name: 'Jalón en Grisén', basin: 'Ebro', flow: 1234.5, code: 'A001' },
  { id: 'b', name: 'Ebro en Zaragoza', basin: 'Ebro', flow: 300, code: 'A002' },
  { id: 'c', name: 'Tajo en Talavera', basin: 'Tajo', flow: null, code: 'B001' },
  { id: 'd', name: 'Ávila', basin: null, flow: 2, code: 'C001' },
]

const columns: TableColumn<Station>[] = [
  { id: 'name', label: 'Estación', field: 'name' },
  { id: 'basin', label: 'Cuenca', field: 'basin', filter: 'select' },
  { id: 'flow', label: 'Caudal', field: 'flow', format: { unit: 'm³/s', decimals: 1 } },
  { id: 'code', label: 'Código', field: 'code', searchable: false },
]

const es: CellFormatters = {
  formatNumber: (value, options) => formatNumber(value, options),
  formatDate: (date, format, options) => formatDate(date, format, { ...options, timeZone: 'UTC' }),
  formatUnit: (value, unit, options) => formatUnit(value, unit, options),
}

function ids(rows: Station[]): string[] {
  return rows.map((row) => row.id)
}

describe('normalizeSearch', () => {
  it.each([
    ['Jalón', 'jalon'],
    ['ÁVILA', 'avila'],
    ['Pequeña', 'pequena'],
  ])('normalizes %j as %j', (text, expected) => {
    expect(normalizeSearch(text)).toBe(expected)
  })
})

describe('filterKey', () => {
  it.each([
    [null, ''],
    [undefined, ''],
    [3, '3'],
    ['Ebro', 'Ebro'],
    [new Date('2026-12-22T06:00:00Z'), '2026-12-22T06:00:00.000Z'],
    [new Date('nope'), ''],
  ])('keys %j as %j', (value, expected) => {
    expect(filterKey(value)).toBe(expected)
  })
})

describe('filterRows', () => {
  describe('search', () => {
    it('leaves sparkline columns out unless they are searchable', () => {
      const withSeries = [{ ...stations[0]!, series: [7, 8] }]
      const series: TableColumn<Station & { series: number[] }> = {
        id: 'series',
        label: 'Serie',
        field: 'series',
        cell: 'sparkline',
      }
      expect(filterRows(withSeries, [series], { search: '7', formatters: es })).toEqual([])
      expect(
        filterRows(withSeries, [{ ...series, searchable: true }], { search: '7', formatters: es }),
      ).toHaveLength(1)
    })

    it('leaves actions columns out', () => {
      const actions: TableColumn<Station> = {
        id: 'actions',
        label: 'Acciones',
        value: () => 'Borrar',
        cell: { type: 'actions', actions: [{ id: 'delete', label: 'Borrar' }] },
      }
      expect(filterRows(stations, [actions], { search: 'borrar', formatters: es })).toEqual([])
    })

    it('ignores case and accents', () => {
      expect(ids(filterRows(stations, columns, { search: 'JALON', formatters: es }))).toEqual(['a'])
      expect(ids(filterRows(stations, columns, { search: 'avila', formatters: es }))).toEqual(['d'])
    })

    it('requires every word, in any column', () => {
      expect(
        ids(filterRows(stations, columns, { search: 'ebro zaragoza', formatters: es })),
      ).toEqual(['b'])
      expect(ids(filterRows(stations, columns, { search: 'tajo ebro', formatters: es }))).toEqual(
        [],
      )
    })

    it('matches the formatted text the user sees', () => {
      expect(ids(filterRows(stations, columns, { search: '1234,5', formatters: es }))).toEqual([
        'a',
      ])
    })

    it('skips columns that are not searchable', () => {
      expect(ids(filterRows(stations, columns, { search: 'A001', formatters: es }))).toEqual([])
    })

    it('returns every row for a blank search', () => {
      expect(ids(filterRows(stations, columns, { search: '  ', formatters: es }))).toEqual(
        ids(stations),
      )
    })
  })

  describe('column filters', () => {
    it('keeps the rows whose value is chosen', () => {
      const filters = { basin: ['Tajo', ''] }
      expect(ids(filterRows(stations, columns, { filters, formatters: es }))).toEqual(['c', 'd'])
    })

    it('ignores empty filters and unknown columns', () => {
      const filters = { basin: [], other: ['x'] }
      expect(ids(filterRows(stations, columns, { filters, formatters: es }))).toEqual(ids(stations))
    })

    it('combines filters with the search', () => {
      const filters = { basin: ['Ebro'] }
      expect(
        ids(filterRows(stations, columns, { search: 'grisen', filters, formatters: es })),
      ).toEqual(['a'])
    })
  })

  it('does not mutate the rows', () => {
    const copy = [...stations]
    filterRows(stations, columns, { search: 'ebro', formatters: es })
    expect(stations).toEqual(copy)
  })
})

describe('filterOptions', () => {
  const basin = defined(columns[1])

  it('lists the distinct values with their count, the missing one last', () => {
    expect(filterOptions(stations, basin, { formatters: es })).toEqual([
      { value: 'Ebro', label: 'Ebro', count: 2 },
      { value: 'Tajo', label: 'Tajo', count: 1 },
      { value: '', label: '—', count: 1 },
    ])
  })

  it('labels the values with the column format', () => {
    const flow = defined(columns[2])
    const labels = filterOptions(stations, flow, { formatters: es }).map((option) =>
      option.label.replace(/\s/g, ' '),
    )
    expect(labels).toEqual(['2,0 m³/s', '300,0 m³/s', '1234,5 m³/s', '—'])
  })

  it('returns nothing for no rows', () => {
    expect(filterOptions([], basin, { formatters: es })).toEqual([])
  })
})

function defined<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('missing fixture')
  return value
}
