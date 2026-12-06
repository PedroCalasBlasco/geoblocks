/**
 * Piezas comunes de la captura de la vista (`MapEngine.captureImage`) en los
 * dos motores.
 */

/**
 * `crossOrigin` de las teselas de Leaflet. Una imagen de otro origen sin CORS
 * «ensucia» el canvas donde se dibuja, y entonces la vista ya no se puede
 * exportar (`captureImage`). MapLibre pide siempre con CORS; Leaflet, solo
 * si se le indica.
 */
export const TILE_CROSS_ORIGIN = 'anonymous'

/**
 * Crea un canvas del tamaño dado, en píxeles de la imagen.
 *
 * @param width - Ancho en píxeles.
 * @param height - Alto en píxeles.
 * @returns El canvas y su contexto 2D.
 */
export function createCaptureCanvas(
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(width))
  canvas.height = Math.max(1, Math.round(height))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('El navegador no permite dibujar en un canvas 2D')
  return { canvas, context }
}

/**
 * Texto del control de atribución del motor (p. ej. «© OpenStreetMap
 * contributors»), con los espacios normalizados, o `''` si no hay control.
 *
 * @param container - Contenedor del mapa.
 * @param selector - Selector del texto de atribución del motor.
 * @returns La atribución.
 */
export function readAttribution(container: HTMLElement, selector: string): string {
  const text = container.querySelector(selector)?.textContent ?? ''
  return text.replace(/\s+/g, ' ').trim()
}
