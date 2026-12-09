import type { LegendAdapter } from '@/map/types/legend'
import { CRESTS_DEFAULTS } from '@/map/layers/style/crests'
import { PARTICLES_DEFAULTS } from '@/map/layers/style/particles'
import { DEFAULT_LEGEND_CONTEXT, legendFromStyle } from './fromStyle'

/**
 * Leyenda de una capa `'vectorfield'`: las partículas se explican como una
 * línea con su color y su grosor, así que un color por velocidad da la misma
 * rampa o las mismas clases que una línea con `{ property: 'speed', ... }`, y
 * un color fijo, una fila con el nombre de la capa. Las crestas de oleaje
 * (`style.crests`) se explican igual, con su color y su grosor.
 */
export const vectorFieldLegendAdapter: LegendAdapter = {
  name: 'Campo de vectores',
  supports: 'vectorfield',
  canHandle: (layer) => layer.type === 'vectorfield',
  generateLegend: (layer, context = DEFAULT_LEGEND_CONTEXT) => {
    const { particles, crests } = layer.style ?? {}
    const line = crests
      ? {
          color: crests.color ?? CRESTS_DEFAULTS.color,
          width: crests.width ?? CRESTS_DEFAULTS.width,
        }
      : {
          color: particles?.color ?? PARTICLES_DEFAULTS.color,
          width: particles?.width ?? PARTICLES_DEFAULTS.width,
        }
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
