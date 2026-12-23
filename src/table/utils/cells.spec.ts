import { describe, expect, it } from 'vitest'
import { formatDate, formatNumber, formatUnit } from '@/core/utils/format'
import type { TableColumn } from '@/table/types/table'
import {
  cellValue,
  columnAlign,
  columnWidth,
  formatCell,
  rowKeyOf,
  type CellFormatters,
} from './cells'

interface Station {
  id: string
  name: string
  flow: number | null
  reading: { date: string }
}

const station: Station = {
  id: '3E01',
  name: 'Talavera',
  flow: 48.25,
  reading: { date: '2026-10-18T06:00:00Z' },
}

/** Los formateadores puros en español, como los de `useLocale()` sin `provideLocale`. */
const es: CellFormatters = {
  formatNumber: (value, options) => formatNumber(value, options),
  formatDate: (date, format, options) => formatDate(date, format, { ...options, timeZone: 'UTC' }),
  formatUnit: (value, unit, options) => formatUnit(value, unit, options),
}

describe('cellValue', () => {
  it('reads the field', () => {
    expect(cellValue(station, { id: 'name', label: 'Nombre', field: 'name' })).toBe('Talavera')
  })

  it('prefers value over field', () => {
    const column: TableColumn<Station> = {
      id: 'date',
      label: 'Fecha',
      field: 'name',
      value: (row) => row.reading.date,
    }
    expect(cellValue(station, column)).toBe('2026-10-18T06:00:00Z')
  })

  it('returns undefined without field or value', () => {
    expect(cellValue(station, { id: 'x', label: 'X' })).toBeUndefined()
  })
})

describe('rowKeyOf', () => {
  it('reads a property or calls a function', () => {
    expect(rowKeyOf(station, 'id')).toBe('3E01')
    expect(rowKeyOf(station, (row) => `${row.id}-${row.name}`)).toBe('3E01-Talavera')
  })

  it('turns other values into text', () => {
    expect(rowKeyOf({ key: true }, 'key')).toBe('true')
  })
})

describe('formatCell', () => {
  it.each([
    [null, undefined],
    [undefined, 'number'],
    ['', 'text'],
  ] as const)('shows %o as a dash', (value, format) => {
    expect(formatCell(value, format, es)).toBe('—')
  })

  describe('without a format', () => {
    it.each([
      [12345.678, '12.345,68'],
      ['Talavera', 'Talavera'],
      [true, 'true'],
    ])('formats %o by its type', (value, expected) => {
      expect(formatCell(value, undefined, es)).toBe(expected)
    })

    it('formats a Date as date and time', () => {
      expect(formatCell(new Date('2026-10-18T06:00:00Z'), undefined, es)).toBe('18/10/2026, 06:00')
    })
  })

  describe('with a format', () => {
    it.each([
      ['text', 1234, '1234'],
      ['number', '12345.5', '12.345,5'],
      ['date', '2026-10-18T06:00:00Z', '18/10/2026'],
      ['datetime', Date.UTC(2026, 9, 18, 6), '18/10/2026, 06:00'],
    ] as const)('%s', (format, value, expected) => {
      expect(formatCell(value, format, es)).toBe(expected)
    })

    it('adds the unit with its usual decimals, or fixed ones', () => {
      expect(formatCell(48.25, { unit: 'm³/s' }, es)).toBe('48,25 m³/s')
      expect(formatCell(48.25, { unit: 'm³/s', decimals: 1 }, es)).toBe('48,3 m³/s')
      expect(formatCell(7, { unit: 'mm', decimals: 1 }, es)).toBe('7,0 mm')
    })

    it('fixes the decimals of a number', () => {
      expect(formatCell(3, { decimals: 2 }, es)).toBe('3,00')
    })

    it('uses a date format of its own', () => {
      expect(formatCell('2026-10-18T06:00:00Z', { date: 'dayMonth' }, es)).toBe('18/10')
    })

    it('shows a dash for values that are not numbers or dates', () => {
      expect(formatCell('n/d', 'number', es)).toBe('—')
      expect(formatCell('nunca', 'date', es)).toBe('—')
    })
  })
})

describe('columnAlign', () => {
  it.each([
    [{}, 'start'],
    [{ format: 'number' }, 'end'],
    [{ format: { unit: 'mm' } }, 'end'],
    [{ format: { decimals: 1 } }, 'end'],
    [{ format: 'date' }, 'start'],
    [{ format: { date: 'date' } }, 'start'],
    [{ format: 'number', align: 'center' }, 'center'],
  ] as const)('aligns %o to %s', (extra, expected) => {
    expect(columnAlign({ id: 'c', label: 'C', ...extra })).toBe(expected)
  })
})

describe('columnWidth', () => {
  it.each([
    [120, '120px'],
    ['20%', '20%'],
    [undefined, undefined],
  ])('turns %o into %o', (width, expected) => {
    expect(columnWidth(width)).toBe(expected)
  })
})
