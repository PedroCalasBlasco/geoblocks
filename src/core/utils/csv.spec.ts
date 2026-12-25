import { afterEach, describe, expect, it, vi } from 'vitest'
import { csvDate, csvNumber, csvSeparators, csvText, downloadCsv, joinCsv } from './csv'

describe('csvSeparators', () => {
  it('uses semicolon and decimal comma for Spanish', () => {
    expect(csvSeparators('es-ES')).toEqual({ separator: ';', decimal: ',' })
  })

  it('uses comma and decimal point for English', () => {
    expect(csvSeparators('en-GB')).toEqual({ separator: ',', decimal: '.' })
  })

  it('derives the column separator from a fixed decimal separator', () => {
    expect(csvSeparators('es-ES', { decimalSeparator: '.' })).toEqual({
      separator: ',',
      decimal: '.',
    })
  })

  it('keeps an explicit column separator', () => {
    expect(csvSeparators('es-ES', { separator: '\t' })).toEqual({ separator: '\t', decimal: ',' })
  })

  it('throws when both separators match', () => {
    expect(() => csvSeparators('es-ES', { separator: ',' })).toThrow(/separador/)
  })
})

describe('csvText', () => {
  it.each([
    ['Zaragoza', 'Zaragoza'],
    ['Ebro; Zaragoza', '"Ebro; Zaragoza"'],
    ['dice "hola"', '"dice ""hola"""'],
    ['dos\nlíneas', '"dos\nlíneas"'],
  ])('escapes %j as %j', (text, expected) => {
    expect(csvText(text, ';')).toBe(expected)
  })

  it.each(['=SUM(A1)', '+1', '-1', '@cmd'])('neutralises the formula %j', (text) => {
    expect(csvText(text, ';')).toBe(`'${text}`)
  })
})

describe('csvNumber', () => {
  it.each([
    [1234.5, ',', '1234,5'],
    [1234.5, '.', '1234.5'],
    [0.1 + 0.2, '.', '0.3'],
    [-2, ',', '-2'],
  ] as const)('writes %d with %j as %j', (value, decimal, expected) => {
    expect(csvNumber(value, decimal)).toBe(expected)
  })

  it.each([null, undefined, Number.NaN, Infinity])('leaves %j empty', (value) => {
    expect(csvNumber(value, ',')).toBe('')
  })
})

describe('csvDate', () => {
  const date = new Date(2026, 11, 22, 6, 5, 9)

  it('writes local time without seconds by default', () => {
    expect(csvDate(date)).toBe('2026-12-22 06:05')
  })

  it('adds the seconds when asked', () => {
    expect(csvDate(date.getTime(), true)).toBe('2026-12-22 06:05:09')
  })

  it.each([null, undefined, Number.NaN])('leaves %j empty', (value) => {
    expect(csvDate(value)).toBe('')
  })
})

describe('joinCsv', () => {
  it('joins cells with the separator and rows with CRLF', () => {
    expect(
      joinCsv(
        [
          ['a', 'b'],
          ['1', '2'],
        ],
        ';',
      ),
    ).toBe('a;b\r\n1;2')
  })
})

// jsdom no implementa Blob.arrayBuffer(); FileReader sí.
function readBytes(blob: Blob): Promise<ArrayBuffer> {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as ArrayBuffer)
    reader.readAsArrayBuffer(blob)
  })
}

describe('downloadCsv', () => {
  afterEach(() => vi.restoreAllMocks())

  it('downloads a BOM-prefixed file with the .csv extension', async () => {
    const createObjectURL = vi.fn((_blob: Blob) => 'blob:csv')
    URL.createObjectURL = createObjectURL
    URL.revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    downloadCsv('a;b', 'datos')

    const blob = createObjectURL.mock.calls[0]![0]
    const bytes = new Uint8Array(await readBytes(blob))
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    expect(blob.type).toBe('text/csv;charset=utf-8')
    const link = click.mock.contexts[0] as HTMLAnchorElement
    expect(link.download).toBe('datos.csv')
    expect(link.href).toBe('blob:csv')
  })
})
