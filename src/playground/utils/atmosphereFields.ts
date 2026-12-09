import type { VectorFieldGrid } from '@/map/types/layers'

/**
 * Campos sintéticos de la atmósfera para los velos de las capas
 * `'vectorfield'` del playground (sin red): un frente nuboso que entra por el
 * noroeste de la Península y una entrada de calima desde el norte de África.
 * Cada rejilla trae el viento (`u` y `v` en m/s) y una banda: la cobertura
 * nubosa (`cover`, %) o la concentración de polvo (`dust`, µg/m³).
 */

/** Paso de las rejillas, en grados. */
const STEP = 0.25

/** Rejilla del frente: la Península entera. */
const FRONT_BBOX: VectorFieldGrid['bbox'] = [-10.5, 35.5, 4.5, 44.5]
/** Centro de la borrasca, al noroeste de Galicia, y su radio de giro (grados). */
const LOW = { at: [-13, 46] as [number, number], radius: 6 }
/** Viento del oeste de fondo y el giro de la borrasca (m/s). */
const WESTERLY = 9
const LOW_WIND = 16
/** El frente frío: una curva del golfo de Cádiz a los Pirineos, su anchura y la nubosidad tras él. */
const FRONT_AXIS: [number, number][] = [
  [-9.5, 36],
  [-7.2, 38.4],
  [-5.6, 40.6],
  [-3.4, 42.4],
  [-0.8, 43.6],
  [2.5, 44.6],
]
const FRONT_HALF_WIDTH = 1.4
const POST_FRONTAL_COVER = 55

/** Rejilla de la calima: del Atlas al Sistema Ibérico. */
const DUST_BBOX: VectorFieldGrid['bbox'] = [-8, 33.5, 5.5, 42.5]
/** Eje de la lengua de polvo, de sur a norte, y su anchura en cada extremo (grados). */
const DUST_AXIS: [number, number][] = [
  [-3.5, 33.5],
  [-2.2, 35.8],
  [-1, 38],
  [0.4, 40.2],
  [1.6, 42.5],
]
const DUST_WIDTH = { south: 2.2, north: 3.6 }
/** Concentración en el sur y lo que queda en el norte (µg/m³). */
const DUST_PEAK = 320
const DUST_NORTH_SHARE = 0.25
/** Viento del sur-suroeste que trae el polvo (m/s): más fuerte en el eje. */
const DUST_WIND = { base: 6, jet: 9 }

/**
 * Rejilla del frente nuboso.
 *
 * @returns Viento y la banda `cover` (%).
 */
export function createCloudFrontField(): VectorFieldGrid {
  return gridOf(FRONT_BBOX, (lng, lat) => {
    const [u, v] = lowWind(lng, lat)
    return { u, v, cover: frontCover(lng, lat) }
  })
}

/**
 * Rejilla de la calima.
 *
 * @returns Viento y la banda `dust` (µg/m³).
 */
export function createDustField(): VectorFieldGrid {
  return gridOf(DUST_BBOX, (lng, lat) => {
    const { offset, share } = nearAxis(DUST_AXIS, lng, lat)
    const width = DUST_WIDTH.south + (DUST_WIDTH.north - DUST_WIDTH.south) * share
    const across = Math.exp(-((offset / width) ** 2))
    const fade = 1 - (1 - DUST_NORTH_SHARE) * share
    const speed = DUST_WIND.base + DUST_WIND.jet * across
    // Del sur-suroeste, siguiendo el eje (que va hacia el nor-noreste).
    const angle = Math.atan2(1, 0.55)
    return {
      u: speed * Math.cos(angle),
      v: speed * Math.sin(angle),
      dust: DUST_PEAK * across * fade,
    }
  })
}

/** El viento de la borrasca: el oeste de fondo y un giro antihorario que se apaga lejos del centro. */
function lowWind(lng: number, lat: number): [number, number] {
  const dx = lng - LOW.at[0]
  const dy = lat - LOW.at[1]
  const distance = Math.hypot(dx, dy) || 1
  const swirl = LOW_WIND * Math.exp(-distance / (LOW.radius * 2))
  return [WESTERLY + (-dy / distance) * swirl, (dx / distance) * swirl]
}

/**
 * La nubosidad del frente: cubierto en la banda del frente, nubes sueltas
 * por detrás (al oeste) y casi despejado por delante.
 */
function frontCover(lng: number, lat: number): number {
  const { offset } = nearAxis(FRONT_AXIS, lng, lat)
  const band = 100 * Math.exp(-((offset / FRONT_HALF_WIDTH) ** 2))
  // Detrás del frente (offset negativo: al oeste del eje) quedan chubascos dispersos.
  const behind = offset < 0 ? POST_FRONTAL_COVER * Math.exp(offset / 4) : 0
  const ahead = offset > 0 ? 8 * Math.exp(-offset / 2) : 0
  return Math.round(Math.min(100, band + behind + ahead))
}

/**
 * Distancia firmada de un punto a una polilínea (positiva al este de ella)
 * y por dónde de la polilínea queda, de 0 (el primer vértice) a 1.
 */
function nearAxis(
  axis: [number, number][],
  lng: number,
  lat: number,
): { offset: number; share: number } {
  let best = { distance: Infinity, offset: 0, share: 0 }
  for (let index = 1; index < axis.length; index++) {
    const [ax, ay] = axis[index - 1] ?? [0, 0]
    const [bx, by] = axis[index] ?? [0, 0]
    const length2 = (bx - ax) ** 2 + (by - ay) ** 2
    const t = Math.max(0, Math.min(1, ((lng - ax) * (bx - ax) + (lat - ay) * (by - ay)) / length2))
    const px = ax + (bx - ax) * t
    const py = ay + (by - ay) * t
    const distance = Math.hypot(lng - px, lat - py)
    if (distance >= best.distance) continue
    // El lado sale del producto vectorial: con el eje hacia el norte, el este es positivo.
    const side = Math.sign((by - ay) * (lng - px) - (bx - ax) * (lat - py)) || 1
    best = { distance, offset: side * distance, share: (index - 1 + t) / (axis.length - 1) }
  }
  return { offset: best.offset, share: best.share }
}

/** Una rejilla de `STEP` grados, de norte a sur, con lo que dé `valuesAt` en cada nodo. */
function gridOf(
  bbox: VectorFieldGrid['bbox'],
  valuesAt: (lng: number, lat: number) => Record<'u' | 'v', number> & Record<string, number>,
): VectorFieldGrid {
  const [west, south, east, north] = bbox
  const width = Math.round((east - west) / STEP) + 1
  const height = Math.round((north - south) / STEP) + 1
  const u: number[] = []
  const v: number[] = []
  const values: Record<string, number[]> = {}
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const {
        u: eastward,
        v: northward,
        ...bands
      } = valuesAt(west + column * STEP, north - row * STEP)
      u.push(round(eastward))
      v.push(round(northward))
      for (const [name, value] of Object.entries(bands)) (values[name] ??= []).push(round(value))
    }
  }
  return { bbox, width, height, u, v, values }
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}
