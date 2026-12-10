import { describe, expect, it } from 'vitest'
import type { LayerStyle } from '@/map/types/style'
import { LABEL_FONT_FAMILIES } from '@/map/utils/labelText'
import { resolveLayerStyle } from './resolve'
import { toMaplibreLayers } from './maplibre'
import { labelFont, labelTextField } from './maplibreLabels'

type Layer = {
  id: string
  type: string
  filter: unknown
  minzoom?: number
  'source-layer'?: string
  layout: Record<string, unknown>
  paint: Record<string, unknown>
}

function labelLayers(style: LayerStyle, target: { opacity?: number; sourceLayer?: string } = {}) {
  const resolved = resolveLayerStyle(style, (color) => color)
  const { layers, interactiveIds } = toMaplibreLayers(resolved, {
    sourceId: 'capa',
    opacity: target.opacity ?? 1,
    sourceLayer: target.sourceLayer,
    locale: 'en-GB',
  })
  const labels = (layers as unknown as Layer[]).filter((layer) => layer.id.endsWith('-label'))
  return { labels, interactiveIds }
}

describe('labelLayers', () => {
  it('adds no layers without a label', () => {
    expect(labelLayers({}).labels).toEqual([])
  })

  it('adds a text-only symbol layer per geometry, not clickable', () => {
    const { labels, interactiveIds } = labelLayers({ label: { text: '{nombre}' } })
    expect(labels.map((layer) => layer.id)).toEqual([
      'capa-polygon-label',
      'capa-line-label',
      'capa-point-label',
    ])
    expect(labels.every((layer) => layer.type === 'symbol')).toBe(true)
    expect(labels.some((layer) => 'icon-image' in layer.layout)).toBe(false)
    expect(interactiveIds.some((id) => id.endsWith('-label'))).toBe(false)
  })

  it('places line labels at the centre of each line and point labels by position', () => {
    const { labels } = labelLayers({ label: { text: 'a', position: 'left', offset: 6, size: 12 } })
    const [polygon, line, point] = labels
    expect(line?.layout['symbol-placement']).toBe('line-center')
    expect(polygon?.layout['symbol-placement']).toBeUndefined()
    expect(point?.layout).toMatchObject({ 'text-anchor': 'right', 'text-radial-offset': 0.5 })
  })

  it('uses the filter of each rule and the sub-layer of the source', () => {
    const style: LayerStyle = {
      label: { text: 'a' },
      rules: [{ label: 'R', filter: ['has', 'b'], style: { label: false } }],
    }
    const { labels } = labelLayers(style, { sourceLayer: 'rios' })
    // La regla quita la etiqueta: solo quedan las del resto, que excluyen lo que coge la regla.
    expect(labels.map((layer) => layer.id)).toEqual([
      'capa-polygon-label',
      'capa-line-label',
      'capa-point-label',
    ])
    expect(labels[2]?.filter).toEqual([
      'all',
      ['==', ['geometry-type'], 'Point'],
      ['!', ['has', 'b']],
    ])
    expect(labels.every((layer) => layer['source-layer'] === 'rios')).toBe(true)
  })

  it('shows them from minZoom and with the opacity of the layer', () => {
    const { labels } = labelLayers({ label: { text: 'a', minZoom: 9 } }, { opacity: 0.4 })
    expect(labels[0]?.minzoom).toBe(9)
    expect(labels[0]?.paint['text-opacity']).toBe(0.4)
    expect(labelLayers({ label: { text: 'a' } }).labels[0]).not.toHaveProperty('minzoom')
  })

  it('lets them overlap other labels only with allowOverlap', () => {
    const hidden = labelLayers({ label: { text: 'a' } }).labels[0]?.layout
    const shown = labelLayers({ label: { text: 'a', allowOverlap: true } }).labels[0]?.layout
    expect(hidden).toMatchObject({ 'text-allow-overlap': false, 'text-ignore-placement': false })
    expect(shown).toMatchObject({ 'text-allow-overlap': true, 'text-ignore-placement': true })
  })
})

describe('labelFont', () => {
  it('lists the system fonts, with a Bold name first for bold text', () => {
    expect(labelFont(false)).toEqual(LABEL_FONT_FAMILIES)
    const [first, ...rest] = labelFont(true)
    expect(first).toMatch(/\bBold\b/)
    // Sin `system-ui` delante: no valdría como nombre de familia sin comillas.
    expect(first?.startsWith('system-ui')).toBe(false)
    expect(rest).toEqual(LABEL_FONT_FAMILIES)
  })
})

describe('labelTextField', () => {
  it('formats numbers with the locale and writes the rest as text', () => {
    expect(labelTextField(['Q: ', { property: 'q' }], 'es-ES', 1)).toEqual([
      'concat',
      '',
      'Q: ',
      [
        'case',
        ['==', ['typeof', ['get', 'q']], 'number'],
        ['number-format', ['get', 'q'], { locale: 'es-ES', 'max-fraction-digits': 1 }],
        ['to-string', ['get', 'q']],
      ],
    ])
  })
})
