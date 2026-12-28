import { describe, expect, it } from 'vitest'
import { en, enUS, es, type Message, type MessageKey } from './messages'

/** Categorías plurales de `Intl.PluralRules`. */
const PLURAL_CATEGORIES: readonly string[] = ['zero', 'one', 'two', 'few', 'many', 'other']

/** Todos los textos de un mensaje: el texto fijo o cada forma plural. */
function formsOf(message: Message): string[] {
  return typeof message === 'string' ? [message] : Object.values(message)
}

/** Texto de referencia de un mensaje: el fijo o la forma `other`. */
function mainForm(message: Message): string {
  return typeof message === 'string' ? message : message.other
}

/**
 * Nombres de los parámetros `{nombre}` de un mensaje, sin repetir y
 * ordenados. En uno plural, los de todas sus formas: una forma puede no usar
 * `{count}` ("un resultado").
 */
function paramsOf(message: Message): string[] {
  const names = formsOf(message).flatMap((text) =>
    [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? ''),
  )
  return [...new Set(names)].sort()
}

/** Puntuación final que cambia la lectura: punto, puntos suspensivos, dos puntos... */
function endingOf(message: Message): string {
  return mainForm(message).match(/[.…:!?]$/)?.[0] ?? ''
}

/** Claves con formas plurales en un idioma. */
function pluralKeys(messages: Record<MessageKey, Message>): MessageKey[] {
  return keys.filter((key) => typeof messages[key] !== 'string')
}

/**
 * Claves que se escriben igual en los dos idiomas: patrones sin palabras,
 * siglas, puntos cardinales y palabras que coinciden ("Normal", "No", "Zoom").
 * Cualquier otra clave igual al español es un texto sin traducir.
 */
const SAME_IN_BOTH: readonly MessageKey[] = [
  'dayInterval.intervalLabel',
  'chart.describeCenter',
  'windRose.n',
  'windRose.nne',
  'windRose.ne',
  'windRose.ene',
  'windRose.e',
  'windRose.ese',
  'windRose.se',
  'windRose.sse',
  'windRose.s',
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
  'reservoir.currentLegend',
  'seasonal.percentile',
  'seasonal.band',
  'seasonal.currentLegend',
  'anomaly.normal',
  'flowDuration.period',
  'flowDuration.quantileLabel',
  'rating.validRange',
  'dates.rangeValue',
  'detail.level.normal',
  'detail.referenceValue',
]

const keys = Object.keys(es) as MessageKey[]

describe('messages', () => {
  describe.each([
    ['es', es],
    ['en', en],
  ] as const)('%s plural messages', (_, messages) => {
    it('use only Intl.PluralRules categories and always define other', () => {
      const wrong = pluralKeys(messages).filter((key) => {
        const message = messages[key]
        if (typeof message === 'string') return false
        const categories = Object.keys(message)
        return (
          !categories.includes('other') ||
          categories.some((category) => !PLURAL_CATEGORIES.includes(category))
        )
      })
      expect(wrong).toEqual([])
    })

    it('use the same parameters in every form', () => {
      const wrong = pluralKeys(messages).filter((key) => {
        const forms = formsOf(messages[key]).map((text) => paramsOf(text).join())
        return new Set(forms).size > 1
      })
      expect(wrong).toEqual([])
    })
  })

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
      const identical = keys.filter((key) => JSON.stringify(en[key]) === JSON.stringify(es[key]))
      expect(identical.sort()).toEqual([...SAME_IN_BOTH].sort())
    })

    it('has no empty text nor stray whitespace', () => {
      const wrong = keys.filter((key) =>
        formsOf(en[key]).some((text) => text.trim() === '' || text !== text.trim()),
      )
      expect(wrong).toEqual([])
    })
  })

  describe('en-US', () => {
    it('defines the keys of es with the parameters of en', () => {
      expect(Object.keys(enUS).sort()).toEqual([...keys].sort())
      const wrong = keys.filter((key) => paramsOf(enUS[key]).join() !== paramsOf(en[key]).join())
      expect(wrong).toEqual([])
    })

    it('uses American spelling', () => {
      const british = keys.filter((key) =>
        formsOf(enUS[key]).some((text) => /\b(centre|centred|colour)/i.test(text)),
      )
      expect(british).toEqual([])
    })
  })
})
