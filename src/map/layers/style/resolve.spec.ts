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
