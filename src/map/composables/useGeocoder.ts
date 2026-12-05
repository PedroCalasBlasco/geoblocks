import { computed, inject, provide, type ComputedRef, type InjectionKey } from 'vue'
import type { Geocoder } from '@/map/types/geocoding'
import { createNominatimGeocoder } from '@/map/geocoding/nominatim'

const GEOCODER_KEY: InjectionKey<Geocoder> = Symbol('gb-geocoder')

/**
 * Nominatim público, creado la primera vez que algún widget lo necesita. Es
 * uno solo para toda la página, así que el límite de una petición por segundo
 * y la caché valen para todos los widgets a la vez.
 */
let defaultGeocoder: Geocoder | undefined

/**
 * Elige el geocodificador de los widgets descendientes (búsqueda de
 * direcciones, «¿qué hay aquí?»). Llámalo una vez en la raíz de la app para
 * usar otro servidor que no sea el Nominatim público.
 *
 * @param geocoder - Un {@link Geocoder}: el de `createNominatimGeocoder` con
 * otro `baseUrl`, o uno propio para cualquier otro servicio.
 *
 * @example
 * ```ts
 * provideGeocoder(createNominatimGeocoder({ baseUrl: 'https://nominatim.mi-dominio.es' }))
 * ```
 */
export function provideGeocoder(geocoder: Geocoder): void {
  provide(GEOCODER_KEY, geocoder)
}

/**
 * El geocodificador que debe usar un widget: el de su prop `geocoder` si la
 * tiene, si no el de {@link provideGeocoder} y, si nadie lo eligió, el
 * Nominatim público.
 *
 * @param explicit - Getter de la prop `geocoder` del widget.
 * @returns El geocodificador resuelto, reactivo a los cambios de la prop.
 */
export function useGeocoder(explicit: () => Geocoder | undefined): ComputedRef<Geocoder> {
  const provided = inject(GEOCODER_KEY, null)
  return computed(() => explicit() ?? provided ?? getDefaultGeocoder())
}

function getDefaultGeocoder(): Geocoder {
  defaultGeocoder ??= createNominatimGeocoder()
  return defaultGeocoder
}
