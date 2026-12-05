import {
  computed,
  onBeforeUnmount,
  readonly,
  ref,
  shallowRef,
  type ComputedRef,
  type Ref,
} from 'vue'
import type { LocatedPosition, LocateErrorCode, LocateStatus } from '@/map/types/LocateButtonProps'
import { toLocateErrorCode, type PositionSource } from '@/map/utils/geolocation'

/** Opciones de {@link useLocate}, leídas en cada activación. */
export interface LocateOptions {
  /** De dónde salen las posiciones. */
  source: () => PositionSource
  /** Si, una vez localizado, se sigue la posición mientras esté activo. */
  follow: () => boolean
  /** Cuánto tiempo, como mucho, se afina la primera posición sin seguir, en ms. */
  refineTime: () => number
}

/** Avisos de {@link useLocate} a quien lo usa. */
export interface LocateHandlers {
  /**
   * Llegó una posición. `isFirst`: es la primera desde que se activó; las
   * demás son una posición más precisa o, al seguir, la nueva posición.
   */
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
  /** Si está activo: buscando, localizado o siguiendo. */
  isActive: ComputedRef<boolean>
  /** Busca la posición y, según `follow`, la sigue o la afina. */
  activate(): Promise<void>
  /** Lo para todo y olvida la posición. */
  deactivate(): void
  /** Empieza a seguir la posición ya localizada (p. ej. al activar `follow`). */
  startFollowing(): void
  /** Deja de seguirla y se queda con la última posición (p. ej. al quitar `follow`). */
  stopFollowing(): void
}

/** Precisión a partir de la cual no merece la pena seguir afinando, en metros. */
const REFINED_ACCURACY = 20

/**
 * Máquina de estados de "mi ubicación": `idle` → `locating` → `located` o
 * `following`, y de vuelta a `idle` al desactivar; `error` si falla. No sabe
 * nada del mapa: avisa con `handlers` y quien lo usa decide qué pintar.
 *
 * La primera posición es la rápida de la fuente, para volar enseguida.
 * Después, si sigue, vigila la posición con toda la precisión; si no, y la
 * fuente lo permite, la afina un rato (hasta {@link REFINED_ACCURACY} m o
 * `refineTime`), quedándose solo con posiciones mejores.
 *
 * @param options Fuente de posiciones, seguimiento y tiempo para afinar.
 * @param handlers Avisos de posición, error y seguimiento.
 * @returns El estado y las acciones. Al desmontar lo para todo.
 */
export function useLocate(options: LocateOptions, handlers: LocateHandlers): LocateController {
  /** Se incrementa en cada acción: una respuesta de una petición anterior se descarta. */
  let request = 0
  let stopWatch: (() => void) | null = null
  let refineTimer: ReturnType<typeof setTimeout> | undefined

  const status = ref<LocateStatus>('idle')
  const position = shallowRef<LocatedPosition | null>(null)
  const errorCode = ref<LocateErrorCode | null>(null)
  const isFollowing = ref(false)

  const isActive = computed(
    () => status.value === 'locating' || status.value === 'located' || status.value === 'following',
  )

  onBeforeUnmount(() => {
    request++
    stopWatching()
  })

  async function activate(): Promise<void> {
    stopWatching()
    const id = ++request
    const source = options.source()
    const willFollow = options.follow()
    status.value = 'locating'
    setFollowing(willFollow)
    try {
      const result = await source.current()
      if (id !== request) return
      accept(result, true)
    } catch (error) {
      if (id !== request) return
      fail(toLocateErrorCode(error))
      return
    }
    if (willFollow) watchFollowing(source)
    else {
      status.value = 'located'
      if (source.refines) refine(source)
    }
  }

  function deactivate(): void {
    request++
    stopWatching()
    setFollowing(false)
    position.value = null
    errorCode.value = null
    status.value = 'idle'
  }

  function startFollowing(): void {
    if (status.value !== 'located') return
    stopWatching()
    setFollowing(true)
    watchFollowing(options.source())
  }

  function stopFollowing(): void {
    if (status.value !== 'following') return
    stopWatching()
    setFollowing(false)
    status.value = 'located'
  }

  /** Mientras sigue, solo un permiso denegado lo para: lo demás es pasajero. */
  function watchFollowing(source: PositionSource): void {
    status.value = 'following'
    stopWatch = source.watch(
      (result) => accept(result, false),
      (error) => {
        const code = toLocateErrorCode(error)
        if (code === 'denied') fail(code)
      },
    )
  }

  /** Afina sin seguir: solo cuentan las posiciones mejores, y un error deja la que hay. */
  function refine(source: PositionSource): void {
    refineTimer = setTimeout(stopWatching, options.refineTime())
    stopWatch = source.watch((result) => {
      const current = position.value
      if (current && result.accuracy >= current.accuracy) return
      accept(result, false)
      if (result.accuracy <= REFINED_ACCURACY) stopWatching()
    }, stopWatching)
  }

  function stopWatching(): void {
    clearTimeout(refineTimer)
    stopWatch?.()
    stopWatch = null
  }

  function setFollowing(value: boolean): void {
    if (isFollowing.value === value) return
    isFollowing.value = value
    handlers.onFollowingChange(value)
  }

  function accept(result: LocatedPosition, isFirst: boolean): void {
    position.value = result
    errorCode.value = null
    handlers.onPosition(result, isFirst)
  }

  function fail(code: LocateErrorCode): void {
    stopWatching()
    setFollowing(false)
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
    isActive,
    activate,
    deactivate,
    startFollowing,
    stopFollowing,
  }
}
