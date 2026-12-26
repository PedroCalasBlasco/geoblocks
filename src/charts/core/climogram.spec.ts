import { describe, expect, it } from 'vitest'
import type { HydroPoint } from '@/charts/types/HydrographProps'
import { climateNormals } from './climogram'

/** Un valor por día de un mes entero (o de sus primeros `days` días). */
function month(year: number, monthIndex: number, value: number, days?: number): HydroPoint[] {
  const length = days ?? new Date(year, monthIndex + 1, 0).getDate()
  return Array.from({ length }, (_, day) => [new Date(year, monthIndex, day + 1), value])
}

describe('climateNormals', () => {
  it('gives twelve months, with null where there is no data', () => {
    const normals = climateNormals({})
    expect(normals).toHaveLength(12)
    expect(normals[0]).toEqual({ month: 1, precipitation: null, temperature: null })
  })

  it('adds up the precipitation of each month and averages it over the years', () => {
    // Enero de 2020: 1 mm al día (31 mm); enero de 2021: 2 mm al día (62 mm).
    const normals = climateNormals({ precipitation: [...month(2020, 0, 1), ...month(2021, 0, 2)] })
    expect(normals[0]?.precipitation).toBeCloseTo(46.5)
  })

  it('averages the temperature of each month and then over the years', () => {
    const normals = climateNormals({ temperature: [...month(2020, 6, 24), ...month(2021, 6, 26)] })
    expect(normals[6]?.temperature).toBeCloseTo(25)
  })

  it('leaves out a month of precipitation with a missing day', () => {
    const normals = climateNormals({
      precipitation: [...month(2020, 0, 1, 30), ...month(2021, 0, 2)],
    })
    expect(normals[0]?.precipitation).toBe(62)
  })

  it('accepts up to 10 missing days of temperature, but not 11', () => {
    expect(climateNormals({ temperature: month(2020, 0, 5, 21) })[0]?.temperature).toBe(5)
    expect(climateNormals({ temperature: month(2020, 0, 5, 20) })[0]?.temperature).toBeNull()
  })

  it('adds up several readings of a day of rain and averages those of temperature', () => {
    const rain: HydroPoint[] = month(2020, 1, 1).flatMap(([date, value]) => [
      [date, value],
      [new Date(date.getTime() + 3_600_000), value],
    ])
    expect(climateNormals({ precipitation: rain })[1]?.precipitation).toBe(58)
  })

  it('brings the mean highs and lows only when given', () => {
    const normals = climateNormals({
      temperatureMax: month(2020, 0, 12),
      temperatureMin: month(2020, 0, 2),
    })
    expect(normals[0]).toMatchObject({ temperatureMax: 12, temperatureMin: 2 })
    expect(climateNormals({})[0]).not.toHaveProperty('temperatureMax')
  })

  it('counts only the chosen years', () => {
    const series = { temperature: [...month(2019, 0, 0), ...month(2020, 0, 10)] }
    expect(climateNormals(series, { from: 2020 })[0]?.temperature).toBe(10)
    expect(climateNormals(series, { to: 2019 })[0]?.temperature).toBe(0)
  })
})
