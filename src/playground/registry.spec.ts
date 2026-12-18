import { describe, expect, it } from 'vitest'
import { COMPONENT_CATEGORIES } from './propTypes'
import { registry, type RegistryEntry } from './registry'
import type { LocalizedText } from './types'

/**
 * Entradas cuyos textos siguen solo en español. Se traducen por bloques
 * (forms/layout/detail, mapa y capas, gráficas); al traducir una, sale de
 * aquí, y el test falla si se queda en la lista ya traducida.
 */
const PENDING_TRANSLATION: readonly string[] = [
  // Formularios, layout y detalle (registryForms, registryLayout, registryDetail).
  'gb-forms-demo',
  'gb-button',
  'gb-icon-button',
  'gb-input',
  'gb-select',
  'gb-checkbox',
  'gb-switch',
  'gb-radio-group',
  'gb-menu',
  'gb-form-field',
  'gb-date-picker',
  'gb-date-range-picker',
  'gb-search-input',
  'gb-slider',
  'gb-collapsible',
  'gb-tree-list',
  'layers-panel-example',
  'gb-icon',
  'gb-app-shell',
  'gb-app-brand',
  'gb-app-search',
  'gb-app-user-menu',
  'gb-app-top-bar',
  'gb-app-rail',
  'gb-app-drawer',
  'gb-app-detail-panel',
  'gb-app-bottom-sheet',
  'gb-app-mobile-menu',
  'gb-app-panel-header',
  'gb-station-detail-demo',
  'gb-detail-header',
  'gb-card',
  'gb-status-badge',
  'gb-alert-status',
  'gb-observed-summary',
  'gb-threshold-summary',
  'gb-value-matrix',
  'gb-threshold-legend',
  // Mapa, controles y capas (registry.ts).
  'gb-map',
  'gb-map-terrain',
  'time-controls',
  'time-range-controls',
  'day-interval-controls',
  'basemaps-selector',
  'scale',
  'legend',
  'button-toggle',
  'locate-button',
  'goto-coordinates',
  'reverse-geocode',
  'address-search',
  'measure',
  'zoom-controls',
  'coordinates',
  'fullscreen-button',
  'feature-info',
  'map-popup',
  'swipe',
  'minimap',
  'export',
  'elevation-profile',
  'layer-geojson',
  'layer-topojson',
  'layer-kml',
  'layer-mvt',
  'layer-tiles',
  'layer-wmts',
  'layer-cog',
  'layer-vectorfield',
  'layer-frames',
  'layer-wms',
  'layer-wfs',
  // Gráficas (registry.ts).
  'gb-chart',
  'gb-hydrograph-chart',
  'gb-precipitation-chart',
  'gb-hydrograph-toolbar',
]

/** Ruta y valor de cada texto de una entrada que se muestra en el playground. */
function textsOf(entry: RegistryEntry): [path: string, text: LocalizedText][] {
  const texts: [string, LocalizedText | undefined][] = [
    ['description', entry.description],
    ['notes', entry.notes],
    ['composer.label', entry.composer?.label],
    ...entry.propsSchema.flatMap((field): [string, LocalizedText | undefined][] => [
      [`props.${field.key}.label`, field.label],
      [`props.${field.key}.description`, field.description],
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
    ...(entry.examples ?? []).flatMap((example, index): [string, LocalizedText | undefined][] => [
      [`examples.${index}.title`, example.title],
      [`examples.${index}.description`, example.description],
    ]),
  ]
  return texts.filter((item): item is [string, LocalizedText] => item[1] !== undefined)
}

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
  const translated = registry.filter((entry) => !PENDING_TRANSLATION.includes(entry.id))

  it.each(translated.map((entry) => [entry.id, entry] as const))(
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

  it('lists as pending only existing entries that still have untranslated texts', () => {
    const stale = PENDING_TRANSLATION.filter((id) => {
      const entry = registry.find((candidate) => candidate.id === id)
      return !entry || untranslated(entry).length === 0
    })
    expect(stale).toEqual([])
  })

  it('translates every category label', () => {
    const plain = COMPONENT_CATEGORIES.filter((category) => typeof category.label === 'string')
    expect(plain.map((category) => category.key)).toEqual([])
  })
})
