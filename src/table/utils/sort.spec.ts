import { describe, expect, it } from 'vitest'
import type { TableColumn } from '@/table/types/table'
import { nextSort, sortRows } from './sort'

interface Row {
  id: number
  name: string | null
  flow: number | null
  date?: Date
}

const rows: Row[] = [
  { id: 1, name: 'Ávila', flow: 3.1 },
  { id: 2, name: 'Zamora', flow: null },
  { id: 3, name: 'avilés', flow: 12 },
  { id: 4, name: null, flow: 7.4 },
  { id: 5, name: 'Estación 10', flow: 12 },
  { id: 6, name: 'Estación 9', flow: 0 },
]

const columns: TableColumn<Row>[] = [
  { id: 'name', label: 'Nombre', field: 'name' },
  { id: 'flow', label: 'Caudal', field: 'flow' },
  { id: 'label', label: 'Etiqueta', value: (row) => `${row.id}` },
]

function ids(sorted: Row[]): number[] {
  return sorted.map((row) => row.id)
}

describe('sortRows', () => {
  it('sorts alert levels by severity with cell alert', () => {
    const levels = [
      { id: 1, level: 'naranja' },
      { id: 2, level: 'normal' },
      { id: 3, level: 'rojo' },
      { id: 4, level: 'amarillo' },
    ]
    const level: TableColumn<(typeof levels)[number]> = {
      id: 'level',
      label: 'Aviso',
      field: 'level',
      cell: 'alert',
    }
    const sorted = sortRows(levels, [level], { column: 'level', direction: 'desc' })
    expect(sorted.map((row) => row.level)).toEqual(['rojo', 'naranja', 'amarillo', 'normal'])
    // Sin cell: 'alert', es texto y va por orden alfabético.
    const text = sortRows(levels, [{ ...level, cell: undefined }], {
      column: 'level',
      direction: 'asc',
    })
    expect(text.map((row) => row.level)).toEqual(['amarillo', 'naranja', 'normal', 'rojo'])
  })

  it('sorts numbers as numbers, with missing values last', () => {
    expect(ids(sortRows(rows, columns, { column: 'flow', direction: 'asc' }))).toEqual([
      6, 1, 4, 3, 5, 2,
    ])
  })

  it('keeps missing values last when descending', () => {
    expect(ids(sortRows(rows, columns, { column: 'flow', direction: 'desc' }))).toEqual([
      3, 5, 4, 1, 6, 2,
    ])
  })

  it('is stable: equal values keep their order', () => {
    const sorted = sortRows(rows, columns, { column: 'flow', direction: 'desc' })
    expect(ids(sorted).slice(0, 2)).toEqual([3, 5])
  })

  it('compares text with the language: accents, case and numbers inside', () => {
    expect(ids(sortRows(rows, columns, { column: 'name', direction: 'asc' }))).toEqual([
      1, 3, 6, 5, 2, 4,
    ])
  })

  it('sorts by the value function of the column', () => {
    expect(ids(sortRows(rows, columns, { column: 'label', direction: 'desc' }))).toEqual([
      6, 5, 4, 3, 2, 1,
    ])
  })

  it('compares dates by their time', () => {
    const dated: Row[] = [
      { id: 1, name: 'a', flow: 0, date: new Date('2026-03-01') },
      { id: 2, name: 'b', flow: 0, date: new Date('2025-12-31') },
    ]
    const byDate: TableColumn<Row>[] = [{ id: 'date', label: 'Fecha', field: 'date' }]
    expect(ids(sortRows(dated, byDate, { column: 'date', direction: 'asc' }))).toEqual([2, 1])
  })

  it('returns a copy, in the same order, without a sort or with an unknown column', () => {
    const unsorted = sortRows(rows, columns, null)
    expect(unsorted).toEqual(rows)
    expect(unsorted).not.toBe(rows)
    expect(ids(sortRows(rows, columns, { column: 'missing', direction: 'asc' }))).toEqual(ids(rows))
  })

  it('does not change the original array', () => {
    const copy = [...rows]
    sortRows(rows, columns, { column: 'flow', direction: 'asc' })
    expect(rows).toEqual(copy)
  })
})

describe('nextSort', () => {
  it.each([
    [null, 'name', { column: 'name', direction: 'asc' }],
    [{ column: 'name', direction: 'asc' }, 'name', { column: 'name', direction: 'desc' }],
    [{ column: 'name', direction: 'desc' }, 'name', null],
    [{ column: 'name', direction: 'desc' }, 'flow', { column: 'flow', direction: 'asc' }],
  ] as const)('from %o, clicking %s gives %o', (current, column, expected) => {
    expect(nextSort(current, column)).toEqual(expected)
  })
})
