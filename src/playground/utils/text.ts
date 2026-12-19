import { computed, type ComputedRef, type Ref } from 'vue'
import { useLocale, type LocaleCode } from '@/core/composables/useLocale'
import type { LocalizedText, PlaygroundLanguage } from '../types'

/** Lo que devuelve `usePlaygroundText`. */
export interface PlaygroundText {
  /** Idioma de los textos del playground, según el idioma activo. */
  language: ComputedRef<PlaygroundLanguage>
  /** El texto en el idioma activo, con sus `{clave}` sustituidas por `params`. */
  tx: (text: LocalizedText, params?: TextParams) => string
}

/** Valores que sustituyen las `{clave}` de un texto del playground. */
export type TextParams = Record<string, string | number>

/**
 * Idioma de los textos del playground para un idioma de la librería: los
 * ingleses (`en`, `en-US`...) leen el inglés; el resto, el español.
 *
 * @param locale - Idioma activo de `provideLocale`.
 * @returns `'en'` o `'es'`.
 */
export function playgroundLanguage(locale: LocaleCode): PlaygroundLanguage {
  return locale === 'en' || locale.startsWith('en-') ? 'en' : 'es'
}

/**
 * Un texto del playground en un idioma. Un texto sin traducir (`string`)
 * sale igual en los dos. Los parámetros van dentro del texto (`{clave}`) y
 * no concatenados, porque el orden de las palabras cambia de un idioma a otro.
 *
 * @param text - Texto en uno o en los dos idiomas.
 * @param language - Idioma en que se quiere.
 * @param params - Valores de sus `{clave}`, p. ej. `{ n: 3 }` para `'Parada {n}'`.
 * @returns El texto.
 */
export function localize(
  text: LocalizedText,
  language: PlaygroundLanguage,
  params?: TextParams,
): string {
  const chosen = typeof text === 'string' ? text : text[language]
  if (!params) return chosen
  // Una clave sin valor se queda como está: así se ve el olvido.
  return chosen.replace(/\{(\w+)\}/g, (token, key: string) =>
    key in params ? String(params[key]) : token,
  )
}

/**
 * Textos del playground ligados al idioma activo. `App.vue`, que provee el
 * idioma, pasa su propio `locale`: un componente no ve lo que él mismo provee.
 *
 * @param locale - Idioma activo; por defecto, el de `useLocale()`.
 * @returns El idioma y `tx(texto)`.
 */
export function usePlaygroundText(locale?: Readonly<Ref<LocaleCode>>): PlaygroundText {
  const active = locale ?? useLocale().locale
  const language = computed(() => playgroundLanguage(active.value))
  return { language, tx: (text, params) => localize(text, language.value, params) }
}
