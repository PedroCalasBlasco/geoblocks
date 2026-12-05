import { readonly, ref, shallowRef, type Ref } from 'vue'
import { useLocale } from '@/core/composables/useLocale'
import type { Geocoder, GeocodeResult } from '@/map/types/geocoding'
import type { LatLng } from '@/map/types/map'
import type {
  ReverseGeocodeErrorEvent,
  ReverseGeocodeStatus,
} from '@/map/types/ReverseGeocodeProps'

/** A quién avisa {@link useReverseGeocode} cuando termina una consulta. */
export interface ReverseGeocodeHandlers {
  onFound(coordinates: LatLng, result: GeocodeResult): void
  onError(event: ReverseGeocodeErrorEvent): void
}

/** Lo que devuelve {@link useReverseGeocode}. */
export interface ReverseGeocodeController {
  status: Readonly<Ref<ReverseGeocodeStatus>>
  /** El último punto consultado, o `null`. */
  point: Readonly<Ref<LatLng | null>>
  /** La dirección encontrada, con `status: 'found'`. */
  result: Readonly<Ref<GeocodeResult | null>>
  /** Activa el modo: espera un punto. */
  activate(): void
  /** Lo apaga: cancela la consulta en curso y olvida el punto y la dirección. */
  deactivate(): void
  /** Consulta la dirección de un punto (si el modo está activo). */
  query(point: LatLng): Promise<void>
}

/**
 * Estado de «¿qué hay aquí?»: el modo, el punto consultado y su dirección,
 * sin mapa ni interfaz. Cada consulta cancela la anterior, así que un clic
 * nuevo antes de que llegue la respuesta no la pisa con una vieja.
 *
 * @param geocoder - Getter del geocodificador (el de `useGeocoder`).
 * @param handlers - A quién avisar del resultado.
 * @returns El estado y cómo activar, apagar y consultar.
 */
export function useReverseGeocode(
  geocoder: () => Geocoder,
  handlers: ReverseGeocodeHandlers,
): ReverseGeocodeController {
  const { intlLocale } = useLocale()
  const status = ref<ReverseGeocodeStatus>('idle')
  const point = shallowRef<LatLng | null>(null)
  const result = shallowRef<GeocodeResult | null>(null)
  let controller: AbortController | null = null

  function activate(): void {
    if (status.value === 'idle') status.value = 'waiting'
  }

  function deactivate(): void {
    controller?.abort()
    controller = null
    status.value = 'idle'
    point.value = null
    result.value = null
  }

  async function query(target: LatLng): Promise<void> {
    if (status.value === 'idle') return
    controller?.abort()
    const current = new AbortController()
    controller = current
    point.value = target
    result.value = null
    status.value = 'searching'
    try {
      const found = await geocoder().reverse(target, {
        language: intlLocale.value,
        signal: current.signal,
      })
      if (!current.signal.aborted) settle(target, found)
    } catch (error) {
      if (!current.signal.aborted) fail(target, error)
    }
  }

  function settle(target: LatLng, found: GeocodeResult | null): void {
    result.value = found
    status.value = found ? 'found' : 'not-found'
    if (found) handlers.onFound(target, found)
    else handlers.onError({ coordinates: target, reason: 'not-found' })
  }

  function fail(target: LatLng, error: unknown): void {
    status.value = 'error'
    handlers.onError({ coordinates: target, reason: 'failed', error })
  }

  return {
    status: readonly(status),
    point: readonly(point),
    result: readonly(result),
    activate,
    deactivate,
    query,
  }
}
