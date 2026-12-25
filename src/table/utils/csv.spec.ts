import { describe, expect, it } from 'vitest'
import type { TableColumn } from '@/table/types/table'
import { tableToCsv } from './csv'

interface Reading {
  name: string
  flow: number | null
  level: number
  at: Date
  day: string
  note?: string
}

const rows: Reading[] = [
  {
    name: 'Ebro; Zaragoza',
    flow: 1234.5,
    level: 2.25,
    at: new Date(2026, 11, 22, 6, 0),
    day: '2026-12-22T10:00:00',
    note: '=1+1',
  },
  {
    name: 'Tajo',
    flow: null,
    level: 3,
    at: new Date(2026, 11, 22, 7, 30),
    day: '2026-12-21T10:00:00',
  },
]

const columns: TableColumn<Reading>[] = [
  { id: 'name', label: 'Estación', field: 'name' },
  { id: 'flow', label: 'Caudal', field: 'flow', format: { unit: 'm³/s', decimals: 1 } },
  { id: 'level', label: 'Nivel', field: 'level', format: 'number' },
  { id: 'at', label: 'Lectura', field: 'at', format: 'datetime' },
  { id: 'day', label: 'Día', field: 'day', format: 'date' },
  { id: 'note', label: 'Nota', field: 'note' },
]

describe('tableToCsv', () => {
  it('writes Spanish CSV with the unit in the header and raw values', () => {
    expect(tableToCsv(rows, columns).split('\r\n')).toEqual([
      'Estación;Caudal (m³/s);Nivel;Lectura;Día;Nota',
      '"Ebro; Zaragoza";1234,5;2,25;2026-12-22 06:00;2026-12-22;\'=1+1',
      'Tajo;;3;2026-12-22 07:30;2026-12-21;',
    ])
  })

  it('uses comma and decimal point in English', () => {
    const [, first] = tableToCsv(rows, columns, { locale: 'en-GB' }).split('\r\n')
    expect(first).toBe("Ebro; Zaragoza,1234.5,2.25,2026-12-22 06:00,2026-12-22,'=1+1")
  })

  it('keeps explicit separators', () => {
    const [header] = tableToCsv(rows, columns, { separator: '\t' }).split('\r\n')
    expect(header).toBe('Estación\tCaudal (m³/s)\tNivel\tLectura\tDía\tNota')
  })

  it('infers numbers and dates without a format', () => {
    const plain: TableColumn<Reading>[] = [
      { id: 'level', label: 'Nivel', field: 'level' },
      { id: 'at', label: 'Lectura', field: 'at' },
    ]
    expect(tableToCsv(rows.slice(0, 1), plain).split('\r\n')[1]).toBe('2,25;2026-12-22 06:00')
  })

  it('skips sparkline columns', () => {
    const csv = tableToCsv(
      [{ name: 'Tajo', series: [1, 2] }],
      [
        { id: 'name', label: 'Estación', field: 'name' },
        { id: 'series', label: 'Serie', field: 'series', cell: 'sparkline' },
      ],
    )
    expect(csv).toBe('Estación\r\nTajo')
  })

  it('skips actions columns', () => {
    const csv = tableToCsv(
      [{ name: 'Tajo' }],
      [
        { id: 'name', label: 'Estación', field: 'name' },
        { id: 'actions', label: 'Acciones', cell: { type: 'actions', actions: [] } },
      ],
    )
    expect(csv).toBe('Estación\r\nTajo')
  })

  it('writes only the header for no rows', () => {
    expect(tableToCsv([], columns.slice(0, 2))).toBe('Estación;Caudal (m³/s)')
  })
})
