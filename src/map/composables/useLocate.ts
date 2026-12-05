import { onBeforeUnmount, readonly, ref, shallowRef, type Ref } from 'vue'
import type { LocatedPosition, LocateErrorCode, LocateStatus } from '@/map/types/LocateButtonProps'
import { toLocateErrorCode, type PositionSource } from '@/map/utils/geolocation'

/** Avisos de {@link useLocate} a quien lo usa. */
export interface LocateHandlers {
  /** Llegó una posición. `isFirst`: es la primera desde que se empezó a localizar o seguir. */
  onPosition(position: LocatedPosition, isFirst: boolean): void
  /** No se pudo obtener la posición. */
  onError(code: LocateErrorCode): void
  /** Empezó o terminó el seguimiento. */
  onFollowingChange(isFollowing: boolean): void
}

/** Estado y acciones de {@link useLocate}. */
export interface LocateController {
  status: Readonly<Ref<LocateStatus>>
  /** Última posición, o `null` si no hay ninguna. */
  position: Readonly<Ref<LocatedPosition | null>>
  /** Por qué falló, mientras `status` es `'error'`. */
  errorCode: Readonly<Ref<LocateErrorCode | null>>
  /** Si está siguiendo la posición (o esperando la primera para seguirla). */
  isFollowing: Readonly<Ref<boolean>>
  /** Pide una posición. Deja de seguir si lo estaba haciendo. */
  locate(): Promise<void>
  /** Empieza a seguir la posición. */
  startFollowing(): void
  /** Deja de seguirla y se queda con la última posición. */
  stopFollowing(): void
  /** Deja de seguirla y olvida la posición. */
  reset(): void
}

/**
 * Máquina de estados de "ir a mi ubicación": `idle` → `locating` →
 * `located` ⇄ `following`, y `error` si falla. No sabe nada del mapa: avisa
 * con `handlers` y quien lo usa decide qué pintar y adónde volar.
 *
 * Mientras sigue la posición, solo un permiso denegado lo para: un tiempo
 * agotado o una posición perdida son pasajeros con el navegador vigilando.
 *
 * @param source Devuelve de dónde salen las posiciones (se lee en cada acción).
 * @param handlers Avisos de posición, error y seguimiento.
 * @returns El estado y las acciones. Al desmontar deja de seguir la posición.
 */
export function useLocate(
  source: () => PositionSource,
  handlers: LocateHandlers,
): LocateController {
  /** Se incrementa en cada acción: una respuesta de una petición anterior se descarta. */
  let request = 0
  let stopWatch: (() => void) | null = null

  const status = ref<LocateStatus>('idle')
  const position = shallowRef<LocatedPosition | null>(null)
  const errorCode = ref<LocateErrorCode | null>(null)
  const isFollowing = ref(false)

  onBeforeUnmount(() => {
    request++
    stopWatch?.()
    stopWatch = null
  })

  async function locate(): Promise<void> {
    stopWatching()
    const id = ++request
    status.value = 'locating'
    try {
      const result = await source().current()
      if (id !== request) return
      accept(result, true)
      status.value = 'located'
    } catch (error) {
      if (id !== request) return
      fail(toLocateErrorCode(error))
    }
  }

  function startFollowing(): void {
    if (stopWatch) return
    request++
    let isAwaitingFirst = status.value !== 'located'
    status.value = isAwaitingFirst ? 'locating' : 'following'
    isFollowing.value = true
    handlers.onFollowingChange(true)
    stopWatch = source().watch(
      (result) => {
        accept(result, isAwaitingFirst)
        isAwaitingFirst = false
        status.value = 'following'
      },
      (error) => {
        const code = toLocateErrorCode(error)
        if (code !== 'denied' && !isAwaitingFirst) return
        stopWatching()
        fail(code)
      },
    )
  }

  function stopFollowing(): void {
    if (!stopWatch) return
    stopWatching()
    status.value = position.value ? 'located' : 'idle'
  }

  function reset(): void {
    request++
    stopWatching()
    position.value = null
    errorCode.value = null
    status.value = 'idle'
  }

  function stopWatching(): void {
    if (!stopWatch) return
    stopWatch()
    stopWatch = null
    isFollowing.value = false
    handlers.onFollowingChange(false)
  }

  function accept(result: LocatedPosition, isFirst: boolean): void {
    position.value = result
    errorCode.value = null
    handlers.onPosition(result, isFirst)
  }

  function fail(code: LocateErrorCode): void {
    position.value = null
    errorCode.value = code
    status.value = 'error'
    handlers.onError(code)
  }

  return {
    status: readonly(status),
    position: readonly(position),
    errorCode: readonly(errorCode),
    isFollowing: readonly(isFollowing),
    locate,
    startFollowing,
    stopFollowing,
    reset,
  }
}
