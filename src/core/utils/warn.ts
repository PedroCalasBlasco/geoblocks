import type { MessageKey, Messages } from '@/core/i18n/messages'
import { createTranslator, type MessageParams, type Translate } from '@/core/i18n/translate'

/** Prefijo de todos los avisos, para poder filtrarlos en la consola. */
const WARNING_PREFIX = '[GeoBlocks]'

/** Clave de un aviso para el desarrollador: las de `messages.ts` que empiezan por `warn.`. */
export type WarningKey = Extract<MessageKey, `warn.${string}`>

/**
 * Traductor de los avisos. Los avisan funciones puras sin acceso al contexto
 * de Vue, así que siguen al último `provideLocale` (en español hasta que lo haya).
 */
let translateWarning: Translate = createTranslator()

/** Avisos ya dados (clave y parámetros), para no repetirlos en cada render. */
const warned = new Set<string>()

/**
 * Fija el idioma de los avisos. Lo llama `provideLocale` al proveerse y al
 * cambiar de idioma.
 *
 * @param messages - Textos del idioma activo.
 * @param intl - Etiqueta BCP 47 del idioma activo.
 */
export function setWarningLocale(messages: Partial<Messages>, intl: string): void {
  translateWarning = createTranslator(messages, intl)
}

/**
 * Avisa en consola al desarrollador, una sola vez por clave y parámetros, en
 * el idioma activo y con el prefijo `[GeoBlocks]`.
 *
 * @param key - Clave `warn.*` del texto.
 * @param params - Valores de sus `{parámetros}`.
 *
 * @example
 * ```ts
 * warnOnce('warn.iconUnresolved', { icon: 'mdi:waves' })
 * // [GeoBlocks] GBIcon: el icono «mdi:waves» no se ha resuelto...
 * ```
 */
export function warnOnce(key: WarningKey, params?: MessageParams): void {
  const id = `${key}|${JSON.stringify(params ?? {})}`
  if (warned.has(id)) return
  warned.add(id)
  console.warn(`${WARNING_PREFIX} ${translateWarning(key, params)}`)
}

/** Olvida los avisos dados y vuelve al español. Solo para los tests. */
export function resetWarnings(): void {
  warned.clear()
  translateWarning = createTranslator()
}
