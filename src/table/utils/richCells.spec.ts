import { describe, expect, it } from 'vitest'
import type { TableColumn } from '@/table/types/table'
import {
  barFraction,
  barScale,
  cellType,
  columnExtents,
  hasTextValue,
  isRichCell,
  isSeries,
  safeHref,
  sparklineScale,
} from './richCells'

interface Row {
  flow: number | null
  series: (number | null)[]
}

const rows: Row[] = [
  { flow: 12, series: [1, 5, null] },
  { flow: -3, series: [8, 2] },
  { flow: null, series: [] },
]

function column(cell: TableColumn<Row>['cell'], field: keyof Row = 'flow'): TableColumn<Row> {
  return { id: field, label: field, field, cell }
}

describe('cellType and isRichCell', () => {
  it.each([
    [undefined, 'text', false],
    ['text', 'text', false],
    ['badge', 'badge', true],
    [{ type: 'bar' }, 'bar', true],
    [{ type: 'link', href: () => '/' }, 'link', true],
    [{ type: 'actions', actions: [] }, 'actions', true],
  ] as const)('reads %j as %s', (cell, type, isRich) => {
    expect(cellType(column(cell))).toBe(type)
    expect(isRichCell(column(cell))).toBe(isRich)
  })
})

describe('hasTextValue', () => {
  it.each([
    [undefined, true],
    ['badge', true],
    ['alert', true],
    [{ type: 'bar' }, true],
    ['sparkline', false],
    [{ type: 'sparkline', scale: 'column' }, false],
    [{ type: 'actions', actions: [] }, false],
  ] as const)('%j has a text value: %s', (cell, expected) => {
    expect(hasTextValue(column(cell))).toBe(expected)
  })
})

describe('isSeries', () => {
  it.each([
    [[1, null, 2], true],
    [[], true],
    [[1, '2'], false],
    ['1,2', false],
    [null, false],
  ])('%j is a series: %s', (value, expected) => {
    expect(isSeries(value)).toBe(expected)
  })
})

describe('columnExtents', () => {
  it('measures bars without a fixed scale and sparklines on a column scale', () => {
    const extents = columnExtents(rows, [
      column('bar'),
      column({ type: 'sparkline', scale: 'column' }, 'series'),
    ])
    expect(extents).toEqual({ flow: { min: -3, max: 12 }, series: { min: 1, max: 8 } })
  })

  it('skips columns that do not need it', () => {
    expect(
      columnExtents(rows, [
        column({ type: 'bar', min: 0, max: 100 }),
        column('sparkline', 'series'),
        column(undefined),
      ]),
    ).toEqual({})
  })

  it('has no entry for a column without numbers', () => {
    expect(columnExtents([{ flow: null, series: [] }], [column('bar')])).toEqual({})
  })
})

describe('barScale and barFraction', () => {
  it('goes from zero to the column maximum by default', () => {
    expect(barScale({}, { min: 2, max: 40 })).toEqual({ min: 0, max: 40 })
  })

  it('starts at a negative minimum and takes fixed ends', () => {
    expect(barScale({}, { min: -5, max: 40 })).toEqual({ min: -5, max: 40 })
    expect(barScale({ max: 100 }, { min: 2, max: 40 })).toEqual({ min: 0, max: 100 })
  })

  it.each([
    [25, 0.25],
    [0, 0],
    [150, 1],
    [-10, 0],
  ])('fills %d as %d of 0–100', (value, fraction) => {
    expect(barFraction(value, { min: 0, max: 100 })).toBe(fraction)
  })

  it('fills nothing on an empty scale', () => {
    expect(barFraction(5, { min: 0, max: 0 })).toBe(0)
  })
})

describe('sparklineScale', () => {
  it('only keeps fixed ends on a row scale', () => {
    expect(sparklineScale({ min: 0 }, { min: 1, max: 8 })).toEqual({ min: 0, max: undefined })
  })

  it('fills the missing ends from the column on a column scale', () => {
    expect(sparklineScale({ scale: 'column', min: 0 }, { min: 1, max: 8 })).toEqual({
      min: 0,
      max: 8,
    })
  })
})

describe('safeHref', () => {
  it.each([
    'https://saih.example/estacion/3E01',
    'http://example.com',
    'mailto:avisos@example.com',
    'tel:+34900000000',
    '/estaciones/3E01',
    'ficha.html?id=1',
  ])('keeps %s', (url) => {
    expect(safeHref(url)).toBe(url)
  })

  it.each(['javascript:alert(1)', ' JavaScript:alert(1)', 'data:text/html,x', '', 42, null])(
    'rejects %j',
    (value) => {
      expect(safeHref(value)).toBeNull()
    },
  )
})
