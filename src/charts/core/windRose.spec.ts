import { describe, expect, it } from 'vitest'
import {
  speedClassIndex,
  WIND_CALM,
  WIND_SPEED_CLASSES,
  windRoseTable,
  windSector,
  type WindObservation,
} from './windRose'

describe('windSector', () => {
  it.each([
    [0, 16, 0],
    [11.24, 16, 0],
    [11.25, 16, 1],
    [348.75, 16, 0],
    [348.74, 16, 15],
    [359.9, 16, 0],
    [360, 16, 0],
    [-10, 16, 0],
    [-12, 16, 15],
    [725, 16, 0],
    [90, 16, 4],
    [270, 16, 12],
    [22.49, 8, 0],
    [22.5, 8, 1],
    [180, 8, 4],
  ])('puts %s° among %i sectors in sector %i', (direction, sectors, expected) => {
    expect(windSector(direction, sectors)).toBe(expected)
  })
})

describe('speedClassIndex', () => {
  const classes = WIND_SPEED_CLASSES['m/s']

  it.each([
    [0, 0],
    [1.99, 0],
    [2, 1],
    [9.99, 4],
    [10, 5],
    [40, 5],
    [-1, 0],
  ])('puts %s m/s in class %i', (speed, expected) => {
    expect(speedClassIndex(speed, classes)).toBe(expected)
  })
})

describe('windRoseTable', () => {
  const observations: WindObservation[] = [
    { direction: 0, speed: 1 }, // N, clase 0
    { direction: 5, speed: 3 }, // N, clase 1
    { direction: 90, speed: 3 }, // E, clase 1
    { direction: 270, speed: 12 }, // O, clase 5
    { direction: 180, speed: 0.2 }, // calma
    { direction: null, speed: 0 }, // calma sin dirección
    { direction: null, speed: 5 }, // sin dirección y no calma: fuera
    { direction: 90, speed: null }, // sin velocidad: fuera
    { direction: 90, speed: -1 }, // velocidad negativa: fuera
    { direction: Number.NaN, speed: 4 }, // dirección no válida: fuera
  ]

  it('shares the valid observations between classes, sectors and calms, adding up to 100', () => {
    const { frequencies, calm, count } = windRoseTable(observations)
    expect(count).toBe(6)
    expect(calm).toBeCloseTo(100 / 3)
    expect(frequencies).toHaveLength(6)
    expect(frequencies[0]?.[0]).toBeCloseTo(100 / 6)
    expect(frequencies[1]?.[0]).toBeCloseTo(100 / 6)
    expect(frequencies[1]?.[4]).toBeCloseTo(100 / 6)
    expect(frequencies[5]?.[12]).toBeCloseTo(100 / 6)
    const total = frequencies.flat().reduce((sum, value) => sum + value, 0) + calm
    expect(total).toBeCloseTo(100)
  })

  it('uses 16 sectors, the m/s classes and a 0.5 m/s calm by default', () => {
    const { frequencies } = windRoseTable(observations)
    expect(frequencies.every((row) => row.length === 16)).toBe(true)
    expect(WIND_CALM['m/s']).toBe(0.5)
  })

  it('takes other sectors, classes and calm threshold', () => {
    const { frequencies, calm, count } = windRoseTable(observations, {
      sectors: 4,
      speedClasses: [0, 5],
      calm: 2,
    })
    expect(count).toBe(6)
    expect(calm).toBeCloseTo(50)
    expect(frequencies).toEqual([
      [expect.closeTo(100 / 6), expect.closeTo(100 / 6), 0, 0],
      [0, 0, 0, expect.closeTo(100 / 6)],
    ])
  })

  it('falls back to the default classes when they are empty', () => {
    expect(windRoseTable(observations, { speedClasses: [] }).frequencies).toHaveLength(6)
  })

  it('gives zeros without valid observations', () => {
    expect(windRoseTable([], { sectors: 8 })).toEqual({
      frequencies: Array.from({ length: 6 }, () => new Array(8).fill(0)),
      calm: 0,
      count: 0,
    })
  })
})
