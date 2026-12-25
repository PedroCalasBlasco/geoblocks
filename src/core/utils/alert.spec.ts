import { describe, expect, it } from 'vitest'
import { ALERT_LEVELS, isAlertLevel } from './alert'

describe('ALERT_LEVELS', () => {
  it('goes from the least to the most severe', () => {
    expect(ALERT_LEVELS).toEqual(['normal', 'amarillo', 'naranja', 'rojo'])
  })
})

describe('isAlertLevel', () => {
  it.each(['normal', 'amarillo', 'naranja', 'rojo'])('accepts %s', (level) => {
    expect(isAlertLevel(level)).toBe(true)
  })

  it.each(['Rojo', 'red', '', null, 3, undefined])('rejects %j', (value) => {
    expect(isAlertLevel(value)).toBe(false)
  })
})
