/**
 * Si el sistema pide reducir el movimiento (`prefers-reduced-motion`): los
 * vuelos y desplazamientos del mapa se hacen entonces sin animación.
 *
 * @returns `true` si hay que evitar las animaciones.
 */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}
