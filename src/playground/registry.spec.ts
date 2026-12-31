import { describe, expect, it } from 'vitest'
import { COMPONENT_CATEGORIES } from './propTypes'
import { registry, type RegistryEntry } from './registry'
import type { LocalizedText } from './types'

/** Ruta y valor de cada texto de una entrada que se muestra en el playground. */
function textsOf(entry: RegistryEntry): [path: string, text: LocalizedText][] {
  const texts: [string, LocalizedText | undefined][] = [
    ['title', entry.title],
    ['description', entry.description],
    ['notes', entry.notes],
    ['composer.label', entry.composer?.label],
    ...entry.propsSchema.flatMap((field): [string, LocalizedText | undefined][] => [
      [`props.${field.key}.label`, field.label],
      [`props.${field.key}.description`, field.description],
      ...Object.entries(field.optionLabels ?? {}).map(
        ([option, label]): [string, LocalizedText] => [
          `props.${field.key}.options.${option}`,
          label,
        ],
      ),
    ]),
    ...entry.events.map((event): [string, LocalizedText] => [
      `events.${event.name}`,
      event.description,
    ]),
    ...(entry.types ?? []).flatMap((type): [string, LocalizedText][] => [
      [`types.${type.name}`, type.description],
      ...type.fields.map((field): [string, LocalizedText] => [
        `types.${type.name}.${field.key}`,
        field.description,
      ]),
    ]),
    ...(entry.layerOptionsSchema ?? []).map((field): [string, LocalizedText] => [
      `options.${field.key}`,
      field.description,
    ]),
    ...guideTexts(entry),
    ...(entry.examples ?? []).flatMap((example, index): [string, LocalizedText | undefined][] => [
      [`examples.${index}.title`, example.title],
      [`examples.${index}.description`, example.description],
    ]),
  ]
  return texts.filter((item): item is [string, LocalizedText] => item[1] !== undefined)
}

/** Los textos de la guía de uso ("¿Para qué sirve?"), si la entrada la tiene. */
function guideTexts(entry: RegistryEntry): [string, LocalizedText][] {
  const { guide } = entry
  if (!guide) return []
  return [
    ['guide.purpose', guide.purpose],
    ['guide.scenario', guide.scenario],
    ...guide.uses.map((use, index): [string, LocalizedText] => [`guide.uses.${index}`, use]),
    ...guide.reading.map((key, index): [string, LocalizedText] => [`guide.reading.${index}`, key]),
  ]
}

/** Gráficas de dominio principales: llevan guía de uso para hidrólogos y técnicos de clima. */
const GUIDED_CHARTS = [
  'gb-hydrograph-chart',
  'gb-precipitation-chart',
  'gb-reservoir-chart',
  'gb-seasonal-chart',
  'gb-anomaly-chart',
  'gb-flow-duration-chart',
]

/** Rutas de los textos de una entrada que siguen sin traducir (un `string` suelto). */
function untranslated(entry: RegistryEntry): string[] {
  return textsOf(entry)
    .filter(([, text]) => typeof text === 'string')
    .map(([path]) => path)
}

/** Rutas de los textos traducidos con algún idioma vacío. */
function emptyTranslations(entry: RegistryEntry): string[] {
  return textsOf(entry)
    .filter(([, text]) => typeof text !== 'string' && (!text.es.trim() || !text.en.trim()))
    .map(([path]) => path)
}

describe('playground registry texts', () => {
  it.each(registry.map((entry) => [entry.id, entry] as const))(
    '%s has every text in Spanish and English',
    (_, entry) => {
      expect(untranslated(entry)).toEqual([])
    },
  )

  it.each(registry.map((entry) => [entry.id, entry] as const))(
    '%s has no empty translation',
    (_, entry) => {
      expect(emptyTranslations(entry)).toEqual([])
    },
  )

  it.each(GUIDED_CHARTS)('%s explains what it is for and tells its example case', (id) => {
    const guide = registry.find((entry) => entry.id === id)?.guide
    expect(guide?.uses.length).toBeGreaterThan(0)
    expect(guide?.reading.length).toBeGreaterThan(0)
    expect(guide?.scenario).toBeTruthy()
  })

  it('translates every category label', () => {
    const plain = COMPONENT_CATEGORIES.filter((category) => typeof category.label === 'string')
    expect(plain.map((category) => category.key)).toEqual([])
  })
})
