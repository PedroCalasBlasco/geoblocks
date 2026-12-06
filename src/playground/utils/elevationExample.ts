import type { ElevationProvider } from '@/map/types/ElevationProfileProps'

/**
 * Datos sintéticos de la demo de `GBMapElevationProfile` (sin backend): un
 * modelo del terreno de la sierra de Guadarrama hecho con unas cuantas
 * montañas gaussianas sobre la meseta, y una función de alturas que responde
 * con un pequeño retraso, como un servicio real.
 */

/** Vista inicial: la sierra de Guadarrama, de Collado Villalba a Peñalara. */
export const ELEVATION_CENTER: [number, number] = [40.75, -3.95]
export const ELEVATION_ZOOM = 11

/** Una línea de ejemplo ([lng, lat]): de la meseta a Peñalara cruzando la sierra. */
export const ELEVATION_SAMPLE_LINE: [number, number][] = [
  [-4.02, 40.64],
  [-3.99, 40.71],
  [-3.955, 40.78],
  [-3.955, 40.85],
]

/** Altura de la meseta (m) y cuánto sube hacia el noroeste por grado. */
const PLATEAU = 650
const PLATEAU_SLOPE = 250
/** Montañas: centro [lng, lat], altura sobre la meseta (m) y anchura (grados). */
const PEAKS: { center: [number, number]; height: number; spread: number }[] = [
  { center: [-3.955, 40.85], height: 1250, spread: 0.04 },
  { center: [-4.01, 40.79], height: 800, spread: 0.05 },
  { center: [-3.9, 40.8], height: 650, spread: 0.06 },
  { center: [-4.06, 40.72], height: 400, spread: 0.07 },
]
/** Retraso de la respuesta, en ms. */
const LATENCY = 400

/**
 * Altura del modelo en un punto, en metros.
 *
 * @param lng - Longitud.
 * @param lat - Latitud.
 * @returns La altura.
 */
export function syntheticElevation(lng: number, lat: number): number {
  const plateau = PLATEAU + PLATEAU_SLOPE * (lat - 40.6 - (lng + 3.95))
  const peaks = PEAKS.reduce((sum, peak) => {
    const dx = lng - peak.center[0]
    const dy = lat - peak.center[1]
    return sum + peak.height * Math.exp(-(dx * dx + dy * dy) / (2 * peak.spread * peak.spread))
  }, 0)
  return Math.round(plateau + peaks)
}

/**
 * Función de alturas de la demo: el modelo sintético con un retraso, que
 * respeta el `AbortSignal`. Con `fail`, falla como un servicio caído.
 *
 * @param fail - Si debe fallar.
 * @returns La función, para la prop `elevation`.
 */
export function createDemoElevation(fail: () => boolean): ElevationProvider {
  return (points, signal) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (fail()) reject(new Error('El servicio de alturas de la demo está caído.'))
        else resolve(points.map(([lng, lat]) => syntheticElevation(lng, lat)))
      }, LATENCY)
      signal.addEventListener('abort', () => {
        clearTimeout(timer)
        reject(signal.reason)
      })
    })
}
