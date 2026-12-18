import { computed, type ComputedRef, type Ref } from 'vue'
import { useLocale, type LocaleCode } from '@/core/composables/useLocale'
import type { LocalizedText, PlaygroundLanguage } from '../types'

/** Lo que devuelve `usePlaygroundText`. */
export interface PlaygroundText {
  /** Idioma de los textos del playground, según el idioma activo. */
  language: ComputedRef<PlaygroundLanguage>
  /** El texto en el idioma activo. */
  tx: (text: LocalizedText) => string
}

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
 * sale igual en los dos.
 *
 * @param text - Texto en uno o en los dos idiomas.
 * @param language - Idioma en que se quiere.
 * @returns El texto.
 */
export function localize(text: LocalizedText, language: PlaygroundLanguage): string {
  return typeof text === 'string' ? text : text[language]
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
  return { language, tx: (text) => localize(text, language.value) }
}
