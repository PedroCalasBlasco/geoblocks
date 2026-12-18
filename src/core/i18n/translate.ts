import { formatNumber } from '@/core/utils/format'
import { es, type Message, type MessageKey, type Messages } from './messages'

/** Parámetro cuyo valor numérico elige la forma plural y se formatea con el idioma. */
const COUNT_PARAM = 'count'

/** Etiqueta `Intl` del idioma de referencia, el valor por defecto de la librería. */
const DEFAULT_INTL = 'es-ES'

const PARAM_PATTERN = /\{(\w+)\}/g

/** Valores de los `{parámetros}` de un texto. */
export type MessageParams = Record<string, string | number>

/** Devuelve el texto de una clave en un idioma, con sus `{parámetros}` sustituidos. */
export type Translate = (key: MessageKey, params?: MessageParams) => string

/**
 * Elige el texto de un mensaje: un `string` tal cual; uno plural, la forma de
 * la categoría de `count` (`one`, `few`, `other`...) según `pluralRules`, u
 * `other` si esa forma falta o no hay `count`.
 *
 * @param message - Texto fijo o con formas plurales.
 * @param count - Número que decide la forma plural.
 * @param pluralRules - Reglas de plural del idioma activo.
 * @returns La plantilla elegida, aún con sus `{parámetros}`.
 */
export function selectMessage(
  message: Message,
  count: number | undefined,
  pluralRules: Intl.PluralRules,
): string {
  if (typeof message === 'string') return message
  if (count === undefined) return message.other
  return message[pluralRules.select(count)] ?? message.other
}

/**
 * Sustituye los `{parámetros}` de una plantilla. Un `{count}` numérico sale
 * con el formato del idioma; el resto, tal cual. Los parámetros que no se
 * reciben se dejan intactos, para que el hueco se vea.
 *
 * @param template - Texto con `{parámetros}`.
 * @param params - Valores de los parámetros.
 * @param intl - Etiqueta BCP 47 del idioma, para formatear `{count}`.
 * @returns El texto final.
 */
export function interpolate(template: string, params: MessageParams, intl: string): string {
  return template.replace(PARAM_PATTERN, (match, name: string) => {
    if (!(name in params)) return match
    const value = params[name]
    if (name === COUNT_PARAM && typeof value === 'number') {
      return formatNumber(value, { locale: intl })
    }
    return String(value)
  })
}

/**
 * Crea un traductor fijo para un idioma, sin Vue: para usar los textos de la
 * librería fuera de un componente. Las claves que falten en `messages` caen
 * al español; un texto plural elige su forma con `params.count`.
 *
 * @param messages - Textos del idioma. Por defecto, los de español.
 * @param intl - Etiqueta BCP 47 del idioma, para el plural y los números.
 * @returns La función `t(key, params)`.
 *
 * @example
 * ```ts
 * const t = createTranslator(en, 'en-GB')
 * t('search.results', { count: 1250 }) // "1,250 results"
 * ```
 */
export function createTranslator(
  messages: Partial<Messages> = es,
  intl: string = DEFAULT_INTL,
): Translate {
  const pluralRules = new Intl.PluralRules(intl)
  return (key, params) => {
    const message = messages[key] ?? es[key] ?? key
    const count = params?.[COUNT_PARAM]
    const template = selectMessage(
      message,
      typeof count === 'number' ? count : undefined,
      pluralRules,
    )
    return params ? interpolate(template, params, intl) : template
  }
}
