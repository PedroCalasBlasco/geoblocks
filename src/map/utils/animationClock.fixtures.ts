import type { AnimationClock, AnimationFrame, AnimationSubscriber } from './animationClock'

/**
 * Reloj a mano para los tests de los efectos: `emit` pinta un fotograma a
 * todos los suscritos y `size` dice cuántos quedan.
 */
export function manualClock() {
  const subscribers = new Set<AnimationSubscriber>()
  const clock: AnimationClock = {
    subscribe: (subscriber) => {
      subscribers.add(subscriber)
      subscriber.frame({ time: 0, isStill: false })
      return () => subscribers.delete(subscriber)
    },
    pause: () => undefined,
    hold: () => undefined,
    isStill: () => false,
    destroy: () => subscribers.clear(),
  }
  return {
    clock,
    emit: (frame: AnimationFrame) => subscribers.forEach((subscriber) => subscriber.frame(frame)),
    size: () => subscribers.size,
  }
}
