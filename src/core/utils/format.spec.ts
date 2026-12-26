import { describe, expect, it } from 'vitest'
import { enGB, es } from 'date-fns/locale'
import {
  formatArea,
  formatDate,
  formatDuration,
  formatLength,
  formatNumber,
  formatUnit,
  MISSING_VALUE,
} from './format'

/** Espacio duro (U+00A0) que separa número y unidad. */
const NBSP = ' '
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

// Fechas en hora local: los formateadores también trabajan en hora local.
const OCT_18_0605 = new Date(2026, 9, 18, 6, 5)

describe('formatNumber', () => {
  it('writes a negative that rounds to zero as 0, without a minus sign', () => {
    expect(formatNumber(-0.004, { maximumFractionDigits: 1 })).toBe('0')
    expect(formatNumber(-0.04, { maximumFractionDigits: 1 })).toBe('0')
    expect(formatNumber(-0.06, { maximumFractionDigits: 1 })).toBe('-0,1')
  })

  it('usa coma decimal y punto de miles en español', () => {
    expect(formatNumber(12345.678)).toBe('12.345,68')
  })

  it('en español no agrupa los números de 4 cifras (norma CLDR)', () => {
    expect(formatNumber(1234.5)).toBe('1234,5')
  })

  it('usa el locale indicado', () => {
    expect(formatNumber(12345.678, { locale: 'en-GB' })).toBe('12,345.68')
  })

  it('acepta opciones de Intl.NumberFormat', () => {
    expect(formatNumber(3, { minimumFractionDigits: 2 })).toBe('3,00')
  })

  it.each([null, undefined, Number.NaN])('pinta %s como valor ausente', (value) => {
    expect(formatNumber(value)).toBe(MISSING_VALUE)
  })
})

describe('formatDate', () => {
  it.each([
    ['date', '18/10/2026'],
    ['dateMedium', '18 oct 2026'],
    ['time', '06:05'],
    ['datetime', '18/10/2026, 06:05'],
    ['dayMonth', '18/10'],
    ['weekday', 'domingo'],
    ['monthYear', 'octubre de 2026'],
  ] as const)('el preset %s en español da "%s"', (preset, expected) => {
    expect(formatDate(OCT_18_0605, preset)).toBe(expected)
  })

  it('por defecto usa el preset datetime', () => {
    expect(formatDate(OCT_18_0605)).toBe('18/10/2026, 06:05')
  })

  it('traduce los presets con el locale indicado', () => {
    expect(formatDate(OCT_18_0605, 'weekday', { locale: 'en-GB' })).toBe('Sunday')
  })

  it('acepta opciones de Intl.DateTimeFormat', () => {
    expect(formatDate(OCT_18_0605, { hour: '2-digit', hourCycle: 'h23' })).toBe('06')
  })

  it('aplica la zona horaria indicada', () => {
    const utcMidnight = Date.UTC(2026, 9, 18, 0, 0)
    expect(formatDate(utcMidnight, 'time', { timeZone: 'UTC' })).toBe('00:00')
    expect(formatDate(utcMidnight, 'time', { timeZone: 'Europe/Madrid' })).toBe('02:00')
  })

  it('formatea patrones de date-fns con su locale', () => {
    expect(formatDate(OCT_18_0605, { pattern: 'd MMM yyyy' }, { dateFnsLocale: es })).toBe(
      '18 oct 2026',
    )
    expect(formatDate(OCT_18_0605, { pattern: 'd MMM yyyy' }, { dateFnsLocale: enGB })).toBe(
      '18 Oct 2026',
    )
  })

  it('acepta un timestamp numérico', () => {
    expect(formatDate(OCT_18_0605.getTime(), 'date')).toBe('18/10/2026')
  })

  it.each([null, undefined, new Date('no es una fecha')])(
    'pinta %s como valor ausente',
    (value) => {
      expect(formatDate(value)).toBe(MISSING_VALUE)
    },
  )
})

describe('formatDuration', () => {
  it.each([
    [90 * MINUTE, '1 h 30 min'],
    [2 * HOUR, '2 h'],
    [45 * MINUTE, '45 min'],
    [3 * DAY + 4 * HOUR, '3 d 4 h'],
    [0, '0 min'],
  ])('%i ms → "%s"', (milliseconds, expected) => {
    expect(formatDuration(milliseconds)).toBe(expected)
  })

  it('muestra como mucho las 2 unidades mayores y redondea la última', () => {
    // 1 d 5 h 40 min → 1 d 6 h
    expect(formatDuration(DAY + 5 * HOUR + 40 * MINUTE)).toBe('1 d 6 h')
  })

  it('permite más unidades con maxUnits', () => {
    expect(formatDuration(DAY + 5 * HOUR + 40 * MINUTE, { maxUnits: 3 })).toBe('1 d 5 h 40 min')
  })

  it('redondea por debajo de la unidad más pequeña', () => {
    expect(formatDuration(89_000)).toBe('1 min')
    expect(formatDuration(89_000, { smallestUnit: 'second' })).toBe('1 min 29 s')
  })

  it('en estilo largo escribe las unidades y une con "y"', () => {
    expect(formatDuration(90 * MINUTE, { style: 'long' })).toBe('1 hora y 30 minutos')
  })

  it('traduce con el locale indicado', () => {
    expect(formatDuration(90 * MINUTE, { style: 'long', locale: 'en-GB' })).toBe(
      '1 hour and 30 minutes',
    )
  })

  it('conserva el signo de las duraciones negativas', () => {
    expect(formatDuration(-2 * HOUR)).toBe('-2 h')
  })

  it.each([null, undefined, Number.NaN])('pinta %s como valor ausente', (value) => {
    expect(formatDuration(value)).toBe(MISSING_VALUE)
  })
})

describe('formatUnit', () => {
  it('never writes -0 in °C or %', () => {
    expect(formatUnit(-0.04, '°C').replace(/\u00a0/g, ' ')).toBe('0 °C')
    expect(formatUnit(-0.4, '%').replace(/\u00a0/g, ' ')).toBe('0 %')
  })

  it.each([
    [12.345, 'm³/s', `12,35${NBSP}m³/s`],
    [3.25, 'mm', `3,3${NBSP}mm`],
    [1234.567, 'hm³', `1234,57${NBSP}hm³`],
    [2.5, 'm', `2,5${NBSP}m`],
    [2.345, 'km', `2,35${NBSP}km`],
    [850.4, 'm²', `850${NBSP}m²`],
    [2.345, 'ha', `2,35${NBSP}ha`],
    [2.345, 'km²', `2,35${NBSP}km²`],
  ])('formats %f %s as "%s" with the decimals of each unit', (value, unit, expected) => {
    expect(formatUnit(value, unit)).toBe(expected)
  })

  it('takes % in percentage points and follows the locale spacing', () => {
    expect(formatUnit(45.4, '%')).toBe(`45${NBSP}%`)
    expect(formatUnit(45.4, '%', { locale: 'en-GB' })).toBe('45%')
  })

  it('formats °C with the locale spacing', () => {
    expect(formatUnit(12.34, '°C')).toBe(`12,3${NBSP}°C`)
    expect(formatUnit(12.34, '°C', { locale: 'en-GB' })).toBe('12.3°C')
  })

  it('writes an unknown unit as is after the number', () => {
    expect(formatUnit(7, 'l/s')).toBe(`7${NBSP}l/s`)
  })

  it('lets the decimals be changed', () => {
    expect(formatUnit(12.3, 'm³/s', { minimumFractionDigits: 2 })).toBe(`12,30${NBSP}m³/s`)
  })

  it('uses the locale decimal separator', () => {
    expect(formatUnit(12.345, 'm³/s', { locale: 'en-GB' })).toBe(`12.35${NBSP}m³/s`)
  })

  it.each([null, undefined, Number.NaN])('writes %s as a missing value', (value) => {
    expect(formatUnit(value, 'mm')).toBe(MISSING_VALUE)
  })
})

describe('formatLength', () => {
  it.each([
    [0, `0${NBSP}m`],
    [850.4, `850${NBSP}m`],
    [999.4, `999${NBSP}m`],
    [1000, `1${NBSP}km`],
    [1234, `1,23${NBSP}km`],
    [12_345, `12,3${NBSP}km`],
    [123_456, `123${NBSP}km`],
  ])('formats %f m as "%s"', (meters, expected) => {
    expect(formatLength(meters)).toBe(expected)
  })

  it('follows the locale', () => {
    expect(formatLength(12_345, { locale: 'en-GB' })).toBe(`12.3${NBSP}km`)
  })

  it.each([null, undefined, Number.NaN])('writes %s as a missing value', (value) => {
    expect(formatLength(value)).toBe(MISSING_VALUE)
  })
})

describe('formatLength in imperial units', () => {
  it.each([
    [0, `0${NBSP}ft`],
    [100, `328${NBSP}ft`],
    [1609, `5279${NBSP}ft`],
    [1609.344, `1${NBSP}mi`],
    [20_000, `12,4${NBSP}mi`],
  ])('formats %f m as "%s"', (meters, expected) => {
    expect(formatLength(meters, { units: 'imperial' })).toBe(expected)
  })
})

describe('formatArea in imperial units', () => {
  it.each([
    [100, `1076${NBSP}ft²`],
    [4046.8564224, `1${NBSP}ac`],
    [100_000, `24,7${NBSP}ac`],
    [2_589_988.110336, `1${NBSP}mi²`],
    [10_000_000, `3,86${NBSP}mi²`],
  ])('formats %f m² as "%s"', (squareMeters, expected) => {
    expect(formatArea(squareMeters, { units: 'imperial' })).toBe(expected)
  })
})

describe('formatArea', () => {
  it.each([
    [850.4, `850${NBSP}m²`],
    [9999, `9999${NBSP}m²`],
    [10_000, `1${NBSP}ha`],
    [25_000, `2,5${NBSP}ha`],
    [999_000, `99,9${NBSP}ha`],
    [1_000_000, `1${NBSP}km²`],
    [3_456_000, `3,46${NBSP}km²`],
    [345_600_000, `346${NBSP}km²`],
  ])('formats %f m² as "%s"', (squareMeters, expected) => {
    expect(formatArea(squareMeters)).toBe(expected)
  })

  it('follows the locale', () => {
    expect(formatArea(25_000, { locale: 'en-GB' })).toBe(`2.5${NBSP}ha`)
  })

  it.each([null, undefined, Number.NaN])('writes %s as a missing value', (value) => {
    expect(formatArea(value)).toBe(MISSING_VALUE)
  })
})
