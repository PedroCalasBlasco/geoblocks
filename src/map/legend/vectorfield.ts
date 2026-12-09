import type { LegendAdapter } from '@/map/types/legend'
import type { ColorValue, LayerStyle } from '@/map/types/style'
import { CLOUDS_DEFAULTS, CLOUDS_LOOK_DEFAULTS } from '@/map/layers/style/clouds'
import { CRESTS_DEFAULTS } from '@/map/layers/style/crests'
import {
  ARROWS_DEFAULTS,
  BARBS_DEFAULTS,
  STREAMLINES_DEFAULTS,
} from '@/map/layers/style/fieldSymbols'
import { PARTICLES_DEFAULTS } from '@/map/layers/style/particles'
import { DEFAULT_LEGEND_CONTEXT, legendFromStyle } from './fromStyle'

/**
 * Leyenda de una capa `'vectorfield'`: las partículas se explican como una
 * línea con su color y su grosor, así que un color por velocidad da la misma
 * rampa o las mismas clases que una línea con `{ property: 'speed', ... }`, y
 * un color fijo, una fila con el nombre de la capa. Las crestas de oleaje,
 * las flechas, las barbas y las líneas de corriente se explican igual, con su
 * color y su grosor. Un velo (nubes, calima) es un relleno de su color y su
 * opacidad, con un borde para que el blanco se vea sobre la leyenda.
 */
export const vectorFieldLegendAdapter: LegendAdapter = {
  name: 'Campo de vectores',
  supports: 'vectorfield',
  canHandle: (layer) => layer.type === 'vectorfield',
  generateLegend: (layer, context = DEFAULT_LEGEND_CONTEXT) => {
    const clouds = layer.style?.clouds
    if (clouds) {
      const look = CLOUDS_LOOK_DEFAULTS[clouds.look ?? CLOUDS_DEFAULTS.look]
      const polygon = {
        fill: clouds.color ?? look.color,
        fillOpacity: clouds.opacity ?? look.opacity,
        stroke: { color: CLOUDS_SWATCH_BORDER, width: 1 },
      }
      return Promise.resolve(
        legendFromStyle({ polygon }, { label: layer.name, geometries: ['polygon'], context }),
      )
    }
    const line = lineOf(layer.style)
    return Promise.resolve(
      legendFromStyle({ line }, { label: layer.name, geometries: ['line'], context }),
    )
  },
  getCapabilities: () => ({
    canGenerateLegend: true,
    source: 'client',
    isEditable: true,
    supportsGroups: false,
  }),
}

/** Borde de la muestra de un velo: sin él, unas nubes blancas no se verían en la leyenda. */
const CLOUDS_SWATCH_BORDER = 'var(--gb-color-text-muted, #64748b)'

/** El color y el grosor del efecto de la capa (el de las partículas si no trae otro). */
function lineOf(style: LayerStyle | undefined): { color: ColorValue; width: number } {
  const { crests, arrows, barbs, streamlines, particles } = style ?? {}
  if (crests) {
    return {
      color: crests.color ?? CRESTS_DEFAULTS.color,
      width: crests.width ?? CRESTS_DEFAULTS.width,
    }
  }
  if (arrows) {
    return {
      color: arrows.color ?? ARROWS_DEFAULTS.color,
      width: arrows.width ?? ARROWS_DEFAULTS.width,
    }
  }
  if (barbs) {
    return {
      color: barbs.color ?? BARBS_DEFAULTS.color,
      width: barbs.width ?? BARBS_DEFAULTS.width,
    }
  }
  if (streamlines) {
    return {
      color: streamlines.color ?? STREAMLINES_DEFAULTS.color,
      width: streamlines.width ?? STREAMLINES_DEFAULTS.width,
    }
  }
  return {
    color: particles?.color ?? PARTICLES_DEFAULTS.color,
    width: particles?.width ?? PARTICLES_DEFAULTS.width,
  }
}
