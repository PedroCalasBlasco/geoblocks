import { toValue, type MaybeRefOrGetter } from 'vue'
import { useLocale } from '@/core/composables/useLocale'
import type { LatLng } from '@/map/types/map'
import { formatCoordinates, type CoordinateFormat } from '@/map/utils/coordinates'

/**
 * Escribe coordenadas en el idioma activo de `provideLocale`: números con su
 * separador decimal y hemisferios traducidos (O en español, W en inglés).
 *
 * @param format Formato de los números (o un getter o ref, si puede cambiar). @default 'dms'
 * @returns Una función que da los textos de la latitud y la longitud.
 */
export function useCoordinateFormat(
  format: MaybeRefOrGetter<CoordinateFormat> = 'dms',
): (value: LatLng) => { lat: string; lng: string } {
  const { t, intlLocale } = useLocale()
  return (value) =>
    formatCoordinates(value, {
      format: toValue(format),
      locale: intlLocale.value,
      hemispheres: {
        north: t('coordinates.north'),
        south: t('coordinates.south'),
        east: t('coordinates.east'),
        west: t('coordinates.west'),
      },
    })
}
