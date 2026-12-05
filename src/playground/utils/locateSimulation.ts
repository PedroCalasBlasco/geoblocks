import type { LocatedPosition, LocateFunction } from '@/map/types/LocateButtonProps'

/** Simulaciones de ubicación del playground: la real del navegador o una inventada. */
export type LocateSimulation =
  'browser' | 'madrid' | 'moving' | 'wifi' | 'denied' | 'unavailable' | 'timeout'

export const LOCATE_SIMULATIONS: LocateSimulation[] = [
  'browser',
  'madrid',
  'moving',
  'wifi',
  'denied',
  'unavailable',
  'timeout',
]

/** Lo que tarda una posición simulada: lo justo para ver el spinner. */
const SIMULATED_DELAY = 700

const PUERTA_DEL_SOL: LocatedPosition = {
  coordinates: { lat: 40.41694, lng: -3.70361 },
  accuracy: 12,
}

/** Un paseo por la calle de Alcalá, un punto por llamada (para probar el seguimiento). */
const WALK: [number, number][] = [
  [40.41694, -3.70361],
  [40.41758, -3.70139],
  [40.41835, -3.69882],
  [40.41918, -3.69595],
  [40.41992, -3.69339],
  [40.42002, -3.68873],
]

function wait(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, SIMULATED_DELAY))
}

/**
 * La función `locate` de cada simulación, o `undefined` para usar la
 * Geolocation API del navegador.
 */
export function simulatedLocate(simulation: LocateSimulation): LocateFunction | undefined {
  if (simulation === 'browser') return undefined
  if (simulation === 'moving') return walk()
  return async () => {
    await wait()
    if (simulation === 'madrid') return PUERTA_DEL_SOL
    // Una posición por wifi: kilómetros de incertidumbre, para ver cómo se aleja el zoom.
    if (simulation === 'wifi') return { ...PUERTA_DEL_SOL, accuracy: 2500 }
    throw Object.assign(new Error(simulation), { code: simulation })
  }
}

function walk(): LocateFunction {
  let step = 0
  return async () => {
    await wait()
    const [lat, lng] = WALK[step % WALK.length] ?? [0, 0]
    step++
    return { coordinates: { lat, lng }, accuracy: 6 }
  }
}
