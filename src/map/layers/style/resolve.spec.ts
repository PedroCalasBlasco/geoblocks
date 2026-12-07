import { describe, expect, it } from 'vitest'
import type { LayerStyle } from '@/map/types/style'
import { DEFAULT_LAYER_COLOR, mergeSymbolStyle, resolveLayerStyle } from './resolve'

/** Resolución de colores que se ve en el resultado: marca cada color resuelto. */
function marked(color: string): string {
  return `resolved(${color})`
}

describe('resolveLayerStyle', () => {
  describe('defaults', () => {
    const { base, rules, usesZoom } = resolveLayerStyle(undefined, marked)

    it('paints everything with the theme primary color', () => {
      const primary = marked(DEFAULT_LAYER_COLOR)
      expect(base.point.color).toBe(primary)
      expect(base.line.color).toBe(primary)
      expect(base.polygon.fill).toBe(primary)
      expect(base.polygon.strokeColor).toBe(primary)
    })

    it('uses the same sizes as before the style language', () => {
      expect(base.point).toMatchObject({ radius: 5, opacity: 1, strokeWidth: 0 })
      expect(base.line).toMatchObject({ width: 2, opacity: 1, dash: null, cap: 'round' })
      expect(base.polygon).toMatchObject({ fillOpacity: 0.35, strokeWidth: 2, strokeDash: null })
    })

    it('has no rules and does not depend on the zoom', () => {
      expect(rules).toEqual([])
      expect(usesZoom).toBe(false)
    })
  })

  it('gives the common color to every geometry without its own', () => {
    const { base } = resolveLayerStyle({ color: 'red', line: { color: 'blue' } }, marked)
    expect(base.point.color).toBe('resolved(red)')
    expect(base.line.color).toBe('resolved(blue)')
    expect(base.polygon.fill).toBe('resolved(red)')
  })

  it('outlines polygons with their fill color unless the stroke has its own', () => {
    const fill = resolveLayerStyle({ polygon: { fill: 'green' } }, marked).base.polygon
    expect(fill.strokeColor).toBe('resolved(green)')
    const own = resolveLayerStyle(
      { polygon: { fill: 'green', stroke: { color: 'black' } } },
      marked,
    )
    expect(own.base.polygon.strokeColor).toBe('resolved(black)')
  })

  it('resolves the colors inside data-driven values', () => {
    const { base } = resolveLayerStyle(
      {
        point: {
          color: { property: 'nivel', match: { rojo: 'var(--gb-alert-rojo)' }, default: 'grey' },
        },
      },
      marked,
    )
    expect(base.point.color).toEqual({
      property: 'nivel',
      match: { rojo: 'resolved(var(--gb-alert-rojo))' },
      default: 'resolved(grey)',
    })
  })

  it('treats an empty dash as a solid line', () => {
    expect(resolveLayerStyle({ line: { dash: [] } }, marked).base.line.dash).toBeNull()
    expect(resolveLayerStyle({ line: { dash: [2, 1] } }, marked).base.line.dash).toEqual([2, 1])
  })

  it('knows when a value depends on the zoom', () => {
    expect(resolveLayerStyle({ point: { radius: { zoom: [[5, 2]] } } }, marked).usesZoom).toBe(true)
    const inRule: LayerStyle = {
      rules: [{ label: 'R', filter: ['has', 'x'], style: { line: { width: { zoom: [[5, 2]] } } } }],
    }
    expect(resolveLayerStyle(inRule, marked).usesZoom).toBe(true)
  })

  describe('rules', () => {
    const style: LayerStyle = {
      color: 'red',
      point: { radius: 8, color: 'orange' },
      rules: [
        { label: 'Embalses', filter: ['==', 'tipo', 'embalse'], style: { color: 'blue' } },
        { label: 'Grandes', filter: ['>', 'caudal', 100], style: { point: { radius: 12 } } },
      ],
    }
    const { rules, base } = resolveLayerStyle(style, marked)

    it('keeps their order, label and filter', () => {
      expect(rules.map((rule) => [rule.label, rule.filter])).toEqual([
        ['Embalses', ['==', 'tipo', 'embalse']],
        ['Grandes', ['>', 'caudal', 100]],
      ])
    })

    it('inherits from the layer style what the rule does not change', () => {
      expect(rules[1]?.symbolizer.point).toMatchObject({ radius: 12, color: 'resolved(orange)' })
      expect(rules[0]?.symbolizer.point.radius).toBe(8)
    })

    it('recolors every geometry when the rule changes the common color', () => {
      expect(rules[0]?.symbolizer.point.color).toBe('resolved(blue)')
      expect(rules[0]?.symbolizer.polygon.fill).toBe('resolved(blue)')
    })

    it('leaves the base style for the features outside the rules', () => {
      expect(base.point).toMatchObject({ radius: 8, color: 'resolved(orange)' })
    })
  })
})

describe('resolveLayerStyle · markers', () => {
  const ICON = 'M12 2L2 22h20z'

  it('gives markers a pin of 28 px with a white stroke and a white icon', () => {
    const { point } = resolveLayerStyle({ point: { type: 'marker' } }, marked).base
    expect(point).toMatchObject({
      type: 'marker',
      shape: 'pin',
      size: 28,
      strokeWidth: 1.5,
      strokeColor: marked('#ffffff'),
      iconColor: marked('#ffffff'),
      icon: '',
      anchor: 'bottom',
      rotation: 0,
    })
  })

  it('gives bare icons 24 px, no shape, no stroke and a centered anchor', () => {
    const { point } = resolveLayerStyle({ point: { type: 'icon', icon: ICON } }, marked).base
    expect(point).toMatchObject({ shape: 'none', size: 24, strokeWidth: 0, anchor: 'center' })
    expect(point.icon).toBe(ICON)
  })

  it('anchors the other shapes at their center unless told otherwise', () => {
    const square = resolveLayerStyle({ point: { type: 'marker', shape: 'square' } }, marked)
    const bottom = resolveLayerStyle(
      { point: { type: 'marker', shape: 'circle', anchor: 'bottom' } },
      marked,
    )
    expect(square.base.point.anchor).toBe('center')
    expect(bottom.base.point.anchor).toBe('bottom')
  })

  it('turns icon names into paths with the given resolver, also inside categories', () => {
    const { point } = resolveLayerStyle(
      {
        point: { type: 'marker', icon: { property: 'tipo', match: { a: 'mdi:a' }, default: ICON } },
      },
      marked,
      (icon) => (icon === 'mdi:a' ? 'M0 0h24v24z' : icon),
    ).base
    expect(point.icon).toEqual({ property: 'tipo', match: { a: 'M0 0h24v24z' }, default: ICON })
  })

  it('drops icon names without a resolver', () => {
    const { point } = resolveLayerStyle(
      { point: { type: 'marker', icon: 'mdi:waves' } },
      marked,
    ).base
    expect(point.icon).toBe('')
  })

  it('passes the theme primary color for the glow of selected markers', () => {
    expect(resolveLayerStyle(undefined, marked).selectionColor).toBe(marked(DEFAULT_LAYER_COLOR))
  })

  it('counts a marker size by zoom as depending on the zoom', () => {
    const style: LayerStyle = {
      point: {
        type: 'marker',
        size: {
          zoom: [
            [4, 10],
            [12, 30],
          ],
        },
      },
    }
    expect(resolveLayerStyle(style, marked).usesZoom).toBe(true)
  })

  it.each<[string, LayerStyle['point']]>([
    ['color', { type: 'marker', color: { zoom: [[4, '#000000']] } }],
    ['icon color', { type: 'marker', iconColor: { zoom: [[4, '#000000']] } }],
    ['stroke width', { type: 'icon', stroke: { width: { zoom: [[4, 1]] } } }],
  ])('rejects a marker %s that depends on the zoom', (_name, point) => {
    expect(() => resolveLayerStyle({ point }, marked)).toThrow(/no pueden depender del zoom/)
  })

  it('still lets circles change color with the zoom', () => {
    expect(() =>
      resolveLayerStyle({ point: { color: { zoom: [[4, '#000000']] } } }, marked),
    ).not.toThrow()
  })
})

describe('mergeSymbolStyle', () => {
  it('merges the strokes field by field', () => {
    const merged = mergeSymbolStyle(
      { polygon: { stroke: { color: 'black', width: 3 } } },
      { polygon: { stroke: { width: 1 } } },
    )
    expect(merged.polygon?.stroke).toEqual({ color: 'black', width: 1 })
  })

  it('keeps the explicit stroke colors when the rule changes the common color', () => {
    const merged = mergeSymbolStyle(
      { line: { color: 'grey' }, polygon: { fill: 'grey', stroke: { color: 'black' } } },
      { color: 'blue' },
    )
    expect(merged.line?.color).toBeUndefined()
    expect(merged.polygon?.fill).toBeUndefined()
    expect(merged.polygon?.stroke?.color).toBe('black')
  })
})

describe('resolveLayerStyle · labels', () => {
  function labelOf(style: LayerStyle) {
    return resolveLayerStyle(style, marked).base.label
  }

  it('has no label without one, or without text', () => {
    expect(labelOf({})).toBeNull()
    expect(labelOf({ label: {} })).toBeNull()
    expect(labelOf({ label: { text: '' } })).toBeNull()
  })

  it('fills the defaults with the theme text and surface colors', () => {
    expect(labelOf({ label: { text: '{nombre}' } })).toMatchObject({
      parts: [{ property: 'nombre' }],
      size: 12,
      color: marked('var(--gb-color-text, #0f172a)'),
      haloColor: marked('var(--gb-color-surface, #ffffff)'),
      haloWidth: 1.5,
      bold: false,
      position: 'bottom',
      minZoom: 0,
      allowOverlap: false,
      decimals: 2,
    })
  })

  it('removes the halo with false', () => {
    expect(labelOf({ label: { text: 'a', halo: false } })?.haloWidth).toBe(0)
  })

  describe('default offset', () => {
    it.each([
      ['a circle', { radius: 5, stroke: { width: 2 } }, 'bottom', 5 + 1 + 3],
      [
        'a circle with a computed radius',
        {
          radius: {
            zoom: [
              [1, 4],
              [9, 10],
            ],
          },
        },
        'top',
        13,
      ],
      [
        'a centered marker, above',
        { type: 'marker', shape: 'circle', size: 20 },
        'top',
        10 + 0.75 + 3,
      ],
      ['a pin, below its tip', { type: 'marker', size: 20 }, 'bottom', 0.75 + 3],
      ['a pin, above its head', { type: 'marker', size: 20 }, 'top', 27 + 0.75 + 3],
      ['a pin, beside it', { type: 'marker', size: 20 }, 'right', 10 + 0.75 + 3],
      ['an icon', { type: 'icon', icon: 'M0 0', size: 24 }, 'left', 12 + 3],
      ['any point, centered', { radius: 8 }, 'center', 3],
    ] as const)('clears %s (%s)', (_name, point, position, offset) => {
      const label = labelOf({ point: point as LayerStyle['point'], label: { text: 'a', position } })
      expect(label?.offset).toBeCloseTo(offset, 5)
    })

    it('keeps the offset given by the style', () => {
      expect(labelOf({ point: { radius: 30 }, label: { text: 'a', offset: 2 } })?.offset).toBe(2)
    })
  })

  it('stores the offset in ems of each size, also by zoom', () => {
    const label = labelOf({
      label: {
        text: 'a',
        offset: 12,
        size: {
          zoom: [
            [5, 10],
            [10, 20],
          ],
        },
      },
    })
    expect(label?.offsetEm).toEqual({
      zoom: [
        [5, 1.2],
        [10, 0.6],
      ],
    })
  })

  it('depends on the zoom when its size does', () => {
    expect(
      resolveLayerStyle({ label: { text: 'a', size: { zoom: [[5, 10]] } } }, marked).usesZoom,
    ).toBe(true)
    expect(resolveLayerStyle({ label: { text: 'a', minZoom: 8 } }, marked).usesZoom).toBe(false)
  })

  describe('in rules', () => {
    const style: LayerStyle = {
      label: { text: '{nombre}', color: 'black', halo: { color: 'white', width: 2 } },
      rules: [
        {
          label: 'Negrita',
          filter: ['has', 'a'],
          style: { label: { bold: true, halo: { width: 4 } } },
        },
        { label: 'Sin', filter: ['has', 'b'], style: { label: false } },
        { label: 'Sin halo', filter: ['has', 'c'], style: { label: { halo: false } } },
      ],
    }
    const { rules } = resolveLayerStyle(style, marked)

    it('only changes what the rule says', () => {
      expect(rules[0]?.symbolizer.label).toMatchObject({
        parts: [{ property: 'nombre' }],
        bold: true,
        color: marked('black'),
        haloColor: marked('white'),
        haloWidth: 4,
      })
    })

    it('removes the label of the layer with false', () => {
      expect(rules[1]?.symbolizer.label).toBeNull()
    })

    it('removes only the halo with halo: false', () => {
      expect(rules[2]?.symbolizer.label?.haloWidth).toBe(0)
    })

    it('adds a label that the layer does not have', () => {
      const own = resolveLayerStyle(
        { rules: [{ label: 'R', filter: ['has', 'a'], style: { label: { text: 'x' } } }] },
        marked,
      )
      expect(own.base.label).toBeNull()
      expect(own.rules[0]?.symbolizer.label?.parts).toEqual(['x'])
    })
  })
})

describe('resolveLayerStyle · states', () => {
  const resolve = (style: LayerStyle) => resolveLayerStyle(style, (color) => `resolved:${color}`)

  it('highlights hover and selection and does not dim, by default', () => {
    const { states } = resolve({})
    expect(states.hover).toMatchObject({ grow: 1, strokeWidth: 1.5, glow: null })
    expect(states.selected).toMatchObject({ grow: 2, strokeWidth: 2, glow: true })
    expect(states.dimmed).toBeNull()
  })

  it('dims with the default look when dimmed is true', () => {
    expect(resolve({ states: { dimmed: true } }).states.dimmed).toMatchObject({ opacity: 0.35 })
  })

  it('turns a state off with false', () => {
    const { states } = resolve({ states: { hover: false, selected: false, dimmed: false } })
    expect(states).toEqual({ hover: null, selected: null, dimmed: null })
  })

  it('merges the fields of a state over its defaults and resolves its colors', () => {
    const { states } = resolve({
      states: { hover: { color: 'red', glow: 'blue' }, dimmed: { opacity: 0.2 } },
    })
    expect(states.hover).toMatchObject({
      grow: 1,
      color: 'resolved:red',
      glow: 'resolved:blue',
      strokeColor: '#ffffff',
    })
    expect(states.dimmed).toMatchObject({ opacity: 0.2, grow: 0 })
  })

  it('takes the glow away with glow: false', () => {
    expect(resolve({ states: { selected: { glow: false } } }).states.selected?.glow).toBeNull()
  })

  it('parses the tooltip template, or leaves it null', () => {
    expect(resolve({}).tooltip).toBeNull()
    expect(resolve({ tooltip: '{nombre}' }).tooltip).not.toBeNull()
  })
})
