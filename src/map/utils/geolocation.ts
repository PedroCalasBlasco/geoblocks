import type { MapGraphic, MapTarget } from '@/map/types/map'
import type {
  LocatedPosition,
  LocateErrorCode,
  LocateFunction,
} from '@/map/types/LocateButtonProps'
import { boundsOf, circleRing } from './geodesy'

/**
 * De dónde salen las posiciones: el navegador ({@link createBrowserSource})
 * o una función del proyecto ({@link createPollingSource}).
 */
export interface PositionSource {
  /**
   * Una posición, cuanto antes: la primera, para volar enseguida. Si falla,
   * rechaza (ver {@link toLocateErrorCode}).
   */
  current(): Promise<LocatedPosition>
  /**
   * Sigue la posición mientras cambia, con toda la precisión que se pidió.
   * Devuelve la función que deja de seguirla.
   */
  watch(
    onPosition: (position: LocatedPosition) => void,
    onError: (error: unknown) => void,
  ): () => void
  /**
   * Si `watch` da posiciones más precisas que `current`: entonces vale la
   * pena afinar la primera posición aunque no se siga.
   */
  refines: boolean
}

/** Si el navegador puede dar la ubicación y, si no, por qué. */
export type GeolocationAvailability =
  'available' | Extract<LocateErrorCode, 'insecure' | 'unsupported'>

/** Opciones de {@link createBrowserSource}. */
export interface BrowserSourceOptions {
  /** Tiempo máximo de espera de una posición, en ms. */
  timeout: number
  /** Pedir la máxima precisión (GPS). */
  highAccuracy: boolean
}

const ERROR_CODES: readonly LocateErrorCode[] = [
  'denied',
  'unavailable',
  'timeout',
  'insecure',
  'unsupported',
]

/**
 * Antigüedad máxima de la posición rápida, en ms. Una posición de hace unos
 * segundos llega al instante y sirve para volar; luego se afina.
 */
const QUICK_MAXIMUM_AGE = 30_000

/** Margen alrededor del círculo de precisión al encuadrarlo, en píxeles. */
const LOCATION_PADDING = 40
/** Opacidad del relleno del círculo de precisión: se ve sin tapar el mapa. */
const ACCURACY_FILL_OPACITY = 0.15
/** Grosor del borde del círculo de precisión, en píxeles. */
const ACCURACY_WEIGHT = 1
/** Radio del punto de la ubicación, en píxeles. */
const POINT_RADIUS = 7
/** Grosor del borde blanco del punto, que lo separa de cualquier fondo. */
const POINT_BORDER_WEIGHT = 2
const POINT_BORDER_COLOR = '#ffffff'

/** Los códigos numéricos de `GeolocationPositionError`. */
const POSITION_ERROR_CODES: Record<number, LocateErrorCode> = {
  1: 'denied',
  2: 'unavailable',
  3: 'timeout',
}

/**
 * Comprueba si se puede usar la Geolocation API. El navegador solo la deja
 * usar en un contexto seguro (HTTPS o localhost): fuera de él, la pide y
 * falla siempre, así que conviene saberlo antes para deshabilitar el botón.
 */
export function geolocationAvailability(): GeolocationAvailability {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'unsupported'
  if (!window.isSecureContext) return 'insecure'
  if (!('geolocation' in navigator)) return 'unsupported'
  return 'available'
}

/**
 * Traduce un error de posición a un {@link LocateErrorCode}: los
 * `GeolocationPositionError` del navegador (código 1, 2 o 3) y los objetos
 * `{ code }` que rechace una `LocateFunction`. Cualquier otro error se toma
 * como `'unavailable'`.
 */
export function toLocateErrorCode(error: unknown): LocateErrorCode {
  if (typeof error !== 'object' || error === null || !('code' in error)) return 'unavailable'
  const { code } = error
  if (typeof code === 'number') return POSITION_ERROR_CODES[code] ?? 'unavailable'
  const known = ERROR_CODES.find((candidate) => candidate === code)
  return known ?? 'unavailable'
}

/**
 * Posiciones de la Geolocation API del navegador, en dos pasos. La primera
 * es rápida: sin alta precisión y admitiendo una posición reciente, porque
 * con alta precisión el navegador espera al GPS (en Windows, al servicio de
 * ubicación del sistema) y puede tardar muchos segundos. `watch` pide ya la
 * precisión de `highAccuracy` y siempre posiciones nuevas.
 */
export function createBrowserSource(options: BrowserSourceOptions): PositionSource {
  const quickOptions: PositionOptions = {
    enableHighAccuracy: false,
    timeout: options.timeout,
    maximumAge: QUICK_MAXIMUM_AGE,
  }
  const watchOptions: PositionOptions = {
    enableHighAccuracy: options.highAccuracy,
    timeout: options.timeout,
    maximumAge: 0,
  }
  return {
    refines: options.highAccuracy,
    current: () =>
      new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          (position) => resolve(toLocatedPosition(position)),
          reject,
          quickOptions,
        )
      }),
    watch(onPosition, onError) {
      const id = navigator.geolocation.watchPosition(
        (position) => onPosition(toLocatedPosition(position)),
        onError,
        watchOptions,
      )
      return () => navigator.geolocation.clearWatch(id)
    },
  }
}

/**
 * Posiciones de una función del proyecto. Para seguir la posición la vuelve
 * a llamar cada `interval` ms (la primera vez también tras `interval`: la
 * posición recién obtenida con `current` ya es la actual), siempre tras
 * terminar la anterior, para que dos llamadas lentas no se solapen.
 */
export function createPollingSource(locate: LocateFunction, interval: number): PositionSource {
  return {
    current: locate,
    // La función del proyecto da siempre la misma precisión: no hay nada que afinar.
    refines: false,
    watch(onPosition, onError) {
      let isStopped = false
      let timer: ReturnType<typeof setTimeout> | undefined

      async function poll(): Promise<void> {
        try {
          const position = await locate()
          if (!isStopped) onPosition(position)
        } catch (error) {
          if (!isStopped) onError(error)
        }
        if (!isStopped) timer = setTimeout(poll, interval)
      }

      timer = setTimeout(poll, interval)
      return () => {
        isStopped = true
        clearTimeout(timer)
      }
    },
  }
}

function toLocatedPosition(position: GeolocationPosition): LocatedPosition {
  return {
    coordinates: { lat: position.coords.latitude, lng: position.coords.longitude },
    accuracy: position.coords.accuracy,
  }
}

/**
 * Gráficos de una ubicación: el círculo de precisión (si `showAccuracy` y
 * hay radio) y el punto encima, con borde blanco.
 *
 * @param position Posición a pintar.
 * @param options `color`: color concreto del punto y del círculo.
 * @returns Los `MapGraphic` para `MapAdapter.setGraphics`.
 */
export function buildLocationGraphics(
  position: LocatedPosition,
  { color, showAccuracy }: { color: string; showAccuracy: boolean },
): MapGraphic[] {
  const { lat, lng } = position.coordinates
  const point: MapGraphic = {
    id: 'position',
    geometry: { type: 'Point', coordinates: [lng, lat] },
    style: {
      color: POINT_BORDER_COLOR,
      fillColor: color,
      weight: POINT_BORDER_WEIGHT,
      radius: POINT_RADIUS,
    },
  }
  if (!showAccuracy || position.accuracy <= 0) return [point]
  const ring = circleRing(position.coordinates, position.accuracy).map(
    (vertex): [number, number] => [vertex.lng, vertex.lat],
  )
  const accuracy: MapGraphic = {
    id: 'accuracy',
    geometry: { type: 'Polygon', coordinates: [ring] },
    style: { color, fillColor: color, fillOpacity: ACCURACY_FILL_OPACITY, weight: ACCURACY_WEIGHT },
  }
  return [accuracy, point]
}

/**
 * Adónde volar para mostrar una ubicación: a `zoom` si el círculo de
 * precisión cabe y, si no, lo justo para encuadrarlo entero (una posición
 * por wifi puede tener kilómetros de incertidumbre).
 */
export function locationTarget(position: LocatedPosition, zoom: number): MapTarget {
  const bounds =
    position.accuracy > 0 ? boundsOf(circleRing(position.coordinates, position.accuracy)) : null
  if (!bounds) return { center: position.coordinates, zoom }
  return { bounds, padding: LOCATION_PADDING, maxZoom: zoom }
}
