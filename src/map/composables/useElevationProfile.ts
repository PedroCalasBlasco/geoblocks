import { onBeforeUnmount, ref, shallowRef, watch, type Ref } from 'vue'
import type { ElevationProfile, ElevationProvider } from '@/map/types/ElevationProfileProps'
import { buildProfile, sampleLine } from '@/map/utils/elevation'

/** Opciones de {@link useElevationProfile}. */
export interface ElevationProfileOptions {
  /** La línea, `[lng, lat][]`, o `null`. */
  line: () => readonly [number, number][] | null
  /** La función de alturas del proyecto. */
  elevation: () => ElevationProvider
  /** Cuántos puntos pedir a lo largo de la línea. */
  samples: () => number
  /** Llegó el perfil de una línea, o `null` al quitarla. */
  onChange: (profile: ElevationProfile | null) => void
  /** La función de alturas falló. */
  onError: (error: unknown) => void
}

/** Lo que devuelve {@link useElevationProfile}. */
export interface ElevationProfileState {
  /** El perfil de la línea actual, o `null` (sin línea, cargando o con error). */
  profile: Readonly<Ref<ElevationProfile | null>>
  /** Si se están pidiendo las alturas. */
  isLoading: Readonly<Ref<boolean>>
  /** Si la última petición falló. */
  hasError: Readonly<Ref<boolean>>
}

/**
 * Pide las alturas de una línea cada vez que cambia y monta su perfil. Si la
 * línea cambia antes de que llegue la respuesta, aborta la petición anterior
 * (con el `AbortSignal` que recibe la función) y descarta lo que devuelva.
 *
 * @param options - La línea, la función de alturas, cuántos puntos y a quién avisar.
 * @returns El perfil y el estado de la petición.
 */
export function useElevationProfile(options: ElevationProfileOptions): ElevationProfileState {
  const profile = shallowRef<ElevationProfile | null>(null)
  const isLoading = ref(false)
  const hasError = ref(false)
  let controller: AbortController | null = null

  watch([options.line, options.samples, options.elevation], load, { immediate: true })
  onBeforeUnmount(() => controller?.abort())

  async function load(): Promise<void> {
    controller?.abort()
    controller = null
    hasError.value = false
    const line = options.line()
    if (!line || line.length < 2) {
      finish(null)
      return
    }
    const current = new AbortController()
    controller = current
    isLoading.value = true
    const sampled = sampleLine(
      line.map(([lng, lat]) => ({ lat, lng })),
      options.samples(),
    )
    try {
      const points = sampled.coordinates.map<[number, number]>(({ lat, lng }) => [lng, lat])
      const elevations = await options.elevation()(points, current.signal)
      if (current.signal.aborted) return
      if (elevations.length !== points.length) {
        throw new Error(`Se esperaban ${points.length} alturas y llegaron ${elevations.length}.`)
      }
      finish(buildProfile(sampled, elevations))
    } catch (error) {
      if (current.signal.aborted) return
      hasError.value = true
      finish(null)
      options.onError(error)
    }
  }

  function finish(next: ElevationProfile | null): void {
    isLoading.value = false
    const changed = next !== null || profile.value !== null
    profile.value = next
    if (changed) options.onChange(next)
  }

  return { profile, isLoading, hasError }
}
