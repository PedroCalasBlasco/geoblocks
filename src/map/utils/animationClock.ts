/**
 * Reloj común de las animaciones de las capas de un mapa: un único
 * `requestAnimationFrame` para todos los efectos (flujo, pulso...), en vez de
 * un bucle por capa. Es puro (el planificador se inyecta) y no sabe de motores
 * ni del DOM: `useAnimationClock` le dice cuándo pararse.
 *
 * Hay dos formas de pararlo, y no significan lo mismo:
 *
 * - **Pausa** (`pause`): la pestaña está oculta o el mapa no se ve. Nadie mira,
 *   así que se deja de pintar y cada efecto se queda en su último fotograma.
 *   El tiempo no avanza: al volver, sigue donde estaba.
 * - **Quieto** (`hold`): movimiento reducido, `GBMap animations="off"` o una
 *   exportación. Se mira pero no se debe mover, así que cada efecto se pinta
 *   una vez en su versión quieta, que dice lo mismo sin moverse.
 */

/** Lo que recibe cada efecto en cada fotograma. */
export interface AnimationFrame {
  /** Segundos de animación desde que arrancó el reloj (no avanza en pausa ni quieto). */
  time: number
  /** Si el efecto tiene que pintarse en su versión quieta. */
  isStill: boolean
}

/** Un efecto suscrito al reloj. */
export interface AnimationSubscriber {
  /** Pinta el efecto en un instante. Se llama también una vez al quedarse quieto. */
  frame: (frame: AnimationFrame) => void
  /**
   * Fotogramas por segundo como máximo: en MapLibre cada cambio de `paint`
   * repinta el mapa entero, y no hace falta más para que el movimiento se vea
   * continuo.
   *
   * @default 30
   */
  fps?: number
}

/** El reloj de un mapa. */
export interface AnimationClock {
  /**
   * Suscribe un efecto. Se pinta enseguida (en su versión quieta si toca), y
   * después en cada fotograma mientras el reloj corra.
   *
   * @returns Cómo darlo de baja.
   */
  subscribe: (subscriber: AnimationSubscriber) => () => void
  /** Pausa (`true`) o reanuda por un motivo; corre si no queda ningún motivo. */
  pause: (reason: string, isPaused: boolean) => void
  /** Deja quietos (`true`) o vuelve a mover los efectos por un motivo. */
  hold: (reason: string, isHeld: boolean) => void
  /** Si los efectos están en su versión quieta. */
  isStill: () => boolean
  /** Para el reloj y suelta a todos los efectos. */
  destroy: () => void
}

/** Cómo pide fotogramas el reloj: `requestAnimationFrame` en el navegador; uno falso en los tests. */
export interface FrameScheduler {
  request: (callback: (timestamp: number) => void) => number
  cancel: (handle: number) => void
}

interface Subscription {
  subscriber: AnimationSubscriber
  /** Instante (en segundos de animación) del último fotograma que se le pintó. */
  lastTime: number
}

const DEFAULT_FPS = 30
const MS_PER_SECOND = 1000
/**
 * Un poco de holgura al comparar con el intervalo del límite de fps: los
 * fotogramas del navegador no llegan a intervalos exactos, y sin ella un
 * efecto a 30 fps en una pantalla de 60 Hz se saltaría fotogramas de más.
 */
const FPS_TOLERANCE = 0.9

const browserScheduler: FrameScheduler = {
  request: (callback) => window.requestAnimationFrame(callback),
  cancel: (handle) => window.cancelAnimationFrame(handle),
}

/**
 * Crea el reloj de un mapa.
 *
 * @param scheduler - Cómo pedir fotogramas. Por defecto, `requestAnimationFrame`.
 * @returns El reloj, parado hasta que tenga algún efecto.
 */
export function createAnimationClock(scheduler: FrameScheduler = browserScheduler): AnimationClock {
  const subscriptions = new Set<Subscription>()
  const pauses = new Set<string>()
  const holds = new Set<string>()
  /** Segundos de animación acumulados hasta el último fotograma. */
  let time = 0
  /** Marca de tiempo del navegador del último fotograma, o `null` si el reloj no corría. */
  let lastTimestamp: number | null = null
  let handle: number | null = null

  function isRunning(): boolean {
    return subscriptions.size > 0 && pauses.size === 0 && holds.size === 0
  }

  function update(): void {
    if (isRunning()) {
      if (handle === null) handle = scheduler.request(tick)
      return
    }
    stop()
  }

  function stop(): void {
    if (handle !== null) scheduler.cancel(handle)
    handle = null
    // El tiempo parado no cuenta: al volver, el efecto sigue donde estaba.
    lastTimestamp = null
  }

  function tick(timestamp: number): void {
    handle = null
    if (lastTimestamp !== null) time += (timestamp - lastTimestamp) / MS_PER_SECOND
    lastTimestamp = timestamp
    for (const subscription of subscriptions) paintIfDue(subscription)
    if (isRunning()) handle = scheduler.request(tick)
  }

  function paintIfDue(subscription: Subscription): void {
    const interval = 1 / (subscription.subscriber.fps ?? DEFAULT_FPS)
    if (time - subscription.lastTime < interval * FPS_TOLERANCE) return
    subscription.lastTime = time
    subscription.subscriber.frame({ time, isStill: false })
  }

  function paintStill(subscription: Subscription): void {
    subscription.subscriber.frame({ time, isStill: true })
  }

  function setReason(reasons: Set<string>, reason: string, isActive: boolean): boolean {
    const wasActive = reasons.has(reason)
    if (isActive) reasons.add(reason)
    else reasons.delete(reason)
    return wasActive !== isActive
  }

  return {
    subscribe(subscriber) {
      const subscription: Subscription = { subscriber, lastTime: time }
      subscriptions.add(subscription)
      subscriber.frame({ time, isStill: holds.size > 0 })
      update()
      return () => {
        subscriptions.delete(subscription)
        update()
      }
    },
    pause(reason, isPaused) {
      if (setReason(pauses, reason, isPaused)) update()
    },
    hold(reason, isHeld) {
      const wasStill = holds.size > 0
      if (!setReason(holds, reason, isHeld)) return
      const isStill = holds.size > 0
      update()
      if (isStill === wasStill) return
      if (isStill) subscriptions.forEach(paintStill)
      // Al soltarlo, cada efecto vuelve a moverse desde donde estaba.
      else subscriptions.forEach((subscription) => subscription.subscriber.frame({ time, isStill }))
    },
    isStill: () => holds.size > 0,
    destroy() {
      subscriptions.clear()
      stop()
    },
  }
}
