import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue'
import type { MapAnimations } from '@/map/types/map'
import {
  createAnimationClock,
  type AnimationClock,
  type FrameScheduler,
} from '@/map/utils/animationClock'

/** Consulta del movimiento reducido del sistema. */
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

/** Motivos con que este composable pausa o deja quieto el reloj. */
const REASON = {
  hidden: 'page-hidden',
  offscreen: 'map-offscreen',
  reducedMotion: 'reduced-motion',
  off: 'animations-off',
} as const

/**
 * El reloj de las animaciones de un mapa (`createAnimationClock`), conectado
 * a lo que decide si se mueven:
 *
 * - Se pausa con la pestaña oculta (`visibilitychange`) y con el mapa fuera de
 *   la vista (`IntersectionObserver`): nadie lo mira, no gasta batería.
 * - Se queda quieto con `prefers-reduced-motion` y con `mode` en `'off'`:
 *   cada efecto se pinta en su versión quieta, que dice lo mismo.
 *
 * Se destruye al desmontar el componente.
 *
 * @param container - Contenedor del mapa, para saber si se ve.
 * @param mode - La prop `animations` del mapa.
 * @param scheduler - Cómo pedir fotogramas (para los tests). Por defecto, `requestAnimationFrame`.
 * @returns El reloj.
 */
export function useAnimationClock(
  container: Ref<HTMLElement | null>,
  mode: () => MapAnimations,
  scheduler?: FrameScheduler,
): AnimationClock {
  const clock = createAnimationClock(scheduler)
  let observer: IntersectionObserver | undefined
  let reducedMotion: MediaQueryList | undefined

  watch(mode, (value) => clock.hold(REASON.off, value === 'off'), { immediate: true })

  onMounted(() => {
    document.addEventListener('visibilitychange', handleVisibilityChange)
    handleVisibilityChange()
    if (typeof window.matchMedia === 'function') {
      reducedMotion = window.matchMedia(REDUCED_MOTION_QUERY)
      reducedMotion.addEventListener('change', handleReducedMotionChange)
      handleReducedMotionChange()
    }
    observeContainer()
  })

  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', handleVisibilityChange)
    reducedMotion?.removeEventListener('change', handleReducedMotionChange)
    observer?.disconnect()
    clock.destroy()
  })

  return clock

  function handleVisibilityChange(): void {
    clock.pause(REASON.hidden, document.visibilityState === 'hidden')
  }

  function handleReducedMotionChange(): void {
    clock.hold(REASON.reducedMotion, reducedMotion?.matches ?? false)
  }

  function observeContainer(): void {
    const element = container.value
    // Sin IntersectionObserver (navegadores antiguos, jsdom), el mapa cuenta como visible.
    if (!element || typeof IntersectionObserver === 'undefined') return
    observer = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1]
      if (entry) clock.pause(REASON.offscreen, !entry.isIntersecting)
    })
    observer.observe(element)
  }
}
