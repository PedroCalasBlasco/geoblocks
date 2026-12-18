import { describe, expect, it } from 'vitest'
import { en, es, type MessageKey } from './messages'

/** Nombres de los parámetros `{nombre}` de un texto, ordenados. */
function paramsOf(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? '').sort()
}

/** Puntuación final que cambia la lectura: punto, puntos suspensivos, dos puntos... */
function endingOf(text: string): string {
  return text.match(/[.…:!?]$/)?.[0] ?? ''
}

/**
 * Claves que se escriben igual en los dos idiomas: patrones sin palabras,
 * siglas, puntos cardinales y palabras que coinciden ("Normal", "No", "Zoom").
 * Cualquier otra clave igual al español es un texto sin traducir.
 */
const SAME_IN_BOTH: readonly MessageKey[] = [
  'dayInterval.intervalLabel',
  'legend.classRange',
  'coordinates.north',
  'coordinates.south',
  'coordinates.east',
  'mapCoordinates.zoom',
  'mapCoordinates.zoomShort',
  'elevationProfile.point',
  'mapSwipe.valueLabeled',
  'featureInfo.no',
  'locate.accuracy',
  'chart.dataX',
  'layout.sectionBadge',
  'hydrograph.band',
  'hydrograph.variableForecast',
  'dates.rangeValue',
  'detail.level.normal',
  'detail.referenceValue',
]

const keys = Object.keys(es) as MessageKey[]

describe('messages', () => {
  describe('en', () => {
    it('defines exactly the keys of es', () => {
      expect(Object.keys(en).sort()).toEqual([...keys].sort())
    })

    it.each(keys)('%s uses the same parameters as es', (key) => {
      expect(paramsOf(en[key])).toEqual(paramsOf(es[key]))
    })

    it.each(keys)('%s ends with the same punctuation as es', (key) => {
      expect(endingOf(en[key])).toBe(endingOf(es[key]))
    })

    it('translates every text except the known identical ones', () => {
      const identical = keys.filter((key) => en[key] === es[key])
      expect(identical.sort()).toEqual([...SAME_IN_BOTH].sort())
    })

    it('has no empty text nor stray whitespace', () => {
      const wrong = keys.filter((key) => en[key].trim() === '' || en[key] !== en[key].trim())
      expect(wrong).toEqual([])
    })
  })
})
