/**
 * Huecos de una capa `'frames'`: la capa tiene un número fijo de capas del
 * motor (huecos), y en cada uno carga un fotograma. Al avanzar, el hueco del
 * fotograma que queda lejos pasa a cargar el que entra por delante. Así los
 * ids de las capas del motor no cambian (el recorte y el orden de MapLibre los
 * necesitan fijos) y nunca hay más de `2 × preload + 1` fotogramas cargados.
 *
 * Es puro: los motores solo aplican lo que devuelve.
 */

/**
 * Cuántos huecos necesita una capa: uno por fotograma si caben todos en la
 * ventana, y si no, el tamaño de la ventana.
 *
 * @param count - Fotogramas de la capa.
 * @param preload - Fotogramas cargados a cada lado del que se ve.
 */
export function frameSlotCount(count: number, preload: number): number {
  return Math.max(0, Math.min(count, 2 * preload + 1))
}

/**
 * Los fotogramas que tienen que estar cargados: el actual y `preload` a cada
 * lado, dando la vuelta (la reproducción vuelve al principio al acabar). El
 * actual va primero, y después los más cercanos.
 *
 * @param current - Índice del fotograma que se ve.
 * @param count - Fotogramas de la capa.
 * @param preload - Fotogramas cargados a cada lado.
 * @returns Índices sin repetir, como mucho `2 × preload + 1`.
 */
export function frameWindow(current: number, count: number, preload: number): number[] {
  if (count <= 0) return []
  const window = [mod(current, count)]
  for (let distance = 1; distance <= preload; distance++) {
    for (const index of [current + distance, current - distance]) {
      const frame = mod(index, count)
      if (!window.includes(frame)) window.push(frame)
    }
  }
  return window
}

/**
 * Reparte los fotogramas de la ventana entre los huecos: los que ya estaban
 * cargados se quedan en su hueco, y los que entran ocupan los huecos libres.
 *
 * @param previous - Fotograma de cada hueco ahora (`null` si está vacío).
 * @param window - Fotogramas que tienen que estar cargados (`frameWindow`).
 * @returns El fotograma de cada hueco después, con la misma longitud que `previous`.
 */
export function assignFrameSlots(
  previous: readonly (number | null)[],
  window: readonly number[],
): (number | null)[] {
  const wanted = new Set(window.slice(0, previous.length))
  const next = previous.map((frame) => (frame !== null && wanted.has(frame) ? frame : null))
  const missing = [...wanted].filter((frame) => !next.includes(frame))
  return next.map((frame) => frame ?? missing.shift() ?? null)
}

function mod(value: number, count: number): number {
  return ((value % count) + count) % count
}
