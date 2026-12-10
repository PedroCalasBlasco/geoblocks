import type { ComponentPublicInstance } from 'vue'

/**
 * Lo que expone un componente hijo con `defineExpose`, leído desde un ref de
 * función (`:ref="setCalendar"`).
 *
 * Sobre otro componente, la librería usa refs de función y nunca refs por
 * nombre (`ref="calendar"`): con un ref por nombre, vue-tsc mete la instancia
 * entera del hijo en el tipo publicado del padre, y ese `.d.ts` no compila en
 * los proyectos sin `skipLibCheck` (lo comprueba `npm run check:types`, y
 * ESLint prohíbe el ref por nombre).
 *
 * @param instance - Lo que Vue pasa al ref de función: la instancia del hijo, o `null` al desmontarlo.
 * @returns La API expuesta por el hijo, o `null` si no está montado.
 *
 * @example
 * ```ts
 * const calendar = shallowRef<{ focusActive(): void } | null>(null)
 * function setCalendar(instance: Element | ComponentPublicInstance | null): void {
 *   calendar.value = exposedOf(instance)
 * }
 * ```
 */
export function exposedOf<T extends object>(
  instance: Element | ComponentPublicInstance | null,
): T | null {
  // Vue devuelve el proxy de lo expuesto: su tipo real solo lo conoce el hijo.
  return instance as unknown as T | null
}
