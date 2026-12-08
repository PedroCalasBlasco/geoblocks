import { describe, expect, it } from 'vitest'
import { en } from '@/core/i18n/messages'
import { formatNumber, formatUnit } from '@/core/utils/format'
import type { LayerConfig } from '@/map/types/layers'
import type { LegendContext, LegendItem } from '@/map/types/legend'
import type { LayerStyle } from '@/map/types/style'
import { choropleth, proportionalSymbols, styleByCategory } from '@/map/utils/thematic'
import { featureGeometries, legendFromStyle } from './fromStyle'
import { generateLegend } from './index'

const PRIMARY = 'var(--gb-color-primary, #2563eb)'
const NEUTRAL = 'var(--gb-color-text-muted, #64748b)'

/** formatUnit separa el número de la unidad con un espacio duro. */
const NBSP = String.fromCharCode(0xa0)

function withNbsp(text: string): string {
  return text.replace(/(\d) (mm|m³\/s)/g, `$1${NBSP}$2`)
}

function labels(items: LegendItem[]): string[] {
  return items.map((item) => item.label)
}

describe('legendFromStyle', () => {
  describe('a single symbol', () => {
    it('shows the layer with the default style when there is no style', () => {
      expect(legendFromStyle(undefined, { label: 'Cuencas' })).toEqual([
        {
          id: 'default',
          label: 'Cuencas',
          type: 'symbol',
          color: PRIMARY,
          symbol: {
            type: 'polygon',
            color: PRIMARY,
            size: 14,
            opacity: 1,
            fillOpacity: 0.35,
            strokeColor: PRIMARY,
            strokeWidth: 2,
          },
        },
      ])
    })

    it('draws the geometry the style configures, with its fixed values', () => {
      const [item] = legendFromStyle(
        { point: { radius: 7, color: 'red', stroke: { color: 'white', width: 1 } } },
        { label: 'Estaciones' },
      )
      expect(item?.symbol).toEqual({
        type: 'circle',
        color: 'red',
        size: 14,
        opacity: 1,
        strokeColor: 'white',
        strokeWidth: 1,
      })
    })

    it('prefers the geometries of the data to the hints of the style', () => {
      const [item] = legendFromStyle({ color: 'red' }, { label: 'Ríos', geometries: ['line'] })
      expect(item?.symbol).toMatchObject({ type: 'line', color: 'red', size: 2 })
    })

    it('carries a fixed pattern of a polygon, but not one by category', () => {
      const [item] = legendFromStyle(
        { polygon: { fill: 'red', pattern: { kind: 'dots', color: 'blue' } } },
        { label: 'Zonas', geometries: ['polygon'] },
      )
      expect(item?.symbol).toMatchObject({
        type: 'polygon',
        pattern: { kind: 'dots', color: 'blue' },
      })
      const byCategory = legendFromStyle(
        {
          polygon: { pattern: { kind: { property: 't', match: { a: 'grid' }, default: 'none' } } },
        },
        { label: 'Zonas', geometries: ['polygon'] },
      )
      expect(byCategory[0]?.symbol).not.toHaveProperty('pattern')
      const none = legendFromStyle(
        { polygon: { pattern: { kind: 'none' } } },
        { label: 'Zonas', geometries: ['polygon'] },
      )
      expect(none[0]?.symbol).not.toHaveProperty('pattern')
    })

    it('carries the casing and the gradient of a line', () => {
      const style = {
        line: {
          casing: { color: '#111111', width: 2 },
          gradient: [
            [0, 'red'],
            [1, 'blue'],
          ] as [number, string][],
        },
      }
      const [item] = legendFromStyle(style, { label: 'Ríos', geometries: ['line'] })
      expect(item?.symbol).toMatchObject({
        type: 'line',
        strokeColor: '#111111',
        strokeWidth: 2,
        gradient: [
          [0, 'red'],
          [1, 'blue'],
        ],
      })
      const [plain] = legendFromStyle({}, { label: 'Ríos', geometries: ['line'] })
      expect(plain?.symbol).not.toHaveProperty('strokeColor')
      expect(plain?.symbol).not.toHaveProperty('gradient')
    })

    it('shows one row per geometry when the layer mixes them', () => {
      const items = legendFromStyle({}, { label: 'Todo', geometries: ['point', 'polygon'] })
      expect(labels(items)).toEqual(['Puntos', 'Polígonos'])
      expect(items.map((item) => item.symbol?.type)).toEqual(['circle', 'polygon'])
    })

    it('evaluates values that change with the zoom at a reference zoom', () => {
      const [item] = legendFromStyle(
        {
          line: {
            width: {
              zoom: [
                [0, 0],
                [20, 20],
              ],
            },
          },
        },
        { label: 'Ríos' },
      )
      expect(item?.symbol?.size).toBe(10)
    })
  })

  describe('rules', () => {
    const style: LayerStyle = {
      point: { color: 'green' },
      rules: [
        { label: 'Rojo', filter: ['==', 'alert', 'rojo'], style: { point: { color: 'red' } } },
        { label: 'Naranja', filter: ['==', 'alert', 'naranja'], style: { color: 'orange' } },
      ],
    }

    it('shows one row per rule, in order, and the rest as "Otros"', () => {
      const items = legendFromStyle(style, { label: 'Estaciones' })
      expect(labels(items)).toEqual(['Rojo', 'Naranja', 'Otros'])
      expect(items.map((item) => item.color)).toEqual(['red', 'orange', 'green'])
    })

    it('skips the rules that only change the label: they paint as the rest', () => {
      const items = legendFromStyle(
        {
          ...style,
          label: { text: '{name}' },
          rules: [
            ...(style.rules ?? []),
            { label: 'Negrita', filter: ['has', 'flow'], style: { label: { bold: true } } },
          ],
        },
        { label: 'Estaciones' },
      )
      expect(labels(items)).toEqual(['Rojo', 'Naranja', 'Otros'])
    })

    it('keeps a rule that changes the label and the symbol', () => {
      const items = legendFromStyle(
        {
          rules: [
            { label: 'Roja', filter: ['has', 'a'], style: { color: 'red', label: { text: 'a' } } },
          ],
        },
        { label: 'Estaciones' },
      )
      expect(labels(items)).toEqual(['Roja', 'Otros'])
    })

    it('draws each rule with the geometry it configures', () => {
      const items = legendFromStyle(
        {
          rules: [
            { label: 'Ríos', filter: ['has', 'order'], style: { line: { width: 4 } } },
            { label: 'Áreas', filter: ['has', 'area'], style: { color: 'blue' } },
          ],
        },
        { label: 'Todo', geometries: ['line', 'polygon'] },
      )
      expect(items.map((item) => item.symbol?.type)).toEqual(['line', 'polygon', 'polygon'])
    })
  })

  describe('values that depend on the data', () => {
    it('lists the categories of a match, with their labels and "Otros"', () => {
      const items = legendFromStyle(
        styleByCategory('kind', ['aforo', 'embalse'], {
          legend: { title: 'Tipo', labels: { aforo: 'Aforo' } },
        }),
        { label: 'Estaciones', geometries: ['point'] },
      )
      expect(labels(items)).toEqual(['Aforo', 'embalse', 'Otros'])
      expect(items.map((item) => item.color)).toEqual([
        'var(--gb-data-cat-1)',
        'var(--gb-data-cat-2)',
        NEUTRAL,
      ])
      expect(items.every((item) => item.group === 'Tipo')).toBe(true)
    })

    it('counts a common color once for all geometries', () => {
      const items = legendFromStyle(styleByCategory('kind', ['a']), {
        label: 'Todo',
        geometries: ['point', 'line'],
      })
      expect(labels(items)).toEqual(['a', 'Otros'])
    })

    it('labels the classes of a steps, with the unit', () => {
      const items = legendFromStyle(
        choropleth('rain', { breaks: [10, 50], legend: { unit: 'mm' } }),
        { label: 'Cuencas' },
      )
      expect(labels(items)).toEqual(
        ['Menos de 10 mm', '10 mm – 50 mm', '50 mm o más'].map(withNbsp),
      )
      expect(items.map((item) => item.symbol?.type)).toEqual(['polygon', 'polygon', 'polygon'])
      expect(items[0]?.group).toBe('rain')
    })

    it('makes a single row for a steps without thresholds', () => {
      const items = legendFromStyle(choropleth('rain', { breaks: [] }), { label: 'Cuencas' })
      expect(items).toHaveLength(1)
    })

    it('makes the border of a polygon follow its fill when it has no border color', () => {
      const [item] = legendFromStyle(
        { polygon: { fill: { property: 'k', match: { a: 'red' }, default: 'gray' } } },
        { label: 'Áreas' },
      )
      expect(item?.symbol).toMatchObject({ color: 'red', strokeColor: 'red' })
    })

    it('turns an interpolated color into a ramp', () => {
      const [item] = legendFromStyle(
        {
          line: {
            color: {
              property: 'flow',
              interpolate: [
                [600, 'black'],
                [0, 'white'],
              ],
              legend: { title: 'Caudal', unit: 'm³/s' },
            },
          },
        },
        { label: 'Ríos' },
      )
      expect(item).toMatchObject({ type: 'ramp', label: 'Caudal' })
      expect(item?.ramp).toMatchObject({ min: 0, max: 600, colormap: { 0: 'white', 600: 'black' } })
      expect(item?.ramp?.steps.map((step) => step.label)).toEqual(
        ['0 m³/s', '600 m³/s'].map(withNbsp),
      )
    })

    it('shows proportional circles at round values, largest first', () => {
      const items = legendFromStyle(
        proportionalSymbols('flow', { max: 905, maxRadius: 20, minRadius: 0 }),
        { label: 'Estaciones' },
      )
      expect(labels(items)).toEqual(['900', '200', '60'])
      const sizes = items.map((item) => Number(item.size ?? 0))
      expect(sizes[0]).toBeCloseTo(2 * 20 * Math.sqrt(900 / 905), 0)
      expect(sizes).toEqual([...sizes].sort((a, b) => b - a))
      expect(items.every((item) => item.symbol?.size === item.size)).toBe(true)
    })

    it('draws a size group in a neutral color when the color also depends on the data', () => {
      const items = legendFromStyle(
        {
          ...styleByCategory('kind', ['a']),
          point: { radius: { property: 'flow', steps: [[100, 10]], default: 4 } },
        },
        { label: 'Estaciones' },
      )
      const sizeRows = items.filter((item) => item.group === 'flow')
      expect(sizeRows.map((row) => [row.label, row.size, row.color])).toEqual([
        ['Menos de 100', 8, NEUTRAL],
        ['100 o más', 20, NEUTRAL],
      ])
    })

    it('shows line widths by class', () => {
      const items = legendFromStyle(
        { line: { width: { property: 'order', steps: [[3, 4]], default: 1 } } },
        { label: 'Ríos' },
      )
      expect(items.map((item) => [item.symbol?.type, item.size])).toEqual([
        ['line', 1],
        ['line', 4],
      ])
    })

    it('shows the data groups after the rules instead of "Otros"', () => {
      const items = legendFromStyle(
        {
          ...choropleth('rain', { breaks: [10] }),
          rules: [{ label: 'Sin datos', filter: ['!has', 'rain'], style: { color: 'gray' } }],
        },
        { label: 'Cuencas' },
      )
      expect(labels(items)).toEqual(['Sin datos', 'Menos de 10', '10 o más'])
    })
  })

  it('writes its texts with the given locale', () => {
    const context: LegendContext = {
      t: (key, params) =>
        en[key].replace(/\{(\w+)\}/g, (_, name: string) => String(params?.[name] ?? '')),
      formatNumber: (value) => formatNumber(value, { locale: 'en-GB' }),
      formatUnit: (value, unit) => formatUnit(value, unit, { locale: 'en-GB' }),
    }
    const items = legendFromStyle(choropleth('rain', { breaks: [1500] }), {
      label: 'Basins',
      context,
    })
    expect(labels(items)).toEqual(['Below 1,500', '1,500 or more'])
  })
})

describe('legendFromStyle · clusters', () => {
  it('draws only the points of a clustered layer', () => {
    const items = legendFromStyle(
      { cluster: true },
      { label: 'Estaciones', geometries: ['point', 'line'] },
    )
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ label: 'Estaciones', symbol: { type: 'circle' } })
  })

  it('explains a cluster color that depends on an aggregate, with its title', () => {
    const style: LayerStyle = {
      cluster: {
        aggregate: { peor: ['max', 'nivel'] },
        color: {
          property: 'peor',
          steps: [[3, 'red']],
          default: 'green',
          legend: { title: 'Peor nivel del grupo' },
        },
      },
    }
    const groups = legendFromStyle(style, { label: 'Estaciones' }).filter((item) =>
      item.id.startsWith('cluster-color'),
    )
    expect(groups.map((item) => [item.label, item.color, item.group])).toEqual([
      ['Menos de 3', 'green', 'Peor nivel del grupo'],
      ['3 o más', 'red', 'Peor nivel del grupo'],
    ])
    expect(groups[0]?.symbol).toMatchObject({ type: 'circle', strokeColor: '#ffffff' })
  })

  it('lists the donut categories and the rest, with their labels', () => {
    const style: LayerStyle = {
      cluster: {
        donut: {
          property: 'tipo',
          colors: { aforo: 'blue', embalse: 'teal' },
          legend: { title: 'Tipo', labels: { aforo: 'Aforo' } },
        },
      },
    }
    const donut = legendFromStyle(style, { label: 'Estaciones' }).filter((item) =>
      item.id.startsWith('cluster-donut'),
    )
    expect(donut.map((item) => [item.label, item.color, item.group])).toEqual([
      ['Aforo', 'blue', 'Tipo'],
      ['embalse', 'teal', 'Tipo'],
      ['Otros', '#888888', 'Tipo'],
    ])
  })

  it('does not repeat the donut categories when the points use the same colors', () => {
    const colors = { aforo: 'blue', embalse: 'teal' }
    const style: LayerStyle = {
      point: { color: { property: 'tipo', match: colors, default: '#888888' } },
      cluster: { donut: { property: 'tipo', colors } },
    }
    const items = legendFromStyle(style, { label: 'Estaciones' })
    expect(items.some((item) => item.id.startsWith('cluster-donut'))).toBe(false)
    expect(items.filter((item) => item.group === 'tipo')).toHaveLength(3)
  })

  it('adds nothing for a cluster with a fixed color and no donut', () => {
    const items = legendFromStyle({ cluster: { color: 'red' } }, { label: 'Estaciones' })
    expect(items.some((item) => item.id.startsWith('cluster'))).toBe(false)
  })
})

describe('legendFromStyle · heatmap', () => {
  const colors: [number, string][] = [
    [0, 'rgba(0, 0, 0, 0)'],
    [1, 'rgb(255, 0, 0)'],
  ]

  it('shows only the density ramp, from low to high, without maxZoom', () => {
    const items = legendFromStyle({ heatmap: { colors } }, { label: 'Estaciones' })
    expect(items).toHaveLength(1)
    const [item] = items
    expect(item).toMatchObject({ id: 'heatmap', label: 'Densidad', type: 'ramp' })
    const steps = item?.ramp?.steps ?? []
    expect(steps.map((step) => step.label)).toEqual(['Baja', '', '', '', 'Alta'])
    expect(steps[0]?.color).toBe('rgba(0, 0, 0, 0)')
    expect(steps[1]?.color).toBe('color-mix(in srgb, rgb(255, 0, 0) 25%, rgba(0, 0, 0, 0))')
    expect(steps.at(-1)?.color).toBe('rgb(255, 0, 0)')
  })

  it('keeps the theme tokens of the default ramp, for the browser to resolve', () => {
    const [item] = legendFromStyle({ heatmap: true }, { label: 'Estaciones' })
    expect(item?.ramp?.steps.at(-1)?.color).toBe('var(--gb-data-seq-700, #0d366b)')
  })

  it('adds the ramp to the rows of the style with maxZoom, with its own title', () => {
    const items = legendFromStyle(
      { heatmap: { colors, maxZoom: 12, legend: { title: 'Estaciones por zona' } } },
      { label: 'Estaciones' },
    )
    expect(labels(items)).toEqual(['Estaciones por zona', 'Estaciones'])
  })
})

describe('legendFromStyle · markers', () => {
  const GAUGE = 'M12 2L2 22h20z'
  const WAVES = 'M4 4h16v16H4z'

  it('draws the marker of the layer with its shape, icon and colors', () => {
    const [item] = legendFromStyle(
      { point: { type: 'marker', shape: 'square', color: 'red', icon: GAUGE, size: 20 } },
      { label: 'Estaciones' },
    )
    expect(item?.symbol).toEqual({
      type: 'marker',
      shape: 'square',
      color: 'red',
      size: 20,
      opacity: 1,
      strokeColor: '#ffffff',
      strokeWidth: 1.5,
      icon: GAUGE,
      iconColor: '#ffffff',
    })
  })

  it('explains icons by category with one row per icon', () => {
    const style: LayerStyle = {
      point: {
        type: 'marker',
        color: 'red',
        icon: {
          property: 'tipo',
          match: { aforo: GAUGE, embalse: WAVES },
          default: GAUGE,
          legend: { title: 'Tipo', labels: { aforo: 'Aforo', embalse: 'Embalse' } },
        },
      },
    }
    const items = legendFromStyle(style, { label: 'Estaciones' })
    expect(labels(items)).toEqual(['Aforo', 'Embalse', 'Otros'])
    expect(items.map((item) => item.symbol?.icon)).toEqual([GAUGE, WAVES, GAUGE])
    expect(items.every((item) => item.group === 'Tipo' && item.symbol?.color === 'red')).toBe(true)
  })

  it('explains the color and the icon in separate groups, each one neutral in the other', () => {
    const style: LayerStyle = {
      point: {
        type: 'marker',
        color: { property: 'nivel', match: { rojo: 'red' }, default: 'green' },
        icon: { property: 'tipo', match: { aforo: GAUGE }, default: WAVES },
      },
    }
    const items = legendFromStyle(style, { label: 'Estaciones' })
    const colorRows = items.filter((item) => item.group === 'nivel')
    const iconRows = items.filter((item) => item.group === 'tipo')
    expect(colorRows.map((item) => item.symbol?.icon)).toEqual(['', ''])
    expect(iconRows.map((item) => item.symbol?.color)).toEqual([NEUTRAL, NEUTRAL])
  })

  it('joins the color and the icon of the same property in one group', () => {
    const style: LayerStyle = {
      point: {
        type: 'marker',
        color: {
          property: 'tipo',
          match: { aforo: 'blue', embalse: 'green' },
          default: 'gray',
          legend: { title: 'Tipo' },
        },
        icon: {
          property: 'tipo',
          match: { aforo: GAUGE, pluviometro: WAVES },
          default: WAVES,
          legend: { labels: { aforo: 'Aforo' } },
        },
      },
    }
    const items = legendFromStyle(style, { label: 'Estaciones' })
    expect(labels(items)).toEqual(['Aforo', 'embalse', 'pluviometro', 'Otros'])
    expect(items.map((item) => [item.symbol?.color, item.symbol?.icon])).toEqual([
      ['blue', GAUGE],
      ['green', WAVES],
      ['gray', WAVES],
      ['gray', WAVES],
    ])
    expect(items.every((item) => item.group === 'Tipo')).toBe(true)
  })

  it('keeps the default icon of a bare icon in the color rows', () => {
    const style: LayerStyle = {
      point: {
        type: 'icon',
        color: { property: 'nivel', match: { rojo: 'red' }, default: 'green' },
        icon: { property: 'tipo', match: { aforo: GAUGE }, default: WAVES },
      },
    }
    const colorRows = legendFromStyle(style, { label: 'x' }).filter(
      (item) => item.group === 'nivel',
    )
    expect(colorRows.map((item) => item.symbol?.icon)).toEqual([WAVES, WAVES])
  })

  it('shows the size samples of markers at their width', () => {
    const style: LayerStyle = {
      point: {
        type: 'marker',
        size: {
          property: 'caudal',
          interpolate: [
            [0, 10],
            [100, 40],
          ],
        },
      },
    }
    const items = legendFromStyle(style, { label: 'x' })
    expect(items[0]?.size).toBe(40)
    expect(items[0]?.symbol?.size).toBe(40)
  })

  it('uses the icon resolver of the context for icon names', () => {
    const context: LegendContext = {
      t: (key) => en[key],
      formatNumber: (value) => formatNumber(value),
      formatUnit: (value, unit) => formatUnit(value, unit),
      resolveIcon: (icon) => (icon === 'mdi:gauge' ? GAUGE : ''),
    }
    const [item] = legendFromStyle(
      { point: { type: 'marker', icon: 'mdi:gauge' } },
      { label: 'x', context },
    )
    expect(item?.symbol?.icon).toBe(GAUGE)
  })
})

describe('featureGeometries', () => {
  it('returns the geometries found, in point-line-polygon order', () => {
    const features = [
      { geometry: { type: 'MultiPolygon' } },
      { geometry: null },
      { geometry: { type: 'Point' } },
      { geometry: { type: 'GeometryCollection' } },
      { geometry: { type: 'LineString' } },
    ]
    expect(featureGeometries(features)).toEqual(['point', 'line', 'polygon'])
  })
})

describe('vector legend adapters', () => {
  const style = choropleth('rain', { breaks: [10] })

  it.each([
    ['geojson', { data: 'https://example.com/a.geojson' }, 'Capa'],
    ['wfs', { url: 'https://example.com/wfs', typeName: 'hidro:cuencas' }, 'hidro:cuencas'],
    ['mvt', { url: 'https://example.com/{z}/{x}/{y}.pbf', sourceLayer: 'cuencas' }, 'cuencas'],
  ])('builds the %s legend from its style', async (type, options, label) => {
    const layer = { id: 'a', name: 'Capa', type, visible: true, options } as LayerConfig
    expect(labels((await generateLegend(layer)) as LegendItem[])).toEqual([label])
    const styled = { ...layer, style }
    expect(labels((await generateLegend(styled)) as LegendItem[])).toEqual([
      'Menos de 10',
      '10 o más',
    ])
  })

  it('reads the geometries of inline GeoJSON data', async () => {
    const layer: LayerConfig = {
      id: 'a',
      name: 'Estaciones',
      type: 'geojson',
      visible: true,
      options: {
        data: {
          type: 'FeatureCollection',
          features: [
            { type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [0, 0] } },
          ],
        },
      },
    }
    const [item] = (await generateLegend(layer)) as LegendItem[]
    expect(item?.symbol?.type).toBe('circle')
  })
})
