/**
 * Capa base de los mapas que crean `GBMap` y los motores (el minimapa).
 */

/** Capa base resuelta: siempre con teselas y atribución; en MapLibre, quizá un estilo. */
export interface ResolvedBaseLayer {
  tileLayer: string
  style?: string | Record<string, unknown>
  attribution: string
}

/**
 * Estilo mínimo de MapLibre que pinta teselas ráster (p. ej. de OpenStreetMap).
 *
 * @param tileUrl - Plantilla de teselas `{z}/{x}/{y}`.
 * @param attribution - Atribución de las teselas.
 * @returns El estilo.
 */
export function buildRasterStyle(tileUrl: string, attribution: string): Record<string, unknown> {
  return {
    version: 8,
    sources: {
      'raster-tiles': {
        type: 'raster',
        tiles: [tileUrl],
        tileSize: 256,
        attribution,
      },
    },
    layers: [{ id: 'raster-tiles', type: 'raster', source: 'raster-tiles' }],
  }
}
