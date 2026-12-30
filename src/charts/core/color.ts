import { parseColor } from '@/core/utils/contrast'

/** `color` con opacidad `alpha`, como `rgba()`. Acepta hex o `rgb()`. */
export function withAlpha(color: string, alpha: number): string {
  try {
    const [r, g, b] = parseColor(color)
    return `rgba(${r}, ${g}, ${b}, ${alpha})`
  } catch {
    return color
  }
}

/**
 * Tramo de la paleta secuencial para las clases (`--gb-data-seq-300` a
 * `-700`): los pasos más claros no contrastan con la superficie.
 */
const SEQUENTIAL_FROM = 4
const SEQUENTIAL_TO = 12
const SEQUENTIAL_FIRST = 100
const SEQUENTIAL_STEP = 50

/**
 * El color de la clase `index` de `count`: pasos de la paleta secuencial
 * repartidos de la más clara a la más oscura (más valor, más oscura).
 *
 * @param index - La clase, desde 0.
 * @param count - Cuántas clases hay.
 * @returns `'var(--gb-data-seq-<paso>)'`, que respeta el tema claro u oscuro.
 */
export function sequentialClassColor(index: number, count: number): string {
  const share = count > 1 ? index / (count - 1) : 1
  const step = Math.round(SEQUENTIAL_FROM + share * (SEQUENTIAL_TO - SEQUENTIAL_FROM))
  return `var(--gb-data-seq-${SEQUENTIAL_FIRST + step * SEQUENTIAL_STEP})`
}
