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
