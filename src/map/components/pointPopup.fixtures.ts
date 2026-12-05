import { vi } from 'vitest'
import type { Geocoder } from '@/map/types/geocoding'
import type { LatLng, MapPointerEventType, MapPointerHandler } from '@/map/types/map'

/**
 * Añade a un adaptador falso lo que necesita el popup del punto: eventos de
 * puntero y una proyección lineal (1000 px por grado), y deja simularlos.
 */
export function withPointer<T extends object>(adapter: T) {
  const handlers = new Map<MapPointerEventType, Set<MapPointerHandler>>()
  return Object.assign(adapter, {
    onPointer: (type: MapPointerEventType, handler: MapPointerHandler) => {
      handlers.set(type, (handlers.get(type) ?? new Set()).add(handler))
      return () => handlers.get(type)?.delete(handler)
    },
    project: (latlng: LatLng) => ({ x: (latlng.lng + 10) * 1000, y: (50 - latlng.lat) * 1000 }),
    /** Pasa el cursor por una coordenada. */
    hover: (latlng: LatLng) =>
      handlers.get('pointermove')?.forEach((handler) => handler({ type: 'pointermove', latlng })),
    /** Hace clic en una coordenada. */
    click: (latlng: LatLng) =>
      handlers.get('click')?.forEach((handler) => handler({ type: 'click', latlng })),
    /** Hace doble clic en una coordenada (solo el evento `dblclick`). */
    dblclick: (latlng: LatLng) =>
      handlers.get('dblclick')?.forEach((handler) => handler({ type: 'dblclick', latlng })),
    /** Saca el cursor del mapa. */
    leave: () =>
      handlers
        .get('pointerleave')
        ?.forEach((handler) => handler({ type: 'pointerleave', latlng: { lat: 0, lng: 0 } })),
    /** Cuántos listeners de puntero quedan. */
    pointerListeners: () => [...handlers.values()].reduce((count, set) => count + set.size, 0),
  })
}

/** Geocodificador que responde siempre con la misma dirección. */
export function fakeGeocoder(label = 'Puerta del Sol, Madrid'): Geocoder {
  return {
    search: vi.fn(async () => []),
    reverse: vi.fn(async (point: LatLng) => ({ id: label, label, coordinates: point })),
  }
}
