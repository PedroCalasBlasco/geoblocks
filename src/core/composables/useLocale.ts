import { computed, inject, provide, ref, watch, type InjectionKey, type Ref } from 'vue'
import type { Locale as DateFnsLocale } from 'date-fns'
import { enGB as dateFnsEnGB, enUS as dateFnsEnUS, es as dateFnsEs } from 'date-fns/locale'
import { en, enUS, es, type MessageKey, type Messages } from '@/core/i18n/messages'
import { createTranslator, type MessageParams } from '@/core/i18n/translate'
import {
  formatArea,
  formatDate,
  formatDuration,
  formatLength,
  formatNumber,
  formatUnit,
  type DateFormat,
  type FormatDurationOptions,
  type FormatNumberOptions,
  type MeasureUnit,
  type UnitSystem,
} from '@/core/utils/format'
import { setWarningLocale } from '@/core/utils/warn'

/**
 * Código de idioma: `'es'`, `'en'` (británico) y `'en-US'` vienen incluidos;
 * el resto los define el proyecto.
 */
export type LocaleCode = 'es' | 'en' | 'en-US' | 'ca' | 'eu' | 'gl' | (string & {})

/** Todo lo que necesita un idioma. */
export interface LocaleDefinition {
  /** Etiqueta BCP 47 para `Intl` (p. ej. `'ca-ES'`). */
  intl: string
  /** Textos; las claves que falten caen al español. */
  messages: Partial<Messages>
  /** Locale de date-fns, para los patrones `{ pattern }` de `formatDate`. Sin él, inglés. */
  dateFns?: DateFnsLocale
}

const BUILT_IN_LOCALES: Record<'es' | 'en' | 'en-US', LocaleDefinition> = {
  es: { intl: 'es-ES', messages: es, dateFns: dateFnsEs },
  // en-GB y no en-US: día antes que mes y reloj de 24 horas, como en el resto de Europa.
  en: { intl: 'en-GB', messages: en, dateFns: dateFnsEnGB },
  // Mes antes que día, reloj de 12 horas, semana desde el domingo y ortografía americana.
  'en-US': { intl: 'en-US', messages: enUS, dateFns: dateFnsEnUS },
}

export interface LocaleContext {
  /** Idioma activo. */
  locale: Readonly<Ref<LocaleCode>>
  /** Etiqueta BCP 47 del idioma activo (p. ej. `'es-ES'`), para usar `Intl` directamente. */
  intlLocale: Readonly<Ref<string>>
  /**
   * Locale de date-fns del idioma activo (`undefined` si el idioma no lo
   * define), para leer o interpretar fechas con sus patrones (`P`, `p`...) y
   * saber en qué día empieza la semana.
   */
  dateFnsLocale: Readonly<Ref<DateFnsLocale | undefined>>
  /** Cambia el idioma; uno no definido cae al español. */
  setLocale: (locale: LocaleCode) => void
  /**
   * Texto de la librería en el idioma activo, con `{parámetros}` sustituidos.
   * Si el texto tiene formas plurales, `count` elige la que toca con
   * `Intl.PluralRules`, y un `{count}` numérico sale formateado ("12.500").
   *
   * @example
   * ```ts
   * t('search.results', { count: 1 }) // "1 resultado"
   * ```
   */
  t: (key: MessageKey, params?: MessageParams) => string
  formatNumber: (
    value: number | null | undefined,
    options?: Omit<FormatNumberOptions, 'locale'>,
  ) => string
  formatDate: (
    date: Date | number | null | undefined,
    format?: DateFormat,
    options?: { timeZone?: string },
  ) => string
  formatDuration: (
    milliseconds: number | null | undefined,
    options?: Omit<FormatDurationOptions, 'locale'>,
  ) => string
  formatUnit: (
    value: number | null | undefined,
    unit: MeasureUnit | (string & {}),
    options?: Omit<FormatNumberOptions, 'locale'>,
  ) => string
  /** Longitud en metros, en m o km según su tamaño ("850 m", "12,3 km"); o en ft y mi. */
  formatLength: (meters: number | null | undefined, options?: { units?: UnitSystem }) => string
  /** Superficie en m², en m², ha o km² según su tamaño ("850 m²", "2,5 ha"); o en ft², ac y mi². */
  formatArea: (squareMeters: number | null | undefined, options?: { units?: UnitSystem }) => string
}

const LOCALE_INJECTION_KEY: InjectionKey<LocaleContext> = Symbol('gb-locale')

function createLocaleContext(
  initial: LocaleCode,
  locales: Record<string, LocaleDefinition>,
): LocaleContext {
  const locale = ref<LocaleCode>(initial)
  const definition = computed(() => locales[locale.value] ?? BUILT_IN_LOCALES.es)
  const intlLocale = computed(() => definition.value.intl)
  // Un traductor por idioma: crear sus reglas de plural en cada t() costaría en listas largas.
  const translator = computed(() => createTranslator(definition.value.messages, intlLocale.value))

  return {
    locale,
    intlLocale,
    dateFnsLocale: computed(() => definition.value.dateFns),
    setLocale: (next) => {
      locale.value = next
    },
    t: (key, params) => translator.value(key, params),
    formatNumber: (value, options) => formatNumber(value, { ...options, locale: intlLocale.value }),
    formatDate: (date, format, options) =>
      formatDate(date, format, {
        ...options,
        locale: intlLocale.value,
        dateFnsLocale: definition.value.dateFns,
      }),
    formatDuration: (milliseconds, options) =>
      formatDuration(milliseconds, { ...options, locale: intlLocale.value }),
    formatUnit: (value, unit, options) =>
      formatUnit(value, unit, { ...options, locale: intlLocale.value }),
    formatLength: (meters, options) =>
      formatLength(meters, { ...options, locale: intlLocale.value }),
    formatArea: (squareMeters, options) =>
      formatArea(squareMeters, { ...options, locale: intlLocale.value }),
  }
}

/**
 * Crea y provee el idioma de los componentes descendientes. Llámalo una vez
 * en la raíz de la app. `es`, `en` y `en-US` vienen incluidos; otro idioma
 * (ca, eu, gl...) se añade con `locales`, y las claves que no traduzca caen al
 * español. Los avisos de consola de la librería siguen también a este idioma.
 *
 * @example
 * ```ts
 * import { ca } from 'date-fns/locale'
 * provideLocale('ca', {
 *   locales: { ca: { intl: 'ca-ES', dateFns: ca, messages: { 'legend.title': 'Llegenda' } } },
 * })
 * ```
 */
export function provideLocale(
  initial: LocaleCode = 'es',
  options: { locales?: Record<string, LocaleDefinition> } = {},
): LocaleContext {
  const locales: Record<string, LocaleDefinition> = { ...BUILT_IN_LOCALES, ...options.locales }
  const context = createLocaleContext(initial, locales)
  provide(LOCALE_INJECTION_KEY, context)
  watch(context.locale, (code) => followWithWarnings(locales[code]), { immediate: true })
  return context
}

/** Pasa el idioma a los avisos de consola, que no ven el contexto de Vue. */
function followWithWarnings(definition: LocaleDefinition | undefined): void {
  const { messages, intl } = definition ?? BUILT_IN_LOCALES.es
  setWarningLocale(messages, intl)
}

/** Contexto por defecto (español) para componentes usados sin `provideLocale`. */
let defaultContext: LocaleContext | undefined

/**
 * Idioma activo y formateadores ligados a él. Sin `provideLocale` en el
 * árbol, devuelve un contexto fijo en español: los componentes funcionan
 * igual sin configurar nada.
 */
export function useLocale(): LocaleContext {
  const provided = inject(LOCALE_INJECTION_KEY, null)
  if (provided) return provided
  defaultContext ??= createLocaleContext('es', BUILT_IN_LOCALES)
  return defaultContext
}
