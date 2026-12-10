import type { COGColorScale, COGOptions } from '@/map/types/layers'
import type { LegendAdapter, LegendContext, LegendItem, LegendRamp } from '@/map/types/legend'
import { colorScaleClasses, createColorScale, hexToRgb, rgbToHex } from '@/map/layers/cog'
import {
  adjustRasterColor,
  resolveRasterStyle,
  type ResolvedRaster,
} from '@/map/layers/style/raster'
import { DEFAULT_LEGEND_CONTEXT } from './fromStyle'

/** Número de muestras del degradado, para las marcas y etiquetas de la leyenda. */
const RAMP_STEPS = 5
/** Tamaño del cuadrado de color de cada clase, en píxeles. */
const CLASS_SWATCH_SIZE = 14

/**
 * Solo los COG de una sola banda con `colorScale` tienen una leyenda con
 * sentido (los COG RGB o en grises son imagen pura, como Tiles/WMTS: sin
 * `colorScale`, `canGenerateLegend` es `false`). Una rampa continua da un
 * degradado; una escala con `breaks`, una fila por clase.
 *
 * Los colores salen de `createColorScale`, la misma función con la que se
 * pinta la capa (`src/map/layers/cog.ts`), con los ajustes de
 * `LayerStyle.raster` aplicados: la leyenda enseña lo que se ve en el mapa.
 */
export const cogLegendAdapter: LegendAdapter = {
  name: 'COG',
  supports: 'cog',
  canHandle: (layer) => layer.type === 'cog',
  generateLegend: (layer, context = DEFAULT_LEGEND_CONTEXT) => {
    const colorScale = (layer.options as COGOptions).colorScale
    if (!colorScale) return Promise.resolve([])
    const raster = resolveRasterStyle(layer.style)
    return Promise.resolve(
      colorScale.breaks
        ? classItems(colorScale, raster, context)
        : rampLegend(colorScale, raster, context),
    )
  },
  getCapabilities: (layer) => {
    const options = layer.options as COGOptions
    return {
      canGenerateLegend: Boolean(options.colorScale),
      source: 'client',
      // `colorScale` es parte de LayerConfig: quien controla la capa puede cambiarla.
      isEditable: Boolean(options.colorScale),
      supportsGroups: false,
    }
  },
}

function rampLegend(
  colorScale: COGColorScale,
  raster: ResolvedRaster,
  context: LegendContext,
): LegendRamp {
  const { min, max } = colorScale
  const colorOf = createColorScale(colorScale)
  const stops = Array.from({ length: RAMP_STEPS }, (_, index) => {
    const value = min + ((max - min) * index) / (RAMP_STEPS - 1)
    const [r, g, b] = colorOf(value)
    return { value, color: rgbToHex(adjustRasterColor([r, g, b], raster)) }
  })
  const steps: LegendItem[] = stops.map(({ value, color }, index) => ({
    id: `step-${index}`,
    label: context.formatNumber(value),
    type: 'ramp',
    value,
    color,
  }))
  return {
    type: 'ramp',
    min,
    max,
    colormap: Object.fromEntries(stops.map(({ value, color }) => [String(value), color])),
    steps,
  }
}

/** Una fila por clase, con las mismas etiquetas que las clases de un `LayerStyle`. */
function classItems(
  colorScale: COGColorScale,
  raster: ResolvedRaster,
  context: LegendContext,
): LegendItem[] {
  const breaks = colorScale.breaks ?? []
  return colorScaleClasses(colorScale).map((hex, index) => {
    const color = rgbToHex(adjustRasterColor(hexToRgb(hex), raster))
    return {
      id: `class-${index}`,
      label: classLabel(breaks, index, context),
      type: 'symbol',
      color,
      symbol: { type: 'square', color, size: CLASS_SWATCH_SIZE, opacity: 1 },
    }
  })
}

function classLabel(breaks: number[], index: number, context: LegendContext): string {
  const from = breaks[index - 1]
  const to = breaks[index]
  if (from === undefined)
    return context.t('legend.classBelow', { value: context.formatNumber(to ?? 0) })
  if (to === undefined) return context.t('legend.classAbove', { value: context.formatNumber(from) })
  return context.t('legend.classRange', {
    from: context.formatNumber(from),
    to: context.formatNumber(to),
  })
}
